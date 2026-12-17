# Cartões com transparência (RGBA) para a vegetação: ramos de folhas (verão, outono, Feéria), ramo de pinheiro,
# tufo de grama, flores do campo, samambaia e hera (esta repete sem costura, para cobrir muros).
# Cada cartão sai como albedo.png (cor + alfa) e normal/orm/altura. No jogo: alphaTest ~0.5 e side: DoubleSide.
# Coordenadas da geometria em px-1024 (0..1024 = largura do cartão), y para baixo.
from nucleo import *

MARGEM = 26  # folga (px-1024) entre as pontas e a borda do cartão


# ---------------------------------------------------------------------- geometria de galhos e caules
def cresce(r, x, y, ang, L, nseg, curv=0.06, grav=0.0, lim=MARGEM, solto=True):
    """Polilinha (px-1024) que começa em (x, y) e segue na direção ang; grav > 0 faz pender para baixo.
    Com solto=True para de crescer ao chegar perto da borda (cartão solto); com False atravessa (hera)."""
    pts, dirs = [(x, y)], [ang]
    a, passo = ang, L / nseg
    for _ in range(nseg):
        a = a + r.normal(0, curv) + grav * np.cos(a)
        nx, ny = x + np.cos(a) * passo, y + np.sin(a) * passo
        if solto and not (lim <= nx <= 1024 - lim and lim <= ny <= 1024 + 60):
            break
        x, y = nx, ny
        pts.append((x, y))
        dirs.append(a)
    return np.array(pts, F), np.array(dirs, F)


def comprimento(p):
    return float(np.sqrt(((p[1:] - p[:-1]) ** 2).sum(1)).sum()) if len(p) > 1 else 0.0


def ponto(p, d, t):
    """(x, y, direção) a uma fração t do comprimento da polilinha."""
    k = float(np.clip(t, 0, 1)) * (len(p) - 1)
    i = int(min(k, len(p) - 2))
    f = k - i
    q = p[i] * (1 - f) + p[i + 1] * f
    return float(q[0]), float(q[1]), float(d[i] * (1 - f) + d[i + 1] * f)


def dentro(x, y, lim=8):
    return lim <= x <= 1024 - lim and lim <= y <= 1024 - lim


def traco(c, pts, perfil):
    """Faixa ao longo de uma polilinha (pts em px-1024), meia-largura perfil(s) em px-1024 (s = 0..1).
    Devolve (alfa, s, tr -1..1 de través, x0, y0) em px reais, como haste()."""
    S = float(c.s)
    P = pts.astype(np.float64) * S
    seg = P[1:] - P[:-1]
    comp = np.sqrt((seg ** 2).sum(1)) + 1e-9
    acum = np.concatenate([[0.0], np.cumsum(comp)])
    tot = acum[-1]
    wmax = float(np.max(perfil(np.linspace(0, 1, 33)))) * S + 2
    x0, x1 = int(np.floor(P[:, 0].min() - wmax)), int(np.ceil(P[:, 0].max() + wmax)) + 1
    y0, y1 = int(np.floor(P[:, 1].min() - wmax)), int(np.ceil(P[:, 1].max() + wmax)) + 1
    H, W = y1 - y0, x1 - x0
    best = np.full((H, W), 1e12, F)
    sb = np.zeros((H, W), F)
    sd = np.ones((H, W), F)
    for i in range(len(seg)):
        ax, ay = P[i]
        bx, by = P[i + 1]
        sx0, sx1 = max(int(np.floor(min(ax, bx) - wmax)) - x0, 0), min(int(np.ceil(max(ax, bx) + wmax)) - x0 + 1, W)
        sy0, sy1 = max(int(np.floor(min(ay, by) - wmax)) - y0, 0), min(int(np.ceil(max(ay, by) + wmax)) - y0 + 1, H)
        gx = (np.arange(sx0, sx1, dtype=F) + F(x0 + 0.5 - ax))[None, :]
        gy = (np.arange(sy0, sy1, dtype=F) + F(y0 + 0.5 - ay))[:, None]
        dx, dy = F(seg[i][0] / comp[i]), F(seg[i][1] / comp[i])
        tt = np.clip(gx * dx + gy * dy, 0, F(comp[i]))
        qx, qy = gx - tt * dx, gy - tt * dy
        d2 = qx * qx + qy * qy
        blk = (slice(sy0, sy1), slice(sx0, sx1))
        m = d2 < best[blk]
        best[blk] = np.where(m, d2, best[blk])
        sb[blk] = np.where(m, (F(acum[i]) + tt) / F(tot), sb[blk])
        sd[blk] = np.where(m, np.where(dx * gy - dy * gx >= 0, F(1), F(-1)), sd[blk])
    d = np.sqrt(best)
    larg = perfil(sb).astype(F) * F(S)
    a = clamp01(larg - d + 0.5)
    tr = np.clip(sd * d / np.maximum(larg, F(0.5)), -1, 1)
    return a.astype(F), sb, tr.astype(F), x0, y0


def centro_haste(L, ang, curva, s):
    """Ponto (px-1024, relativo à base) e direção da linha central de uma haste() a uma fração s do comprimento."""
    ca, sa = np.cos(ang), np.sin(ang)
    lat = curva * L * s * s
    x = ca * s * L - sa * lat
    y = sa * s * L + ca * lat
    return x, y, ang + np.arctan(2 * curva * s)


# ---------------------------------------------------------------------- cena: cor/altura + profundidade
class Cena:
    """Camada de cor (pré-multiplicada sobre preto), altura e rugosidade + camada de profundidade z (0 = fundo,
    1 = frente) usada para a oclusão entre folhas sobrepostas."""

    def __init__(self, c, wrap=False, emis=False):
        self.c = c
        self.lay = Layer(c.N, bg=(0, 0, 0), h0=0.0, r0=0.7, alpha0=0.0, wrap=wrap, emis=emis)
        self.zl = Layer(c.N, bg=(-0.6, 0, 0), alpha0=0.0, wrap=wrap)

    def put(self, x0, y0, a, cor, h, r, z, e=None):
        self.lay.put(x0, y0, a, cor, h, r, e=e)
        self.zl.put(x0, y0, a, np.full(a.shape + (3,), z, F), np.zeros_like(a))

    def fecha(self, escurece=0.22, forca=1.0):
        """Albedo sem pré-multiplicação, alfa, altura, rugosidade e oclusão (contato entre camadas + fundo da moita)."""
        c = self.c
        A = self.lay.a
        alb = self.lay.rgb / np.maximum(A, 1e-4)[..., None]
        z = self.zl.rgb[..., 0]
        occ = c.zeros()
        for s, k in ((2.5, 1.5), (8, 1.0), (24, 0.7)):
            occ = occ + clamp01((c.blur(z, s) - z) * k)
        zc = clamp01(z)
        ao = clamp01(1 - 0.5 * forca * occ) * (0.62 + 0.38 * zc)
        alb = alb * (1 - escurece * (1 - zc))[..., None]
        return clamp01(alb), A, self.lay.h, self.lay.r, ao


# ---------------------------------------------------------------------- folhas
def nervuras(r, sr, tr, k=(6, 9), incl=1.5):
    """Nervura central e secundárias (0..1) no espaço da folha."""
    w = 0.06 + 0.05 * (1 - sr)
    cen = np.exp(-(tr / w) ** 2) * (sr < 0.96)
    f = sr * r.uniform(*k) - np.abs(tr) * incl + r.uniform(0, 1)
    sec = np.exp(-((f % 1 - 0.5) / 0.1) ** 2)
    sec = sec * smooth(0.05, 0.16, np.abs(tr)) * (1 - smooth(0.72, 0.95, np.abs(tr))) * (sr > 0.1) * (sr < 0.93)
    return cen.astype(F), sec.astype(F)


def pinta_folha(c, r, a, sr, tr, cor, x0, y0, ruido, W, dano=0.0, furo=0.0, k_nerv=0.45, k_sec=0.22,
                cor_nerv=None, rough=(0.48, 0.62)):
    """Cor, altura (px-1024) e rugosidade de uma folha carimbada; altera o alfa se tiver furo de inseto."""
    H, Wd = a.shape
    nz = recorte(ruido, y0, x0, H, Wd)
    cen, sec = nervuras(r, sr, tr)
    base = np.asarray(cor, F)
    col = base * (0.84 + 0.3 * nz)[..., None] * (0.95 + 0.1 * sr)[..., None]
    claro = np.clip(base * 1.4 + rgb(16, 20, 2), 0, 1) if cor_nerv is None else np.asarray(cor_nerv, F)
    col = mixc(col, claro, clamp01(cen * k_nerv + sec * k_sec))
    if dano > 0:
        borda = smooth(0.62, 0.95, np.abs(tr) + 0.25 * nz) * smooth(0.45, 0.75, nz)
        ponta = smooth(0.82, 1.0, sr) * smooth(0.3, 0.6, nz)
        col = mixc(col, rgb(112, 80, 42) * (0.8 + 0.3 * nz)[..., None], clamp01(borda + ponta) * dano)
    if furo > 0 and r.random() < furo:
        ys, xs = np.nonzero(a > 0.95)
        if len(ys):
            i = r.integers(len(ys))
            rr = r.uniform(2.5, 6.0) * float(c.s)
            yy, xx = np.mgrid[0:H, 0:Wd]
            d = np.sqrt((yy - ys[i]) ** 2 + (xx - xs[i]) ** 2) * (0.85 + 0.3 * nz)
            col = mixc(col, rgb(96, 70, 36), smooth(rr + 2.5 * float(c.s), rr, d) * 0.8)
            a = a * clamp01(d - rr + 0.5)
    wh = W * 0.5
    perf = (0.24 * np.abs(tr) - 0.2 * tr * tr + 0.12 * np.sin(np.pi * sr)) * (1 - np.abs(tr) ** 6)
    h = wh * perf - 0.7 * cen - 0.35 * sec
    rg = rough[0] + (rough[1] - rough[0]) * nz + 0.06 * cen
    return a, col, h.astype(F), rg.astype(F), cen, sec


def galhos(c, cena, ramos, casca, ruido, z=0.35):
    """Desenha os galhos (casca com volume) na cena."""
    S = float(c.s)
    for p, d, w0, w1, nv in ramos:
        if len(p) < 2:
            continue
        a, sr, tr, x0, y0 = traco(c, p, lambda s, w0=w0, w1=w1: w0 + (w1 - w0) * s ** 0.8)
        H, W = a.shape
        nz = recorte(ruido, y0, x0, H, W)
        dome = np.sqrt(clamp01(1 - tr * tr))
        t = clamp01(nz * 0.7 + 0.3 * sr * nv / 2)
        col = ramp(t, casca) * (0.62 + 0.45 * dome)[..., None]
        wpx = (w0 + (w1 - w0) * sr ** 0.8)
        cena.put(x0, y0, a, col, dome * wpx * 0.8, 0.82 + 0.1 * nz, z + 0.02 * nv)


def esqueleto(r, L_main=840, n_lat=8, w_main=8.0, ang_lat=(0.55, 1.0), L_lat=(260, 420), sub=(1, 4),
              grav=0.015, x_base=512):
    """Galho principal entrando por baixo, laterais alternados e raminhos: [(pts, dirs, w0, w1, nível)]."""
    ramos = []
    p, d = cresce(r, x_base + r.normal(0, 25), 1040, -np.pi / 2 + r.normal(0, 0.08), L_main, 18, curv=0.05)
    ramos.append((p, d, w_main, 2.2, 0))
    lado = 1 if r.random() < 0.5 else -1
    for k in range(n_lat):
        t = 0.14 + 0.8 * (k + r.uniform(0.15, 0.85)) / n_lat
        x, y, a = ponto(p, d, t)
        lado = -lado
        Ll = r.uniform(*L_lat) * (1 - 0.45 * t)
        p2, d2 = cresce(r, x, y, a + lado * r.uniform(*ang_lat), Ll, 10, curv=0.07, grav=grav)
        if len(p2) < 3:
            continue
        w0 = w_main * 0.5 * (1 - 0.6 * t) + 1.2
        ramos.append((p2, d2, w0, 1.0, 1))
        for _ in range(r.integers(*sub)):
            x3, y3, a3 = ponto(p2, d2, r.uniform(0.25, 0.85))
            p3, d3 = cresce(r, x3, y3, a3 + r.choice([-1, 1]) * r.uniform(0.5, 0.9), Ll * r.uniform(0.3, 0.5), 6,
                            curv=0.08, grav=grav * 0.7)
            if len(p3) >= 3:
                ramos.append((p3, d3, max(1.1, w0 * 0.45), 0.8, 2))
    return ramos


def folhas_no_ramo(r, ramos, esp=(26, 34), tam=(75, 105), ang=(0.55, 1.0), t_main=0.45, ponta=3):
    """Posições das folhas ao longo dos galhos: [(z, x, y, ângulo, comprimento)] (px-1024)."""
    out = []
    for p, d, w0, w1, nv in ramos:
        L = comprimento(p)
        if L < 10:
            continue
        s = r.uniform(4, esp[1])
        lado = 1
        while s < L:
            t = s / L
            if nv > 0 or t > t_main:
                x, y, a = ponto(p, d, t)
                lado = -lado
                out.append((r.random(), x, y, a + lado * r.uniform(*ang), r.uniform(*tam)))
            s += r.uniform(*esp)
        x, y, a = float(p[-1][0]), float(p[-1][1]), float(d[-1])
        for off in [0.0, -0.45, 0.45][:ponta]:
            out.append((r.uniform(0.4, 1.0), x, y, a + off + r.normal(0, 0.12), r.uniform(*tam) * 0.85))
    return out


def ramo_de_folhas(c, forma, paleta, casca, larg=(0.42, 0.55), tam=(75, 105), esp=(26, 34), serra=0.0,
                   dano=0.25, furo=0.12, emis_fn=None, n_lat=8, cor_nerv=None, k_nerv=0.45, rough=(0.48, 0.62)):
    r = c.rng
    S = float(c.s)
    N = c.N
    cena = Cena(c, emis=emis_fn is not None)
    ruido = n01(tile_ruido(c, 256, 4, 3))
    ramos = esqueleto(r, n_lat=n_lat)
    specs = folhas_no_ramo(r, ramos, esp=esp, tam=tam)
    specs.sort(key=lambda q: q[0])
    galhos_feitos = False
    for z, x, y, ang, L in specs:
        if not galhos_feitos and z > 0.3:
            galhos(c, cena, ramos, casca, ruido)
            galhos_feitos = True
        tx, ty = x + np.cos(ang) * L, y + np.sin(ang) * L
        if not (dentro(tx, ty, 6) and dentro(x, min(y, 1017), 4)):
            continue
        W = L * r.uniform(*larg)
        a, sr, tr, x0, y0 = folha_sp(c, L, W, ang, forma, curva=r.normal(0, 0.06), serra=serra, pecíolo=0.1)
        cor = paleta(r, z)
        a, col, h, rg, cen, sec = pinta_folha(c, r, a, sr, tr, cor, int(x * S) + x0, int(y * S) + y0, ruido, W,
                                              dano=dano * r.random(), furo=furo, cor_nerv=cor_nerv, k_nerv=k_nerv,
                                              rough=rough)
        e = emis_fn(r, a, sr, tr, cen, sec) if emis_fn else None
        cena.put(int(x * S) + x0, int(y * S) + y0, a, col, h, rg, z, e=e)
    if not galhos_feitos:
        galhos(c, cena, ramos, casca, ruido)
    alb, A, h, rg, ao = cena.fecha()
    out = dict(albedo=alb, h=h, rough=rg, alpha=A, ao=ao, aok=0.6)
    if emis_fn:
        out['emis'] = cena.lay.e
    return out


CASCA = [(0, (58, 46, 36)), (0.5, (82, 66, 50)), (1, (108, 90, 68))]


@material('folhas', 'cartao', 1.0,
          'Ramo de folhas largas (verão) com galhos, nervuras, manchas e furinhos de inseto. Cartão RGBA.',
          'Copas de carvalho e árvores de folha larga, arbustos e cercas vivas: vários cartões cruzados ou em leque '
          'dentro do volume da copa. Tinja com material.color para variar a espécie (bétula: mais amarelo).',
          cartao=True)
def folhas(c):
    def pal(r, z):
        t = np.clip(r.normal(0.45 + 0.35 * z, 0.18), 0, 1)
        return ramp(F(t), [(0, (30, 52, 20)), (0.35, (48, 78, 28)), (0.7, (70, 100, 36)), (1, (102, 124, 46))])
    return ramo_de_folhas(c, 'oval', pal, CASCA, serra=0.04)


@material('folhas_outono', 'cartao', 1.0,
          'Ramo de folhas lobadas (carvalho) em cores de outono: vermelho, laranja, amarelo e algumas ainda verdes.',
          'Copas de outono, bosques do caminho para as Terras Cinzentas, folhas caídas em cartões deitados.',
          cartao=True)
def folhas_outono(c):
    def pal(r, z):
        if r.random() < 0.1:
            return ramp(F(r.random()), [(0, (70, 86, 30)), (1, (120, 120, 40))])
        t = np.clip(r.normal(0.5 + 0.2 * z, 0.25), 0, 1)
        return ramp(F(t), [(0, (104, 30, 16)), (0.3, (150, 52, 20)), (0.55, (184, 92, 26)), (0.8, (206, 146, 42)),
                           (1, (214, 176, 70))])
    return ramo_de_folhas(c, 'lobada', pal, CASCA, larg=(0.5, 0.62), tam=(80, 110), dano=0.6, furo=0.18,
                          cor_nerv=(0.85, 0.62, 0.3), k_nerv=0.35, rough=(0.55, 0.7))


@material('folhas_feeria', 'cartao', 1.0,
          'Ramo de folhas em coração de Feéria: violeta e rosa, com nervuras e bordas que brilham (mapa emissivo).',
          'Árvores e arbustos do reino das fadas (Aelindra). Use emissiveMap + emissiveIntensity 1.5–3 para o brilho.',
          cartao=True)
def folhas_feeria(c):
    def pal(r, z):
        t = np.clip(r.normal(0.4 + 0.35 * z, 0.2), 0, 1)
        return ramp(F(t), [(0, (62, 30, 88)), (0.4, (104, 48, 134)), (0.75, (164, 80, 164)), (1, (214, 124, 196))])

    def emis(r, a, sr, tr, cen, sec):
        borda = smooth(0.8, 0.98, np.abs(tr)) * 0.35
        brilho = clamp01(cen * 0.9 + sec * 0.55 + borda) * (0.5 + 0.5 * r.random())
        return (brilho * a)[..., None] * rgb(255, 170, 232)

    casca = [(0, (60, 44, 78)), (0.5, (92, 70, 118)), (1, (128, 104, 156))]
    return ramo_de_folhas(c, 'coracao', pal, casca, larg=(0.62, 0.78), tam=(70, 98), dano=0.0, furo=0.0,
                          emis_fn=emis, cor_nerv=(1.0, 0.72, 0.92), k_nerv=0.6, rough=(0.35, 0.5))


@material('folhas_pinheiro', 'cartao', 0.8,
          'Ramo de pinheiro: galho com raminhos cobertos de agulhas, pontas mais claras (brotos novos). Cartão RGBA.',
          'Copas de pinheiros e abetos (Picos Gelados, bosques do norte), guirlandas e coroas de Natal medievais.',
          cartao=True)
def folhas_pinheiro(c):
    r = c.rng
    S = float(c.s)
    cena = Cena(c)
    ruido = n01(tile_ruido(c, 256, 4, 3))
    ramos = esqueleto(r, L_main=900, n_lat=9, w_main=6.5, ang_lat=(0.85, 1.25), L_lat=(340, 520), sub=(1, 4),
                      grav=0.008)
    casca = [(0, (70, 52, 38)), (0.5, (104, 72, 46)), (1, (132, 88, 52))]
    galhos(c, cena, ramos, casca, ruido, z=0.2)
    ag = []
    for p, d, w0, w1, nv in ramos:
        L = comprimento(p)
        s = 3.0
        while s < L:
            t = s / L
            x, y, a = ponto(p, d, t)
            jovem = float(smooth(0.72, 1.0, t)) if nv > 0 else float(smooth(0.85, 1.0, t))
            for lado in (-1, 1):
                for _ in range(2 if r.random() < 0.45 else 1):
                    ag.append((r.random(), x, y, a + lado * r.uniform(0.35, 1.05), r.uniform(40, 60) * (1 - 0.3 * jovem),
                               jovem))
            s += r.uniform(2.8, 4.2)
        x, y, a = float(p[-1][0]), float(p[-1][1]), float(d[-1])
        for off in np.linspace(-0.5, 0.5, 5):
            ag.append((r.uniform(0.5, 1), x, y, a + off, r.uniform(26, 38), 1.0))
    ag.sort(key=lambda q: q[0])
    for z, x, y, ang, L, jovem in ag:
        tx, ty = x + np.cos(ang) * L, y + np.sin(ang) * L
        if not dentro(tx, ty, 6):
            continue
        W = r.uniform(2.6, 3.4)
        a, sr, tr, x0, y0 = haste(c, L, W, ang, r.normal(0, 0.05), afina=0.6)
        base = ramp(F(np.clip(r.normal(0.45 + 0.3 * z, 0.2), 0, 1)), [(0, (22, 42, 28)), (0.5, (36, 62, 38)), (1, (58, 86, 48))])
        base = base + (rgb(92, 124, 58) - base) * 0.65 * jovem
        dome = np.sqrt(clamp01(1 - tr * tr))
        col = base * (0.7 + 0.42 * dome)[..., None] * (0.92 + 0.14 * sr)[..., None]
        col = mixc(col, rgb(96, 74, 44), (1 - smooth(0.0, 0.08, sr)) * 0.6)
        cena.put(int(x * S) + x0, int(y * S) + y0, a, col, dome * W * 0.6, 0.5 + 0.1 * r.random(), 0.25 + 0.75 * z)
    alb, A, h, rg, ao = cena.fecha(escurece=0.3)
    return dict(albedo=alb, h=h, rough=rg, alpha=A, ao=ao, aok=0.5)


@material('grama_tufo', 'cartao', 0.6,
          'Tufo de grama visto de lado: lâminas curvas, algumas secas, pontas claras e hastes com sementes. Cartão RGBA.',
          'Grama alta em cartões cruzados (2 ou 3 planos em estrela) espalhados sobre a textura "grama"; base escura '
          'para se fundir com o chão. Balance os vértices de cima com o vento.',
          cartao=True)
def grama_tufo(c):
    r = c.rng
    S = float(c.s)
    cena = Cena(c)
    specs = []
    for _ in range(150):
        x = float(np.clip(r.normal(512, 100), 200, 824))
        lean = (x - 512) / 512 * 0.75 + r.normal(0, 0.2)
        L = r.uniform(300, 900) * (1 - 0.3 * abs(x - 512) / 312)
        curva = float(np.sign(lean)) * r.uniform(0.03, 0.2) + r.normal(0, 0.03)
        specs.append((r.random(), 'lamina', x, -np.pi / 2 + lean, L, r.uniform(9, 15), curva, r.random() < 0.15))
    for _ in range(7):
        x = float(np.clip(r.normal(512, 80), 300, 724))
        specs.append((r.uniform(0.3, 1), 'semente', x, -np.pi / 2 + r.normal(0, 0.12), r.uniform(760, 940), 3.2,
                      r.normal(0, 0.05), r.random() < 0.4))
    specs.sort(key=lambda q: q[0])
    verdes = [(0, (40, 62, 24)), (0.4, (60, 88, 32)), (0.75, (84, 110, 40)), (1, (112, 128, 52))]
    secas = [(0, (112, 96, 60)), (0.5, (146, 128, 80)), (1, (176, 160, 104))]
    for z, tipo, x, ang, L, W, curva, seca in specs:
        for _ in range(6):
            tx, ty, _a = centro_haste(L, ang, curva, 1.0)
            if dentro(x + tx, 1030 + ty, 8):
                break
            L *= 0.85
        a, sr, tr, x0, y0 = haste(c, L, W, ang, curva, afina=0.85 if tipo == 'lamina' else 0.3)
        base = ramp(F(np.clip(r.normal(0.4 + 0.4 * z, 0.2), 0, 1)), secas if seca else verdes)
        dome = 1 - np.abs(tr) ** 2
        col = base * (0.8 + 0.22 * np.cos(tr * np.pi * 1.5) ** 2)[..., None] * (0.85 + 0.25 * sr)[..., None]
        if not seca:
            col = mixc(col, rgb(150, 146, 92), (1 - smooth(0.0, 0.14, sr)) * 0.45)
            col = mixc(col, rgb(168, 150, 92), smooth(0.86, 1.0, sr) * (r.random() < 0.35) * 0.8)
        h = W * 0.5 * (0.3 * np.abs(tr) - 0.22 * tr * tr) * (1 - np.abs(tr) ** 6) - 0.3 * np.exp(-(tr / 0.15) ** 2)
        cena.put(int(x * S) + x0, int(1030 * S) + y0, a, col, h.astype(F), 0.75 if seca else 0.55, z)
        if tipo == 'semente':
            cor_e = rgb(150, 144, 92) if not seca else rgb(122, 98, 90)
            lado = 1
            for s in np.arange(0.76, 1.0, 0.022):
                px, py, dd = centro_haste(L, ang, curva, s)
                lado = -lado
                ae, sre, tre, xe, ye = folha_sp(c, r.uniform(24, 34), r.uniform(7, 9), dd + lado * r.uniform(0.25, 0.45),
                                                'lanca', pecíolo=0.05)
                dome_e = np.sqrt(clamp01(1 - tre * tre))
                ce = cor_e * (0.65 + 0.45 * dome_e)[..., None] * r.uniform(0.85, 1.1)
                cena.put(int((x + px) * S) + xe, int((1030 + py) * S) + ye, ae, ce, dome_e * 3, 0.7, z + 0.01)
    alb, A, h, rg, ao = cena.fecha(escurece=0.25)
    y = (np.arange(c.N, dtype=F) / c.N)[:, None]
    pe = 0.5 + 0.5 * smooth(0.98, 0.55, y)      # base do tufo mais escura (sombra do próprio tufo e do chão)
    alb = alb * (0.72 + 0.28 * pe)[..., None]
    return dict(albedo=alb, h=h, rough=rg, alpha=A, ao=ao * pe, aok=0.5)


def flor(c, cena, r, x, y, tipo, k, z, ruido):
    """Cabeça de flor vista em 3/4 (k = achatamento vertical) com o centro em (x, y) px-1024."""
    S = float(c.s)
    cfg = {
        'margarida': dict(n=18, R=(30, 38), w=0.2, forma='oval', cor=(236, 234, 224), base=(220, 214, 160),
                          miolo=(222, 168, 34), rm=0.24),
        'papoula': dict(n=4, R=(38, 50), w=0.95, forma='redonda', cor=(196, 34, 22), base=(40, 22, 20),
                        miolo=(52, 66, 40), rm=0.2),
        'centaurea': dict(n=11, R=(22, 30), w=0.38, forma='lanca', cor=(64, 92, 200), base=(98, 54, 150),
                          miolo=(64, 40, 110), rm=0.22),
        'ranunculo': dict(n=5, R=(16, 22), w=0.85, forma='redonda', cor=(238, 196, 30), base=(220, 170, 20),
                          miolo=(170, 170, 50), rm=0.3),
    }[tipo]
    R = r.uniform(*cfg['R'])
    pet = []
    f0 = r.uniform(0, TAU)
    for i in range(cfg['n']):
        th = f0 + i * TAU / cfg['n'] + r.normal(0, 0.06)
        dx, dy = np.cos(th), k * np.sin(th)
        pet.append((dy, np.arctan2(dy, dx), R * np.sqrt(dx * dx + dy * dy) * r.uniform(0.9, 1.05)))
    pet.sort(key=lambda q: q[0])
    for dy, ang, L in pet:
        W = R * cfg['w'] * (0.75 + 0.25 * abs(np.cos(ang)))
        a, sr, tr, x0, y0 = folha_sp(c, max(L, 6), max(W, 3), ang, cfg['forma'], curva=r.normal(0, 0.05), pecíolo=0.02)
        nz = recorte(ruido, int(y * S) + y0, int(x * S) + x0, *a.shape)
        col = mixc(np.asarray(rgb(*cfg['cor']), F) * (0.88 + 0.2 * nz)[..., None], rgb(*cfg['base']),
                   (1 - smooth(0.0, 0.3, sr)) * 0.85)
        col = col * (0.9 + 0.1 * (1 - np.abs(tr)))[..., None] * (1 - 0.06 * np.exp(-(tr / 0.12) ** 2))[..., None]
        h = (0.15 * np.sin(np.pi * sr) + 0.1 * (1 - tr * tr)) * W * 0.5 + (dy > 0) * 2.0
        cena.put(int(x * S) + x0, int(y * S) + y0, a, col, h.astype(F), 0.55, z + 0.002 * (dy + 1))
    rm = R * cfg['rm']
    a, domo, x0, y0 = seixo_sp(c, rm, rm * (0.55 + 0.45 * k), 0)
    nz = recorte(ruido, int(y * S) + y0, int(x * S) + x0, *a.shape)
    col = np.asarray(rgb(*cfg['miolo']), F) * (0.55 + 0.5 * domo + 0.25 * nz)[..., None]
    cena.put(int(x * S) + x0, int(y * S) + y0, a, col, (domo * rm * 0.6 + 3).astype(F), 0.7, z + 0.01)


@material('flores', 'cartao', 0.6,
          'Moita de flores do campo vista de lado: margaridas, papoulas, centáureas, botões-de-ouro e lavanda, '
          'com caules e folhas. Cartão RGBA.',
          'Prados de Valdoria, jardins de aldeia, túmulos, beira de estradas, campos de Elísia. Use 2 planos cruzados.',
          cartao=True)
def flores(c):
    r = c.rng
    S = float(c.s)
    cena = Cena(c)
    ruido = n01(tile_ruido(c, 256, 6, 3))
    verdes = [(0, (38, 62, 26)), (0.5, (56, 86, 34)), (1, (82, 108, 44))]
    tipos = ['margarida'] * 6 + ['papoula'] * 4 + ['centaurea'] * 4 + ['ranunculo'] * 5 + ['lavanda'] * 4
    specs = [(r.random(), 'folha', None) for _ in range(46)] + [(r.random(), 'flor', t) for t in tipos]
    specs.sort(key=lambda q: q[0])
    for z, kind, tipo in specs:
        x = float(np.clip(r.normal(512, 150), 120, 904))
        if kind == 'folha':
            lean = (x - 512) / 512 * 0.6 + r.normal(0, 0.25)
            L = r.uniform(140, 380)
            a, sr, tr, x0, y0 = haste(c, L, r.uniform(10, 18), -np.pi / 2 + lean, np.sign(lean) * r.uniform(0.05, 0.25),
                                      afina=0.9)
            base = ramp(F(np.clip(r.normal(0.4 + 0.3 * z, 0.2), 0, 1)), verdes)
            col = base * (0.8 + 0.25 * (1 - tr * tr))[..., None] * (0.85 + 0.25 * sr)[..., None]
            h = (0.3 * np.abs(tr) - 0.22 * tr * tr) * 6
            cena.put(int(x * S) + x0, int(1030 * S) + y0, a, col, h.astype(F), 0.55, z)
            continue
        H = r.uniform(380, 900) if tipo != 'ranunculo' else r.uniform(260, 600)
        ang = -np.pi / 2 + (x - 512) / 512 * 0.25 + r.normal(0, 0.1)
        curva = r.normal(0, 0.06)
        for _ in range(6):
            tx, ty, _a = centro_haste(H, ang, curva, 1.0)
            if dentro(x + tx, 1030 + ty, 60):
                break
            H *= 0.88
        a, sr, tr, x0, y0 = haste(c, H, r.uniform(3.5, 4.8), ang, curva, afina=0.25)
        base = ramp(F(r.random()), verdes)
        col = base * (0.7 + 0.4 * np.sqrt(clamp01(1 - tr * tr)))[..., None]
        cena.put(int(x * S) + x0, int(1030 * S) + y0, a, col, (np.sqrt(clamp01(1 - tr * tr)) * 2).astype(F), 0.6, z)
        for s in r.uniform(0.15, 0.6, r.integers(1, 3)):
            px, py, dd = centro_haste(H, ang, curva, s)
            lado = r.choice([-1, 1])
            af, srf, trf, xf, yf = folha_sp(c, r.uniform(50, 100), r.uniform(10, 18), dd + lado * r.uniform(0.4, 0.8), 'lanca',
                                            curva=lado * 0.08)
            bf = ramp(F(r.random()), verdes)
            cf = bf * (0.8 + 0.25 * (1 - trf * trf))[..., None]
            cena.put(int((x + px) * S) + xf, int((1030 + py) * S) + yf, af, cf, ((1 - trf * trf) * 2).astype(F), 0.55, z)
        tx, ty, dd = centro_haste(H, ang, curva, 1.0)
        if tipo == 'lavanda':
            for s in np.arange(0.74, 1.0, 0.018):
                px, py, dd = centro_haste(H, ang, curva, s)
                for lado in (-1, 1):
                    ab, srb, trb, xb, yb = folha_sp(c, r.uniform(9, 13), r.uniform(6, 8), dd + lado * r.uniform(0.3, 0.9),
                                                    'oval', pecíolo=0.05)
                    domo = np.sqrt(clamp01(1 - trb * trb))
                    cb = ramp(F(r.random()), [(0, (86, 62, 140)), (1, (140, 112, 196))]) * (0.65 + 0.45 * domo)[..., None]
                    cena.put(int((x + px) * S) + xb, int((1030 + py) * S) + yb, ab, cb, (domo * 2.5 + 1).astype(F), 0.6,
                             z + 0.01)
        else:
            flor(c, cena, r, x + tx, 1030 + ty, tipo, r.uniform(0.4, 0.85), z + 0.01, ruido)
    alb, A, h, rg, ao = cena.fecha(escurece=0.2)
    y = (np.arange(c.N, dtype=F) / c.N)[:, None]
    pe = 0.55 + 0.45 * smooth(0.98, 0.6, y)
    alb = alb * (0.75 + 0.25 * pe)[..., None]
    return dict(albedo=alb, h=h, rough=rg, alpha=A, ao=ao * pe, aok=0.5)


def pina(c, L, W, ang, nlob, curva=0.0):
    """Folíolo de samambaia: lança com recortes (pínulas). Devolve (alfa, sr, tr, x0, y0)."""
    S = float(c.s)
    Lp, Wp = L * S, W * S
    s, t, x0, y0 = local_box(Lp, Wp * 0.6 + abs(curva) * Lp + 1, ang)
    sr = np.clip(s / Lp, 0, 1)
    t2 = t - curva * Lp * sr ** 2
    q = np.clip((sr - 0.04) / 0.96, 0, 1)
    prof = np.clip(np.sin(np.pi * q ** 0.85), 0, 1) ** 0.7 * (1 - 0.55 * q)
    lob = 0.5 + 0.5 * np.abs(np.cos(np.pi * q * nlob)) ** 0.6
    larg = Wp * 0.5 * prof * lob + 0.3 * S
    a = clamp01(larg - np.abs(t2) + 0.5) * clamp01(s + 0.5) * clamp01(Lp - s + 0.5)
    return a.astype(F), sr.astype(F), np.clip(t2 / np.maximum(larg, 0.5), -1, 1).astype(F), x0, y0


@material('samambaia', 'cartao', 1.0,
          'Samambaia: várias frondes arqueadas saindo do centro, folíolos recortados, pontas novas mais claras. Cartão RGBA.',
          'Sub-bosque de florestas úmidas, beira de riachos, Feéria (tinja de azul-violeta), ruínas sombreadas. '
          'Use 2–3 planos cruzados ou um leque de cartões.',
          cartao=True)
def samambaia(c):
    r = c.rng
    S = float(c.s)
    cena = Cena(c)
    ruido = n01(tile_ruido(c, 256, 5, 3))
    angs = np.linspace(-0.9, 0.9, 6) + r.normal(0, 0.06, 6)
    ordem = sorted(range(6), key=lambda i: r.random())
    for n, i in enumerate(ordem):
        z0 = n / 6
        ang = -np.pi / 2 + angs[i]
        L = r.uniform(820, 980) * (1 - 0.12 * abs(angs[i]))
        p, d = cresce(r, 512 + r.normal(0, 14), 1036, ang, L, 26, curv=0.015, grav=0.008 + 0.014 * abs(angs[i]))
        if len(p) < 6:
            continue
        Lr = comprimento(p)
        cor_f = ramp(F(np.clip(r.normal(0.5, 0.2), 0, 1)), [(0, (40, 74, 26)), (0.5, (58, 98, 34)), (1, (82, 122, 44))])
        a, sr, tr, x0, y0 = traco(c, p, lambda s: 3.6 - 2.4 * s)
        dome = np.sqrt(clamp01(1 - tr * tr))
        col = rgb(84, 92, 44) * (0.7 + 0.4 * dome)[..., None]
        cena.put(x0, y0, a, col, (dome * 2.5).astype(F), 0.6, z0 * 0.9)
        nper = int(Lr / 30)
        for k in range(nper):
            s = 0.07 + 0.92 * (k + 0.5) / nper
            x, y, dd = ponto(p, d, s)
            Lp = 0.2 * Lr * np.clip(np.sin(np.pi * np.clip(s * 1.02, 0, 1) ** 0.8), 0, 1) ** 0.75 + 8
            for lado in (-1, 1):
                ap = dd + lado * (1.15 - 0.45 * s + r.normal(0, 0.05))
                tx, ty = x + np.cos(ap) * Lp, y + np.sin(ap) * Lp
                if not dentro(tx, ty, 6):
                    continue
                a, sr, tr, x0, y0 = pina(c, Lp, Lp * 0.22 + 5, ap, max(3, int(Lp / 9)), curva=lado * 0.06 + r.normal(0, 0.03))
                nz = recorte(ruido, int(y * S) + y0, int(x * S) + x0, *a.shape)
                col = cor_f * (0.82 + 0.3 * nz)[..., None]
                col = mixc(col, np.clip(cor_f * 1.45 + rgb(20, 24, 0), 0, 1), np.exp(-(tr / 0.1) ** 2) * 0.4 + smooth(0.85, 1, s) * 0.35)
                if s < 0.2 and r.random() < 0.3:
                    col = mixc(col, rgb(120, 92, 48) * (0.8 + 0.3 * nz)[..., None], 0.7)
                h = (0.25 * np.abs(tr) - 0.2 * tr * tr) * (1 - np.abs(tr) ** 6) * Lp * 0.15 - 0.4 * np.exp(-(tr / 0.1) ** 2)
                cena.put(int(x * S) + x0, int(y * S) + y0, a, col, h.astype(F), 0.55 + 0.1 * nz,
                         z0 * 0.9 + 0.1 * r.random())
    alb, A, h, rg, ao = cena.fecha(escurece=0.3)
    y = (np.arange(c.N, dtype=F) / c.N)[:, None]
    pe = 0.55 + 0.45 * smooth(0.99, 0.7, y)
    return dict(albedo=alb * (0.8 + 0.2 * pe)[..., None], h=h, rough=rg, alpha=A, ao=ao * pe, aok=0.5)


def folha_hera(c, L, ang):
    """Folha de hera (palmada, 5 lobos) com o pecíolo no ponto de carimbo. Devolve (alfa, h, nervura, x0, y0)."""
    S = float(c.s)
    Lp = L * S
    s, t, x0, y0 = local_box(Lp, Lp * 0.62, ang)
    sc = 0.34 * Lp
    px, py = s - sc, t
    m = np.full(s.shape, -1e9, F)
    ner = np.zeros(s.shape, F)
    for phi, lf, wf in ((0.0, 0.66, 0.34), (0.95, 0.48, 0.36), (-0.95, 0.48, 0.36), (1.85, 0.3, 0.42), (-1.85, 0.3, 0.42)):
        cp, sp = np.cos(phi), np.sin(phi)
        p = px * cp + py * sp
        q = -px * sp + py * cp
        Lk = lf * Lp
        Wk = wf * Lk
        frente = Wk * clamp01(1 - p / Lk) ** 0.9 * (p >= 0)
        tras = Wk * np.sqrt(clamp01(1 - (p / (0.35 * Lk)) ** 2)) * (p < 0)
        m = np.maximum(m, frente + tras - np.abs(q))
        ner = np.maximum(ner, np.exp(-(q / (0.9 * S)) ** 2) * (p > 0) * (p < 0.88 * Lk))
    m = np.maximum(m, 0.2 * Lp - np.sqrt(px * px + py * py))
    a = clamp01(m + 0.5)
    h = np.sqrt(clamp01(m / (0.22 * Lp))) * 0.05 * L - 0.5 * ner
    return a.astype(F), h.astype(F), (ner * (a > 0)).astype(F), x0, y0


@material('hera', 'cartao', 1.0,
          'Hera cobrindo parede: ramos que se cruzam e folhas de 5 lobos com nervuras claras; repete sem costura '
          '(alfa transparente entre as folhas).',
          'Por cima de muros, torres, ruínas e troncos: plano com polygonOffset na frente da parede, ou decalque. '
          'Ajuste a densidade cortando o alfa com alphaTest mais alto.',
          cartao=True)
def hera(c):
    r = c.rng
    S = float(c.s)
    cena = Cena(c, wrap=True)
    ruido = n01(tile_ruido(c, 256, 6, 3))
    cip = []
    for _ in range(8):
        p, d = cresce(r, r.uniform(0, 1024), r.uniform(0, 1024), r.uniform(0, TAU), r.uniform(1100, 1600), 40, curv=0.12,
                      solto=False)
        cip.append((p, d))
    for p, d in cip:
        for k in range(0, len(p) - 1, 8):
            seg = p[k:k + 9]
            if len(seg) < 2:
                continue
            a, sr, tr, x0, y0 = traco(c, seg, lambda s: np.full_like(s, 2.6))
            dome = np.sqrt(clamp01(1 - tr * tr))
            cena.put(x0, y0, a, rgb(78, 64, 46) * (0.6 + 0.5 * dome)[..., None], (dome * 2.6).astype(F), 0.8, 0.1)
    specs = []
    for p, d in cip:
        L = comprimento(p)
        s = r.uniform(0, 30)
        lado = 1
        while s < L:
            x, y, a = ponto(p, d, s / L)
            lado = -lado
            ap = a + lado * r.uniform(0.7, 1.5)
            Lpec = r.uniform(14, 34)
            specs.append((r.random(), x, y, ap, Lpec, r.uniform(55, 95)))
            s += r.uniform(24, 36)
    specs.sort(key=lambda q: q[0])
    verde = [(0, (24, 44, 22)), (0.45, (38, 64, 28)), (0.8, (58, 88, 36)), (1, (88, 112, 44))]
    for z, x, y, ap, Lpec, L in specs:
        a, sr, tr, x0, y0 = haste(c, Lpec, 2.2, ap, r.normal(0, 0.1), afina=0.3)
        cena.put(int(x * S) + x0, int(y * S) + y0, a, rgb(92, 100, 50) * (0.75 + 0.3 * (1 - tr * tr))[..., None],
                 (1 - tr * tr) * 1.2, 0.6, 0.15 + 0.3 * z)
        tx, ty, td = centro_haste(Lpec, ap, 0, 1.0)
        al = td + r.normal(0, 0.35)
        a, h, ner, x0, y0 = folha_hera(c, L, al)
        X, Y = int((x + tx) * S) + x0, int((y + ty) * S) + y0
        nz = recorte(ruido, Y, X, *a.shape)
        u = r.random()
        if u < 0.05:
            base = ramp(F(r.random()), [(0, (62, 34, 36)), (1, (94, 50, 46))])
        elif u < 0.25:
            base = ramp(F(r.random()), [(0, (70, 100, 36)), (1, (104, 126, 48))])
        else:
            base = ramp(F(np.clip(r.normal(0.35 + 0.4 * z, 0.18), 0, 1)), verde)
        col = base * (0.82 + 0.32 * nz)[..., None]
        col = mixc(col, rgb(150, 162, 120), ner * 0.65)
        cena.put(X, Y, a, col, h, 0.32 + 0.14 * nz + 0.1 * ner, 0.3 + 0.7 * z)
    alb, A, h, rg, ao = cena.fecha(escurece=0.3)
    return dict(albedo=alb, h=h, rough=rg, alpha=A, ao=ao, aok=0.6)
