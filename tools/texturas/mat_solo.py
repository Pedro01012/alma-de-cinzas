# Chãos: grama, grama_seca, terra, lama, cascalho, areia, neve, musgo, chao_floresta.
from nucleo import *


def grao(c, a=1.0):
    return (c.perlin(c.u, c.v, 220) * 0.55 + c.perlin(c.u, c.v, 440) * 0.28) * F(a)


def amostra(campo, x, y):
    N = campo.shape[0]
    return campo[int(y) % N, int(x) % N]


def gramado(c, vivas, secas, frac_seca, dens, solo_cor, Lmin=26, Lmax=60):
    N = c.N
    r = c.rng
    solo_h = c.fbm(4, 4) * 3 + c.fbm(30, 3) * 1.2 + grao(c, 0.5)
    lay = Layer(N, r0=0.95, wrap=True)
    lay.rgb[:] = ramp(n01(c.fbm(8, 4) + c.fbm(40, 3) * 0.5), solo_cor)
    lay.h[:] = solo_h
    macro = n01(c.fbm(3, 4) * 0.7 + c.fbm(9, 3) * 0.3)
    secura = n01(c.fbm(4, 4) + c.fbm(12, 3) * 0.4)
    var = []
    for k in range(64):
        L = r.uniform(Lmin, Lmax)
        a, sr, tr, x0, y0 = haste(c, L, r.uniform(2.4, 4.2), r.uniform(0, TAU), r.uniform(-0.3, 0.3))
        sh = (0.5 + 0.5 * sr ** 0.6) * (0.82 + 0.18 * (1 - tr * tr)) * (1 + 0.12 * (tr > 0.25))
        hh = np.sqrt(clamp01(1 - tr * tr)) * 1.0 + sr * 3.0
        var.append((a, sh[..., None].astype(F), hh.astype(F), x0, y0))
    n = int(42000 * dens)
    xs = r.uniform(0, N, n)
    ys = r.uniform(0, N, n)
    zs = np.sort(r.random(n))
    ks = r.integers(0, len(var), n)
    tv = r.random(n)
    for i in range(n):
        x, y, z = xs[i], ys[i], zs[i]
        a, sh, hh, x0, y0 = var[ks[i]]
        mac = amostra(macro, x, y)
        seca = tv[i] < frac_seca * (0.4 + 1.2 * amostra(secura, x, y))
        if seca:
            col = ramp(np.float32(r.random()), secas)
            rr = 0.9
        else:
            col = ramp(np.float32(0.65 * r.random() + 0.35 * mac), vivas)
            rr = 0.72
        bright = 0.5 + 0.55 * z
        lay.put(int(x) + x0, int(y) + y0, a, sh * (col * bright), z * 14 + hh, rr)
    return lay


VIVAS = [(0, (52, 74, 24)), (0.3, (68, 92, 30)), (0.6, (88, 110, 38)), (0.85, (112, 124, 48)), (1, (130, 132, 60))]
SECAS = [(0, (124, 104, 62)), (0.5, (160, 138, 86)), (1, (186, 166, 112))]
SOLO = [(0, (44, 36, 26)), (1, (76, 62, 44))]


@material('grama', 'chao', 2.0, 'Gramado denso visto de cima: milhares de folhas de grama em camadas, verdes variados e algumas secas.',
          'Chão principal de Valdoria (campos, vales, beira de estrada). 1 repetição = 2 m. Misture com terra pela altura/inclinação.')
def grama(c):
    lay = gramado(c, VIVAS, SECAS, 0.08, 1.0, SOLO)
    return dict(albedo=lay.rgb, h=lay.h, rough=lay.r, aok=1.3)


@material('grama_seca', 'chao', 2.0, 'Capim seco e amarelado, mais ralo, com terra aparecendo.',
          'Planícies secas, Encruzilhada, arredores da Árvore Morta, fim de outono, colinas ventosas.')
def grama_seca(c):
    vivas = [(0, (92, 96, 44)), (0.5, (118, 116, 56)), (1, (140, 130, 70))]
    secas = [(0, (132, 110, 66)), (0.4, (166, 142, 90)), (0.75, (190, 168, 114)), (1, (206, 190, 140))]
    lay = gramado(c, vivas, secas, 0.62, 0.75, [(0, (70, 56, 40)), (1, (112, 92, 66))], 30, 70)
    return dict(albedo=lay.rgb, h=lay.h, rough=lay.r, aok=1.2)


def pedrinhas(c, lay, n, rmin, rmax, paleta, zbase=0.0, zesc=1.0, rough=(0.7, 0.9), brilho=(0.72, 1.1)):
    N = c.N
    r = c.rng
    rt = tile_ruido(c, 128, 6, 3)
    for i in range(n):
        rx = r.uniform(rmin, rmax)
        ry = rx * r.uniform(0.6, 1.0)
        a, dome, x0, y0 = seixo_sp(c, rx, ry, r.uniform(0, np.pi))
        H, W = a.shape
        tex = recorte(rt, int(r.integers(128)), int(r.integers(128)), H, W)
        col = ramp(np.float32(r.random()), paleta)
        sh = (brilho[0] + (brilho[1] - brilho[0]) * (0.55 * dome + 0.45 * (tex * 0.5 + 0.5)))[..., None]
        x, y = int(r.uniform(0, N)), int(r.uniform(0, N))
        hb = amostra(lay.h, x, y)
        lay.put(x + x0, y + y0, a, sh * col, hb * zbase + (dome * min(rx, ry) * 0.7 + tex * 0.6) * zesc + r.uniform(0, 1.5),
                r.uniform(*rough), hmode='max')


def gravetos(c, lay, n, Lr, Wr, paleta, z=4.0):
    N = c.N
    r = c.rng
    for i in range(n):
        a, sr, tr, x0, y0 = haste(c, r.uniform(*Lr), r.uniform(*Wr), r.uniform(0, TAU), r.uniform(-0.15, 0.15), afina=0.15)
        col = ramp(np.float32(r.random()), paleta)
        sh = (0.75 + 0.35 * np.sqrt(clamp01(1 - tr * tr)))[..., None]
        x, y = int(r.uniform(0, N)), int(r.uniform(0, N))
        lay.put(x + x0, y + y0, a, sh * col, amostra(lay.h, x, y) + z * np.sqrt(clamp01(1 - tr * tr)) + 1, 0.85, hmode='max')


@material('terra', 'chao', 2.0, 'Terra marrom com torrões, pedrinhas e gravetos.',
          'Estradas e trilhas, hortas, chão de aldeia, margens, base para misturar com grama. 1 repetição = 2 m.')
def terra(c):
    N = c.N
    u, v = c.warp(5, 0.02)
    torrao = smooth(0.45, 0.85, n01(c.fbm(16, 3, u=u, v=v))) * 3.5 + (1 - np.abs(c.perlin(u, v, 40))) * 1.4 + (1 - np.abs(c.perlin(u, v, 90))) * 0.6
    h = c.fbm(3, 5) * 10 + c.fbm(12, 4) * 3 + torrao + c.fbm(60, 3) * 0.8 + grao(c, 0.6)
    lay = Layer(N, r0=0.92, wrap=True)
    t = n01(h * 0.05 + c.fbm(10, 4) * 0.6 + c.fbm(40, 3) * 0.3)
    lay.rgb[:] = ramp(t, [(0, (56, 43, 31)), (0.4, (78, 61, 44)), (0.75, (100, 81, 60)), (1, (118, 98, 75))])
    lay.h[:] = h
    pal = [(0, (70, 64, 58)), (0.4, (92, 84, 74)), (0.7, (110, 100, 86)), (1, (124, 112, 96))]
    pedrinhas(c, lay, 520, 2.0, 6.0, pal, 1, 0.8, brilho=(0.62, 0.95))
    pedrinhas(c, lay, 70, 6.0, 13.0, pal, 1, 0.9, brilho=(0.65, 1.0))
    gravetos(c, lay, 36, (25, 80), (2.0, 4.5), [(0, (58, 44, 32)), (1, (100, 80, 56))], 3)
    gravetos(c, lay, 160, (8, 22), (1.2, 2.2), [(0, (66, 52, 38)), (1, (118, 100, 70))], 1.5)
    cav = c.cav(lay.h, 6, 1.5)
    alb = lay.rgb * (1 - 0.35 * cav)[..., None]
    rough = lay.r - 0.15 * cav
    return dict(albedo=alb, h=lay.h, rough=rough)


@material('lama', 'chao', 2.0, 'Lama molhada com poças rasas que refletem, bolhas e marcas.',
          'Pântano, estradas depois da chuva, curral, margem de rio. As poças têm rugosidade quase zero.')
def lama(c):
    u, v = c.warp(4, 0.04)
    u2, v2 = c.warp(12, 0.01, u=u, v=v)
    sulcos = c.fbm(5, 4, u=u2, v=v2, ridged=True) * 7
    h = c.fbm(3, 5, u=u, v=v) * 16 + sulcos + c.fbm(14, 4, u=u2, v=v2) * 3 + c.fbm(50, 3) * 0.8 + grao(c, 0.25)
    vo = c.voronoi(40, relax=1)
    rr = por_id(c, vo['id'], 0.08, 0.2, 1600)
    buraco = (1 - smooth(0.75, 1.0, vo['f1'] / rr)) * (por_id(c, vo['id'], 0, 1, 1600) > 0.9)
    h = h - buraco * 1.5
    nivel = np.percentile(h[::4, ::4], 20)
    poca = smooth(nivel + 0.8, nivel - 0.4, h)
    borda = smooth(nivel + 3, nivel + 0.5, h) * (1 - poca)
    h = np.maximum(h, nivel)
    t = n01(c.fbm(6, 4) + c.fbm(30, 3) * 0.4 + sulcos * 0.04)
    alb = ramp(t, [(0, (40, 32, 24)), (0.5, (58, 46, 34)), (1, (82, 66, 48))])
    seco = smooth(0.62, 0.92, n01(c.blur(h, 6)))
    alb = mixc(alb, alb * rgb(320, 300, 270), seco * 0.45)
    alb = alb * (1 + 0.08 * c.perlin(c.u, c.v, 260))[..., None]
    alb = mixc(alb, rgb(34, 28, 22), poca * 0.9)
    alb = mixc(alb, alb * 0.8, borda * 0.6)
    cav = c.cav(h, 5, 1.5)
    alb = alb * (1 - 0.3 * cav)[..., None]
    rough = np.clip(0.3 + 0.4 * seco + 0.06 * c.fbm(20, 3), 0, 1) * (1 - poca) * (1 - 0.4 * borda) + 0.03 * poca
    return dict(albedo=alb, h=h, rough=rough)


@material('cascalho', 'chao', 1.0, 'Cascalho/brita solta: pedrinhas arredondadas e lascadas de tamanhos e cores variados.',
          'Caminhos de jardim, leito seco de rio, pátios, beira de estrada, fundo de poço raso. 1 repetição = 1 m.')
def cascalho(c):
    N = c.N
    lay = Layer(N, r0=0.95, wrap=True)
    lay.rgb[:] = ramp(n01(c.fbm(20, 3) + grao(c, 0.6)), [(0, (60, 54, 48)), (1, (110, 102, 92))])
    lay.h[:] = c.fbm(6, 3) * 2 + grao(c, 0.5)
    pal = [(0, (88, 86, 84)), (0.2, (120, 116, 110)), (0.4, (146, 138, 126)), (0.55, (170, 162, 150)), (0.7, (128, 108, 90)),
           (0.85, (100, 96, 100)), (1, (186, 180, 172))]
    pedrinhas(c, lay, 5200, 2.5, 6.0, pal, 0.3, 1.0, (0.75, 0.9))
    pedrinhas(c, lay, 2600, 6.0, 14.0, pal, 0.5, 1.0, (0.6, 0.85))
    pedrinhas(c, lay, 380, 14.0, 24.0, pal, 0.7, 1.0, (0.55, 0.8))
    cav = c.cav(lay.h, 4, 1.4)
    alb = lay.rgb * (1 - 0.45 * cav)[..., None] * (1 + 0.06 * c.perlin(c.u, c.v, 300))[..., None]
    return dict(albedo=alb, h=lay.h, rough=lay.r, aok=1.3)


@material('areia', 'chao', 2.0, 'Areia fina com ondulações do vento, grãos brilhantes e conchinhas/pedrinhas raras.',
          'Praias, margens, dunas, arena, leito de rio. 1 repetição = 2 m.')
def areia(c):
    N = c.N
    u, v = c.warp(3, 0.03, oct=4)
    fase = (u * 14 + v * 5 + c.fbm(3, 4, u=u, v=v) * 1.2)
    s = fase - np.floor(fase)
    onda = np.where(s < 0.72, smooth(0, 0.72, s), 1 - smooth(0.72, 1.0, s))
    amp = 1.0 + 3.2 * smooth(0.35, 0.7, n01(c.fbm(4, 3)))
    h = onda * amp + c.fbm(3, 5) * 9 + c.fbm(20, 3) * 1.0 + c.perlin(c.u, c.v, 300) * 0.35 + c.perlin(c.u, c.v, 600) * 0.2
    lay = Layer(N, r0=0.9, wrap=True)
    t = n01(onda * 0.5 + c.fbm(8, 4) * 0.5 + c.fbm(40, 3) * 0.2)
    lay.rgb[:] = ramp(t, [(0, (164, 144, 108)), (0.5, (192, 172, 134)), (1, (212, 194, 158))])
    lay.h[:] = h
    pedrinhas(c, lay, 260, 1.5, 4.5, [(0, (120, 110, 96)), (0.5, (220, 210, 196)), (1, (90, 80, 72))], 1, 0.8)
    brilho = smooth(0.985, 1.0, c.rng.random((N, N), dtype=F))
    alb = lay.rgb * (1 + 0.08 * c.perlin(c.u, c.v, 500))[..., None] + brilho[..., None] * 0.25
    cav = c.cav(lay.h, 6, 1.5)
    alb = alb * (1 - 0.25 * cav)[..., None]
    rough = lay.r - 0.5 * brilho
    return dict(albedo=alb, h=lay.h, rough=rough)


@material('neve', 'chao', 2.0, 'Neve moldada pelo vento: cristas (sastrugi), ondulações finas, crosta de gelo lisa, sombras azuladas e cristais que cintilam.',
          'Pedra-Fria, Pico do Alvorecer, topo de montanhas, telhados no inverno. O vento corre no sentido do U.')
def neve(c):
    N = c.N
    u, v = c.warp(2, 0.07)
    base = c.fbm(2, 5, u=u, v=v) * 34 + c.fbm(5, 4, u=u, v=v) * 8
    # sastrugi: cristas afiadas e alongadas na direção do vento
    crista = c.fbm(2, 4, u=u, v=v, fy=6, ridged=True) * 22 + c.fbm(4, 3, u=u, v=v, fy=12, ridged=True) * 7
    # ondulações finas atravessadas ao vento, só em algumas áreas
    fase = c.U * 30 + 1.6 * c.perlin(c.u, c.v, 3, 3) + 0.6 * c.perlin(c.u, c.v, 9, 9) + 0.25 * c.perlin(c.u, c.v, 20, 20)
    onda = (1 - np.abs(np.sin(np.pi * fase))) ** 2 * (0.6 + 0.4 * n01(c.perlin(c.u, c.v, 6, 14)))
    zona_onda = smooth(0.5, 0.75, n01(c.fbm(3, 3)))
    h = c.blur(base + crista, 1.2) + onda * 1.1 * zona_onda + c.fbm(40, 3) * 0.7 + c.perlin(c.u, c.v, 300) * 0.25
    # crosta de gelo: placas mais lisas
    gelo = smooth(0.7, 0.78, n01(c.fbm(4, 4) + 0.3 * c.fbm(14, 3)))
    h = h * (1 - 0.15 * gelo) + gelo * c.perlin(c.u, c.v, 60) * 0.2
    cav = c.cav(h, 14, 2.5)
    cav2 = c.cav(h, 4, 1.5)
    alb = ramp(n01(c.fbm(5, 3)), [(0, (226, 232, 240)), (1, (246, 248, 252))])
    alb = mixc(alb, rgb(168, 194, 232), clamp01(cav * 1.1))
    alb = mixc(alb, rgb(196, 214, 238), clamp01(cav2 * 0.8))
    alb = mixc(alb, rgb(214, 226, 240), gelo * 0.5)
    # cristais: pontinhos de 2 px (na resolução de cálculo) muito lisos e claros
    m = N // 2
    sp = (c.rng.random((m, m)) > 0.9965).astype(F)
    sp = np.kron(sp, np.ones((2, 2), F))
    alb = alb + sp[..., None] * 0.08
    rough = 0.72 - 0.4 * gelo + 0.05 * c.fbm(30, 3) - 0.6 * sp + 0.08 * cav
    lay = Layer(N, r0=0.7, wrap=True)
    lay.rgb[:] = alb
    lay.h[:] = h
    lay.r[:] = rough
    r = c.rng
    # sujeira rara: agulhas de pinheiro e pontinhos de terra trazidos pelo vento
    for _ in range(26):
        a, sr, tr, x0, y0 = haste(c, r.uniform(10, 22), r.uniform(1.0, 1.6), r.uniform(0, TAU), r.normal(0, 0.1), afina=0.4)
        x, y = int(r.uniform(0, N)), int(r.uniform(0, N))
        col = np.broadcast_to(rgb(92, 76, 52) * F(r.uniform(0.7, 1.2)), sr.shape + (3,))
        lay.put(x + x0, y + y0, a * 0.75, col, lay.h[y % N, x % N] * np.ones_like(a), 0.8)
    for _ in range(60):
        a, domo, x0, y0 = seixo_sp(c, r.uniform(0.8, 1.6), r.uniform(0.8, 1.6), 0)
        x, y = int(r.uniform(0, N)), int(r.uniform(0, N))
        col = np.broadcast_to(rgb(110, 102, 92) * F(r.uniform(0.6, 1.2)), domo.shape + (3,))
        lay.put(x + x0, y + y0, a * 0.6, col, lay.h[y % N, x % N] * np.ones_like(a), 0.8)
    return dict(albedo=lay.rgb, h=lay.h, rough=lay.r)


@material('musgo', 'chao', 1.0, 'Tapete de musgo em almofadas, com fios finos e cápsulas avermelhadas.',
          'Chão da Feéria, florestas úmidas, pedras e troncos caídos, telhados velhos, Pântano. 1 repetição = 1 m.')
def musgo(c):
    N = c.N
    u, v = c.warp(6, 0.015)
    fib = c.perlin(c.u, c.v, 200) * 0.55 + c.perlin(c.u, c.v, 400) * 0.55 + c.perlin(c.u, c.v, 800) * 0.35
    almof = c.fbm(8, 4, u=u, v=v) * 9 + (1 - np.abs(c.perlin(u, v, 28))) * 3.5 + (1 - np.abs(c.perlin(u, v, 60))) * 1.5
    h = almof + fib * 1.4
    lay = Layer(N, r0=0.96, wrap=True)
    morto = smooth(0.68, 0.82, n01(c.fbm(5, 4)))
    pontas = smooth(0.55, 0.95, n01(fib + 0.3 * c.perlin(c.u, c.v, 100)))
    t = n01(c.fbm(10, 3) * 0.6 + almof * 0.05 + fib * 0.15)
    cor = ramp(t, [(0, (30, 44, 14)), (0.35, (46, 66, 20)), (0.7, (70, 92, 28)), (1, (96, 114, 38))])
    cor = mixc(cor, cor * rgb(330, 310, 180), pontas * 0.35)
    cor = mixc(cor, ramp(t, [(0, (70, 58, 30)), (1, (126, 108, 58))]), morto * 0.7)
    lay.rgb[:] = cor * (0.72 + 0.32 * n01(fib))[..., None]
    lay.h[:] = h
    r = c.rng
    for i in range(1400):
        a, sr, tr, x0, y0 = haste(c, r.uniform(8, 16), r.uniform(0.9, 1.3), r.uniform(0, TAU), r.uniform(-0.3, 0.3), afina=0.1)
        x, y = int(r.uniform(0, N)), int(r.uniform(0, N))
        cap = smooth(0.82, 0.94, sr)
        col = mixc(np.broadcast_to(rgb(140, 96, 48), sr.shape + (3,)), rgb(104, 48, 28), cap)
        lay.put(x + x0, y + y0, a, col * (0.7 + 0.5 * sr)[..., None], amostra(lay.h, x, y) + 1 + sr * 3 + cap * 1.0, 0.7, hmode='max')
    cav = c.cav(lay.h, 5, 1.5)
    alb = lay.rgb * (1 - 0.3 * cav)[..., None]
    return dict(albedo=alb, h=lay.h, rough=lay.r, aok=1.1)


FOLHAS_MORTAS = [(0, (66, 46, 32)), (0.12, (96, 64, 38)), (0.26, (122, 80, 42)), (0.38, (160, 96, 40)), (0.5, (182, 142, 66)),
                 (0.6, (140, 62, 36)), (0.7, (112, 98, 80)), (0.8, (150, 136, 70)), (0.9, (130, 88, 50)), (1, (86, 62, 44))]


def serrapilheira(c, lay, n, paleta, formas, Lr, z0=0.0, zesc=10.0, rough=0.8):
    N = c.N
    r = c.rng
    rt = tile_ruido(c, 128, 8, 3)
    zs = np.sort(r.random(n))
    for i in range(n):
        L = r.uniform(*Lr)
        forma = formas[int(r.integers(len(formas)))]
        W = L * (0.45 if forma in ('oval', 'lobada') else 0.25 if forma == 'lanca' else 0.8)
        a, sr, tr, x0, y0 = folha_sp(c, L, W, r.uniform(0, TAU), forma, r.uniform(-0.2, 0.2))
        H, Wd = a.shape
        tex = recorte(rt, int(r.integers(128)), int(r.integers(128)), H, Wd)
        col = ramp(np.float32(r.random()), paleta)
        nerv = 1 - smooth(0.0, 0.08, np.abs(tr))
        veias = smooth(0.85, 1.0, np.abs(np.sin((sr * 9 - np.abs(tr) * 2.2) * np.pi))) * (1 - nerv)
        borda = smooth(0.7, 1.0, np.abs(tr))
        verso = r.random() < 0.18
        sh = (0.8 + 0.18 * tex + 0.16 * nerv + 0.1 * veias - 0.3 * borda) * (0.55 + 0.5 * zs[i]) * r.uniform(0.85, 1.12)
        if verso:
            col = sat(col[None, None, :] * 1.15, 0.6)[0, 0]
        enrola = r.uniform(-1, 1)
        hh = zs[i] * zesc + z0 + enrola * tr * tr * 3 + nerv * 0.6 + tex * 0.5
        x, y = int(r.uniform(0, N)), int(r.uniform(0, N))
        lay.put(x + x0, y + y0, a, sh[..., None] * col, hh, rough + 0.1 * r.random())


@material('chao_floresta', 'chao', 2.0, 'Chão de floresta: folhas secas de vários tipos e cores, gravetos, agulhas de pinheiro e terra escura.',
          'Florestas de Valdoria, trilhas no bosque, arredores da Árvore Morta (outono). 1 repetição = 2 m.')
def chao_floresta(c):
    N = c.N
    lay = Layer(N, r0=0.92, wrap=True)
    h0 = c.fbm(3, 5) * 6 + c.fbm(20, 3) * 1.5 + grao(c, 0.5)
    lay.rgb[:] = ramp(n01(c.fbm(10, 4) + c.fbm(50, 3) * 0.5), [(0, (34, 26, 20)), (1, (66, 50, 36))])
    lay.h[:] = h0
    gravetos(c, lay, 900, (12, 34), (0.8, 1.3), [(0, (90, 64, 40)), (1, (140, 104, 64))], 0.8)
    serrapilheira(c, lay, 1500, FOLHAS_MORTAS, ['oval', 'lobada', 'lobada', 'lanca', 'coracao'], (36, 84))
    gravetos(c, lay, 50, (40, 140), (2.5, 6.0), [(0, (58, 44, 34)), (1, (96, 76, 56))], 3)
    serrapilheira(c, lay, 160, [(0, (130, 92, 46)), (0.5, (176, 124, 56)), (1, (190, 156, 80))], ['oval', 'lobada'], (40, 76), 10, 3)
    gravetos(c, lay, 500, (14, 30), (0.8, 1.2), [(0, (120, 86, 50)), (1, (170, 130, 80))], 0.6)
    cav = c.cav(lay.h, 5, 1.5)
    alb = lay.rgb * (1 - 0.35 * cav)[..., None]
    return dict(albedo=alb, h=lay.h, rough=lay.r, aok=1.3)
