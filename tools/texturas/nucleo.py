# Núcleo do gerador de texturas PBR de Alma de Cinzas: ruídos periódicos (a textura emenda sem costura), Voronoi, desfoque,
# normal/oclusão a partir da altura, carimbos (splats) com transparência e gravação dos mapas.
# Tudo determinístico: cada material usa uma semente fixa; mudar a resolução não muda o desenho, só o detalhe.
import numpy as np
from PIL import Image, ImageFile

ImageFile.MAXBLOCK = 1 << 26  # JPEG com optimize=True em 2048+ px estoura o buffer padrão ("broken data stream")

F = np.float32
TAU = F(2 * np.pi)


def fade(t):
    return t * t * t * (t * (t * F(6) - F(15)) + F(10))


def clamp01(a):
    return np.clip(a, 0, 1).astype(F)


def smooth(e0, e1, x):
    t = clamp01((x - e0) / (e1 - e0))
    return t * t * (F(3) - F(2) * t)


def lerp(a, b, t):
    return a + (b - a) * t


class Ctx:
    """Contexto de um material: resolução N, coordenadas u (colunas) e v (linhas) em [0,1) e um gerador de sementes."""

    def __init__(self, N, seed):
        self.N = N
        self.s = F(N / 1024.0)                       # escala de "pixels": tamanhos em px são dados para 1024 e multiplicados por s
        self.rng = np.random.default_rng(seed)
        c = (np.arange(N, dtype=F) + F(0.5)) / F(N)
        self.u = c[None, :]
        self.v = c[:, None]
        self.U = np.broadcast_to(self.u, (N, N))
        self.V = np.broadcast_to(self.v, (N, N))

    def seed(self):
        return int(self.rng.integers(1 << 30))

    def zeros(self):
        return np.zeros((self.N, self.N), F)

    def ones(self):
        return np.ones((self.N, self.N), F)

    # ------------------------------------------------------------------ ruídos periódicos
    def perlin(self, u, v, fx, fy=None, seed=None):
        """Ruído gradiente periódico (≈ -1..1); fx, fy = células por textura (inteiros)."""
        fy = fy or fx
        r = np.random.default_rng(self.seed() if seed is None else seed)
        a = r.random((fy, fx), dtype=F) * TAU
        gx, gy = np.cos(a), np.sin(a)
        x = u * F(fx)
        y = v * F(fy)
        x0 = np.floor(x)
        y0 = np.floor(y)
        tx = (x - x0).astype(F)
        ty = (y - y0).astype(F)
        ix0 = x0.astype(np.int64) % fx
        iy0 = y0.astype(np.int64) % fy
        ix1 = (ix0 + 1) % fx
        iy1 = (iy0 + 1) % fy
        n00 = gx[iy0, ix0] * tx + gy[iy0, ix0] * ty
        n10 = gx[iy0, ix1] * (tx - 1) + gy[iy0, ix1] * ty
        n01 = gx[iy1, ix0] * tx + gy[iy1, ix0] * (ty - 1)
        n11 = gx[iy1, ix1] * (tx - 1) + gy[iy1, ix1] * (ty - 1)
        sx = fade(tx)
        sy = fade(ty)
        a0 = n00 + sx * (n10 - n00)
        a1 = n01 + sx * (n11 - n01)
        return ((a0 + sy * (a1 - a0)) * F(1.41)).astype(F)

    def fbm(self, f, oct=5, gain=0.5, u=None, v=None, fy=None, ridged=False):
        """Soma de oitavas (≈ -1..1). ridged=True: cristas (0..1, 1 nas cristas)."""
        u = self.u if u is None else u
        v = self.v if v is None else v
        fy = fy or f
        s = 0
        amp = 1.0
        tot = 0.0
        w = 1.0
        for i in range(oct):
            n = self.perlin(u, v, f << i, fy << i)
            if ridged:
                n = F(1) - np.abs(n)
                n = n * n * w
                w = np.clip(n * 1.6, 0, 1)
            s = s + amp * n
            tot += amp
            amp *= gain
        return (s / F(tot)).astype(F)

    def warp(self, f, amt, oct=4, u=None, v=None):
        """Coordenadas deformadas por ruído (domain warp); amt em fração da textura."""
        u = self.u if u is None else u
        v = self.v if v is None else v
        du = self.fbm(f, oct, u=u, v=v)
        dv = self.fbm(f, oct, u=u, v=v)
        return u + du * F(amt), v + dv * F(amt)

    # ------------------------------------------------------------------ Voronoi periódico
    def voronoi(self, n, ny=None, jitter=1.0, u=None, v=None, relax=0, edge=True):
        """Devolve dict: f1, f2 (distâncias em células), id (índice da célula), edge (distância à borda, em células),
        cx, cy (vetor pixel→centro, em células), n, ny."""
        ny = ny or n
        u = self.U if u is None else u
        v = self.V if v is None else v
        r = np.random.default_rng(self.seed())
        px = (r.random((ny, n)) * jitter + (1 - jitter) / 2).astype(F)
        py = (r.random((ny, n)) * jitter + (1 - jitter) / 2).astype(F)
        for _ in range(relax):
            px, py = _lloyd(px, py, n, ny)
        x = u * F(n)
        y = v * F(ny)
        cxf = np.floor(x)
        cyf = np.floor(y)
        fx = (x - cxf).astype(F)
        fy = (y - cyf).astype(F)
        ci = cxf.astype(np.int64)
        cj = cyf.astype(np.int64)
        shp = np.broadcast(fx, fy).shape
        f1 = np.full(shp, 1e9, F)
        f2 = np.full(shp, 1e9, F)
        idx = np.zeros(shp, np.int64)
        vx = np.zeros(shp, F)
        vy = np.zeros(shp, F)
        R = (-1, 0, 1) if jitter <= 1.0 else (-2, -1, 0, 1, 2)
        for dj in R:
            for di in R:
                ii = (ci + di) % n
                jj = (cj + dj) % ny
                dx = F(di) + px[jj, ii] - fx
                dy = F(dj) + py[jj, ii] - fy
                d = np.sqrt(dx * dx + dy * dy)
                closer = d < f1
                f2 = np.where(closer, f1, np.minimum(f2, d))
                f1 = np.where(closer, d, f1)
                idx = np.where(closer, jj * n + ii, idx)
                vx = np.where(closer, dx, vx)
                vy = np.where(closer, dy, vy)
        out = dict(f1=f1, f2=f2, id=idx, cx=vx, cy=vy, n=n, ny=ny)
        if edge:
            e = np.full(shp, 1e9, F)
            for dj in R:
                for di in R:
                    ii = (ci + di) % n
                    jj = (cj + dj) % ny
                    dx = F(di) + px[jj, ii] - fx
                    dy = F(dj) + py[jj, ii] - fy
                    ex = dx - vx
                    ey = dy - vy
                    l = np.sqrt(ex * ex + ey * ey)
                    ok = l > 1e-5
                    dist = ((vx + dx) * F(0.5) * ex + (vy + dy) * F(0.5) * ey) / np.where(ok, l, 1)
                    e = np.where(ok, np.minimum(e, dist), e)
            out['edge'] = e
        return out

    # ------------------------------------------------------------------ filtros
    def blur(self, a, s):
        """Desfoque gaussiano periódico (s em px na escala 1024)."""
        s = s * float(self.s)
        if s <= 0.05:
            return a
        N0, N1 = a.shape
        ky = np.fft.fftfreq(N0)[:, None]
        kx = np.fft.rfftfreq(N1)[None, :]
        g = np.exp(-2 * (np.pi * s) ** 2 * (kx * kx + ky * ky))
        return np.fft.irfft2(np.fft.rfft2(a) * g, s=a.shape).astype(F)

    def normal(self, h, strength):
        """Mapa normal (convenção OpenGL / Three.js: verde = +V) a partir da altura 0..1."""
        k = F(strength) * self.s
        l = np.roll(h, 1, 1)
        r = np.roll(h, -1, 1)
        gx = (np.roll(r, 1, 0) + 2 * r + np.roll(r, -1, 0)) - (np.roll(l, 1, 0) + 2 * l + np.roll(l, -1, 0))
        t = np.roll(h, 1, 0)
        b = np.roll(h, -1, 0)
        gy = (np.roll(b, 1, 1) + 2 * b + np.roll(b, -1, 1)) - (np.roll(t, 1, 1) + 2 * t + np.roll(t, -1, 1))
        nx = -gx * F(0.125) * k
        ny = gy * F(0.125) * k
        inv = F(1) / np.sqrt(nx * nx + ny * ny + 1)
        return np.stack([nx * inv, ny * inv, inv], -1).astype(F)

    def ao(self, h, k=1.0, scales=((2, 0.3), (8, 0.35), (32, 0.35))):
        """Oclusão por cavidade a partir da altura em px-1024: profundidade relativa à vizinhança em cada escala."""
        a = self.ones()
        for sc, w in scales:
            d = self.blur(h, sc) - h
            a = a - F(w) * np.clip(d / F(sc) * F(k), 0, 1)
        return clamp01(a)

    def cav(self, h, s=6, k=1.0):
        """Cavidade 0..1 (altura em px-1024)."""
        return clamp01((self.blur(h, s) - h) / F(s) * F(k))

    def cvx(self, h, s=3, k=1.0):
        """Convexidade 0..1 (quinas e cristas)."""
        return clamp01((h - self.blur(h, s)) / F(s) * F(k))

    def curv(self, h, s=2.0):
        """Convexidade (>0 em quinas/arestas): para desgaste de bordas."""
        return (h - self.blur(h, s)).astype(F)

    # ------------------------------------------------------------------ cores
    def tint(self, base, var, amt):
        """Cor base (rgb 0..1) multiplicada por variação escalar em torno de 1."""
        return np.asarray(base, F)[None, None, :] * (F(1) + var[..., None] * F(amt))


def _lloyd(px, py, n, ny, res=128):
    """Uma iteração de relaxamento de Lloyd (células mais regulares), em baixa resolução, periódico."""
    c = (np.arange(res, dtype=F) + F(0.5)) / F(res)
    x = np.broadcast_to(c[None, :], (res, res)) * F(n)
    y = np.broadcast_to(c[:, None], (res, res)) * F(ny)
    ci = np.floor(x).astype(np.int64)
    cj = np.floor(y).astype(np.int64)
    fx = x - ci
    fy = y - cj
    best = np.full((res, res), 1e9, F)
    bid = np.zeros((res, res), np.int64)
    bx = np.zeros((res, res), F)
    by = np.zeros((res, res), F)
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            ii = (ci + di) % n
            jj = (cj + dj) % ny
            dx = di + px[jj, ii] - fx
            dy = dj + py[jj, ii] - fy
            d = dx * dx + dy * dy
            m = d < best
            best = np.where(m, d, best)
            bid = np.where(m, jj * n + ii, bid)
            bx = np.where(m, dx, bx)
            by = np.where(m, dy, by)
    cnt = np.bincount(bid.ravel(), minlength=n * ny).astype(F) + F(1e-6)
    mx = np.bincount(bid.ravel(), weights=bx.ravel(), minlength=n * ny) / cnt
    my = np.bincount(bid.ravel(), weights=by.ravel(), minlength=n * ny) / cnt
    # centróide = ponto − média(vetor pixel→ponto)
    npx = (px.ravel() - mx).reshape(ny, n)
    npy = (py.ravel() - my).reshape(ny, n)
    return npx.astype(F), npy.astype(F)


# ---------------------------------------------------------------------- camadas com carimbos (folhas, lâminas, pedrinhas)
class Layer:
    """Tela RGBA + altura + rugosidade (+ emissivo) onde se carimbam formas com transparência, por cima (pintor)."""

    def __init__(self, N, bg=(0, 0, 0), h0=0.0, r0=0.8, alpha0=1.0, wrap=True, emis=False):
        self.N = N
        self.wrap = wrap
        self.rgb = np.empty((N, N, 3), F)
        self.rgb[:] = np.asarray(bg, F)
        self.a = np.full((N, N), alpha0, F)
        self.h = np.full((N, N), h0, F)
        self.r = np.full((N, N), r0, F)
        self.e = np.zeros((N, N, 3), F) if emis else None

    def put(self, x0, y0, a, rgb, h, r=None, hmode='over', e=None):
        """Carimba (a: alfa HxW; rgb HxWx3; h: altura HxW) com o canto em (x0, y0) px. Fora da tela: dá a volta (wrap) ou corta."""
        H, W = a.shape
        N = self.N
        if self.wrap:
            rows = (np.arange(H) + y0) % N
            cols = (np.arange(W) + x0) % N
            sl = np.ix_(rows, cols)
            aa = a
        else:
            ys0, xs0 = max(0, y0), max(0, x0)
            ys1, xs1 = min(N, y0 + H), min(N, x0 + W)
            if ys1 <= ys0 or xs1 <= xs0:
                return
            sl = (slice(ys0, ys1), slice(xs0, xs1))
            cy0, cx0 = ys0 - y0, xs0 - x0
            cut = (slice(cy0, cy0 + ys1 - ys0), slice(cx0, cx0 + xs1 - xs0))
            aa = a[cut]
            rgb = rgb[cut]
            h = h[cut]
            r = None if r is None else (r[cut] if np.ndim(r) == 2 else r)
            e = None if e is None else e[cut]
        A = aa[..., None]
        self.rgb[sl] = self.rgb[sl] * (1 - A) + rgb * A
        old = self.h[sl]
        if hmode == 'max':
            self.h[sl] = np.maximum(old, h * aa + old * (1 - aa))
        else:
            self.h[sl] = old * (1 - aa) + h * aa
        if r is not None:
            self.r[sl] = self.r[sl] * (1 - aa) + r * aa
        self.a[sl] = self.a[sl] + aa * (1 - self.a[sl])
        if self.e is not None:
            ee = e if e is not None else 0
            self.e[sl] = self.e[sl] * (1 - A) + ee * A


def local_box(L, W, ang, pad=2):
    """Grade local de um carimbo girado: devolve (s, t, x0off, y0off, H, Wd) com s ao longo do eixo (0..L) e t de través."""
    c, sn = np.cos(ang), np.sin(ang)
    corners = np.array([[0, -W], [0, W], [L, -W], [L, W]], F)
    xs = corners[:, 0] * c - corners[:, 1] * sn
    ys = corners[:, 0] * sn + corners[:, 1] * c
    xmin, xmax = int(np.floor(xs.min())) - pad, int(np.ceil(xs.max())) + pad
    ymin, ymax = int(np.floor(ys.min())) - pad, int(np.ceil(ys.max())) + pad
    gx = np.arange(xmin, xmax + 1, dtype=F)[None, :] + F(0.5)
    gy = np.arange(ymin, ymax + 1, dtype=F)[:, None] + F(0.5)
    s = gx * c + gy * sn
    t = -gx * sn + gy * c
    return s.astype(F), t.astype(F), xmin, ymin


# ---------------------------------------------------------------------- gravação
def to8(a):
    return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


def save(path, arr, q=90):
    """JPEG 4:4:4 (sem subamostragem de cor: preserva canais empacotados e normais) ou PNG (se tiver alfa / .png)."""
    if arr.ndim == 2:
        img = Image.fromarray(to8(arr), 'L')
    elif arr.shape[2] == 4:
        img = Image.fromarray(to8(arr), 'RGBA')
    else:
        img = Image.fromarray(to8(arr), 'RGB')
    if path.endswith('.png'):
        img.save(path, optimize=True)
    else:
        img.save(path, quality=q, subsampling=0, optimize=True)


def dilate_rgb(ctx, rgb, a, it=(2, 6, 18, 48)):
    """Espalha a cor das partes opacas para dentro das transparentes (evita contorno escuro nos mipmaps)."""
    out = rgb.copy()
    m = a > 0.5
    for s in it:
        w = ctx.blur(a, s) + 1e-6
        c = np.stack([ctx.blur(rgb[..., i] * a, s) for i in range(3)], -1) / w[..., None]
        fill = (~m) & (w > 0.002)
        out[fill] = c[fill]
        m = m | fill
    return out


# ---------------------------------------------------------------------- registro de materiais e utilidades de cor
import zlib

MATERIAIS = {}


def material(nome, cat, tam, desc, dicas='', cartao=False, mapas=None):
    """Registra um gerador. tam = tamanho real de uma repetição da textura, em metros (para o UV de mundo)."""
    def deco(fn):
        MATERIAIS[nome] = dict(fn=fn, nome=nome, cat=cat, tam=tam, desc=desc, dicas=dicas, cartao=cartao,
                               mapas=mapas, semente=zlib.crc32(nome.encode()) & 0x3fffffff)
        return fn
    return deco


def rgb(*c):
    return np.asarray(c, F) / F(255)


def n01(a, lo=0.5, hi=99.5):
    """Normaliza para 0..1 pelos percentis (robusto a picos)."""
    p0, p1 = np.percentile(a[::4, ::4], [lo, hi])
    return clamp01((a - p0) / (p1 - p0 + 1e-6))


def ramp(t, stops):
    """Mapa de gradiente: t 0..1 → cor, com paradas [(pos, (r, g, b) 0..255), ...]."""
    t = np.clip(t, 0, 1)
    pos = np.array([s[0] for s in stops], np.float64)
    cols = np.array([s[1] for s in stops], np.float64) / 255.0
    out = np.empty(np.shape(t) + (3,), F)
    for ch in range(3):
        out[..., ch] = np.interp(t, pos, cols[:, ch])
    return out


def mixc(a, b, m):
    """Mistura de cores (HxWx3 ou cor 3) por máscara HxW."""
    m = np.asarray(m, F)[..., None]
    return (a + (np.asarray(b, F) - a) * m).astype(F)


def lum(c):
    return (c[..., 0] * F(0.2126) + c[..., 1] * F(0.7152) + c[..., 2] * F(0.0722)).astype(F)


def sat(c, k):
    l = lum(c)[..., None]
    return (l + (c - l) * F(k)).astype(F)


def fileiras(c, nrows, ncols, jr=0.25, jc=0.35, desloc='aleatorio', ncols_var=0):
    """Peças em fileiras (tijolos, blocos, telhas, ardósias, tábuas). Periódico nas duas direções.
    Devolve dict: id (peça), r (fileira), lu, lv (0..1 dentro da peça; lv cresce para baixo),
    du, dv (distância à borda mais próxima em px-1024), w, h (tamanho da peça em px-1024)."""
    N = c.N
    r = np.random.default_rng(c.seed())
    hs = 1 + jr * (r.random(nrows) * 2 - 1)
    cum = np.concatenate([[0], np.cumsum(hs / hs.sum())])
    vv = c.v[:, 0].astype(np.float64)
    ri = np.clip(np.searchsorted(cum, vv, 'right') - 1, 0, nrows - 1)
    out = {k: np.zeros((N, N), F) for k in ('lu', 'lv', 'du', 'dv', 'w', 'h')}
    sid = np.zeros((N, N), np.int64)
    for k in range(nrows):
        rows = np.nonzero(ri == k)[0]
        nc = max(1, ncols + (int(r.integers(-ncols_var, ncols_var + 1)) if ncols_var else 0))
        ws = 1 + jc * (r.random(nc) * 2 - 1)
        cc = np.concatenate([[0], np.cumsum(ws / ws.sum())])
        off = (0.5 / nc * (k % 2)) if desloc == 'meio' else r.random()
        if len(rows) == 0:
            continue
        uu = (c.u[0].astype(np.float64) + off) % 1.0
        ci = np.clip(np.searchsorted(cc, uu, 'right') - 1, 0, nc - 1)
        u0 = cc[ci]
        u1 = cc[ci + 1]
        v0, v1 = cum[k], cum[k + 1]
        vr = vv[rows]
        out['lu'][rows] = ((uu - u0) / (u1 - u0))[None, :]
        out['du'][rows] = (np.minimum(uu - u0, u1 - uu) * 1024)[None, :]
        out['w'][rows] = ((u1 - u0) * 1024)[None, :]
        out['lv'][rows] = ((vr - v0) / (v1 - v0))[:, None]
        out['dv'][rows] = (np.minimum(vr - v0, v1 - vr) * 1024)[:, None]
        out['h'][rows] = (v1 - v0) * 1024
        sid[rows] = (k * 64 + ci)[None, :]
    out['id'] = sid
    out['r'] = np.broadcast_to(ri[:, None], (N, N))
    return out


def caixa(L, rc):
    """Distância (px-1024) para dentro de uma peça retangular com cantos arredondados de raio rc."""
    qx, qy = L['du'], L['dv']
    inner = np.minimum(qx, qy)
    corner = (qx < rc) & (qy < rc)
    dc = rc - np.sqrt((rc - qx) ** 2 + (rc - qy) ** 2)
    return np.where(corner, dc, inner).astype(F)


def por_id(c, ids, lo=0.0, hi=1.0, n=None):
    """Valor aleatório fixo por peça (ids inteiros ≥ 0)."""
    n = n or int(ids.max()) + 1
    r = np.random.default_rng(c.seed()).random(n).astype(F)
    return (lo + (hi - lo) * r[ids]).astype(F)


def tile_ruido(c, size=256, f=8, oct=4):
    """Bloco de ruído periódico pequeno (para dar textura própria a cada carimbo sem custo)."""
    cc = (np.arange(size, dtype=F) + F(0.5)) / F(size)
    u = cc[None, :]
    v = cc[:, None]
    s = 0
    amp = 1.0
    tot = 0.0
    for i in range(oct):
        s = s + amp * c.perlin(u, v, f << i)
        tot += amp
        amp *= 0.5
    return (s / tot).astype(F)


def recorte(tile, y0, x0, H, W):
    """Janela HxW de um bloco periódico (dá a volta)."""
    S0, S1 = tile.shape
    return tile[np.ix_((np.arange(H) + y0) % S0, (np.arange(W) + x0) % S1)]


# ---------------------------------------------------------------------- sprites (carimbos) — tamanhos em px-1024
def haste(c, L, W, ang, curva=0.0, afina=0.8):
    """Lâmina de grama / agulha / graveto visto de cima. Base no ponto de carimbo; ang em radianos.
    Devolve (alfa, sr 0..1 ao longo, tr -1..1 de través, x0, y0)."""
    S = float(c.s)
    Lp, Wp = L * S, W * S
    lat = abs(curva) * Lp
    s, t, x0, y0 = local_box(Lp, Wp * 0.5 + lat + 1, ang)
    sr = np.clip(s / Lp, 0, 1)
    t2 = t - curva * Lp * sr ** 2
    larg = Wp * 0.5 * (1 - sr) ** afina + 0.3 * S
    a = clamp01(larg - np.abs(t2) + 0.5) * clamp01(s + 0.5) * clamp01(Lp - s + 0.5)
    return a.astype(F), sr.astype(F), np.clip(t2 / larg, -1, 1).astype(F), x0, y0


def folha_sp(c, L, W, ang, forma='oval', curva=0.0, serra=0.0, pecíolo=0.12):
    """Folha vista de cima: forma 'oval', 'lanca', 'lobada' (carvalho), 'coracao', 'redonda'.
    Devolve (alfa, sr, tr, x0, y0); sr = 0 no cabo."""
    S = float(c.s)
    Lp, Wp = L * S, W * S
    s, t, x0, y0 = local_box(Lp, Wp * 0.6 + abs(curva) * Lp + 1, ang)
    sr = np.clip(s / Lp, 0, 1)
    t2 = t - curva * Lp * sr ** 2
    q = np.clip((sr - pecíolo) / (1 - pecíolo), 0, 1)
    if forma == 'lanca':
        prof = np.clip(np.sin(np.pi * q ** 0.75), 0, 1) ** 1.1
    elif forma == 'lobada':
        # carvalho: mais larga depois do meio, 4–5 pares de lobos redondos com recortes fundos, alternados nos dois lados
        env = np.clip(np.sin(np.pi * q ** 1.25), 0, 1) ** 0.55
        lob = 0.5 + 0.5 * np.cos(q * TAU * 4.5 - np.pi + np.where(t2 < 0, 0.9, 0.0))
        prof = env * (0.4 + 0.6 * np.clip(lob, 0, 1) ** 0.4)
    elif forma == 'coracao':
        prof = np.clip(np.sin(np.pi * q ** 1.25), 0, 1) ** 0.6 * (1 + 0.25 * (1 - q) ** 6)
    elif forma == 'redonda':
        prof = np.sqrt(clamp01(1 - (2 * q - 1) ** 2))
    else:
        prof = np.clip(np.sin(np.pi * q), 0, 1) ** 0.75 * (1 - 0.25 * q)
    if serra:
        prof = prof * (1 + serra * np.sin(s / S * 1.4))
    larg = Wp * 0.5 * prof + 0.35 * S * (sr < pecíolo + 0.02)
    a = clamp01(larg - np.abs(t2) + 0.5) * clamp01(s + 0.5) * clamp01(Lp - s + 0.5)
    return a.astype(F), sr.astype(F), np.clip(t2 / np.maximum(larg, 0.5), -1, 1).astype(F), x0, y0


def seixo_sp(c, rx, ry, ang):
    """Seixo elíptico: devolve (alfa, domo 0..1, x0, y0) com o centro no ponto de carimbo."""
    S = float(c.s)
    rxp, ryp = rx * S, ry * S
    R = int(max(rxp, ryp)) + 2
    g = np.arange(-R, R + 1, dtype=F) + F(0.5)
    gx = g[None, :]
    gy = g[:, None]
    ca, sa = np.cos(ang), np.sin(ang)
    lx = gx * ca + gy * sa
    ly = -gx * sa + gy * ca
    r = np.sqrt((lx / rxp) ** 2 + (ly / ryp) ** 2)
    a = clamp01((1 - r) * min(rxp, ryp) + 0.5)
    return a.astype(F), np.sqrt(clamp01(1 - r * r)).astype(F), -R, -R
