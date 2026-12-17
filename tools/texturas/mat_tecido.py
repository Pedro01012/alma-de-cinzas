# Tecidos e couro: tecido (linho rústico), tecido_estandarte (sarja clara para tingir), couro.
from nucleo import *
from mat_solo import grao


def trama(c, n, sarja=False, vaguear=0.0):
    """Tecelagem: fios de urdume (verticais) e trama (horizontais). n par = fios por repetição.
    vaguear = quanto os fios ondulam (em larguras de fio): tecido feito à mão não é reto."""
    U = c.U * n
    V = c.V * n
    if vaguear:
        U = U + F(vaguear) * (c.perlin(c.u, c.v, 2, 3) * 0.6 + c.perlin(c.u, c.v, 5, 7) * 0.4)
        V = V + F(vaguear) * (c.perlin(c.u, c.v, 3, 2) * 0.6 + c.perlin(c.u, c.v, 7, 5) * 0.4)
    i = np.floor(U).astype(np.int64)
    j = np.floor(V).astype(np.int64)
    fu = U - i
    fv = V - j
    if sarja:
        cima = (((i + j) % 4) < 2).astype(F)
    else:
        cima = ((i + j) % 2 == 0).astype(F)
    sob = c.blur(cima, 1024 / n * 0.28)
    slub_w = 0.78 + 0.16 * c.perlin(c.u, c.v, n * 2, 6) + 0.08 * por_id(c, i % n, -1, 1, n)
    slub_f = 0.78 + 0.16 * c.perlin(c.u, c.v, 6, n * 2) + 0.08 * por_id(c, j % n, -1, 1, n)
    pw = np.sqrt(clamp01(1 - ((fu - 0.5) / (0.5 * slub_w)) ** 2))
    pf = np.sqrt(clamp01(1 - ((fv - 0.5) / (0.5 * slub_f)) ** 2))
    T = 1024 / n * 0.35
    hw = pw * (0.35 + 0.65 * sob) * T
    hf = pf * (0.35 + 0.65 * (1 - sob)) * T
    fib_w = c.perlin(c.u, c.v, n * 3, n // 3) * 0.6 + c.perlin(c.u, c.v, n * 6, n // 2) * 0.4
    fib_f = c.perlin(c.u, c.v, n // 3, n * 3) * 0.6 + c.perlin(c.u, c.v, n // 2, n * 6) * 0.4
    urd = hw >= hf
    h = np.where(urd, hw + fib_w * 0.35, hf + fib_f * 0.35)
    fio = np.where(urd, por_id(c, i % n, 0, 1, n), por_id(c, j % n, 0, 1, n))
    fib = np.where(urd, fib_w, fib_f)
    perfil = np.where(urd, pw, pf)
    return h.astype(F), urd, fio, fib, perfil


def fiapos(c, lay, n, cor, comp=(10, 34), z=1.0):
    """Fiapos soltos por cima do tecido (fibras finas e curvas)."""
    r = c.rng
    N = c.N
    for _ in range(n):
        a, sr, tr, x0, y0 = haste(c, r.uniform(*comp), r.uniform(0.6, 1.0), r.uniform(0, TAU), r.normal(0, 0.25), afina=0.3)
        x, y = int(r.uniform(0, N)), int(r.uniform(0, N))
        k = r.uniform(0.85, 1.15)
        col = np.broadcast_to(np.asarray(cor, F) * F(k), sr.shape + (3,))
        lay.put(x + x0, y + y0, a * 0.8, col, lay.h[y % N, x % N] + z * (1 - np.abs(tr)), 0.95, hmode='max')


def manchas_agua(c, base_f=3, k=1.0):
    """Manchas de água/sujeira com contorno mais escuro (a 'linha de maré' que fica quando seca)."""
    x = n01(c.fbm(base_f, 4) + 0.35 * c.fbm(base_f * 4, 3))
    dentro = smooth(0.6, 0.63, x)
    borda = smooth(0.6, 0.62, x) - smooth(0.63, 0.67, x)
    return (dentro * 0.06 + clamp01(borda) * 0.16) * F(k), dentro


@material('tecido', 'tecido', 0.3, 'Linho/lã rústica tecida à mão (tela): fios grossos e irregulares, cor mesclada, fiapos e manchas.',
          'Roupas de camponeses, sacos, toldos, velas, cortinas, tendas, panos de mesa. Pode tingir com material.color.')
def tecido(c):
    N = c.N
    h, urd, fio, fib, perfil = trama(c, 80, vaguear=0.35)
    h = h + c.fbm(4, 3) * 4 + c.perlin(c.u, c.v, 400) * 0.15
    # cor mesclada: cada fio tem seu tom e o tom muda ao longo dele (fio fiado à mão)
    mescla = np.where(urd, c.perlin(c.u, c.v, 24, 160), c.perlin(c.u, c.v, 160, 24))
    cor = np.where(urd[..., None], rgb(172, 156, 124), rgb(184, 170, 140))
    cor = cor * (0.82 + 0.26 * fio + 0.08 * mescla + 0.05 * fib)[..., None] * (0.62 + 0.38 * perfil)[..., None]
    suj = smooth(0.45, 0.9, n01(c.fbm(3, 4) + 0.3 * c.fbm(12, 3)))
    cor = mixc(cor, cor * rgb(196, 182, 160), suj * 0.6)
    esc, dentro = manchas_agua(c, 3)
    cor = cor * (1 - esc)[..., None]
    lay = Layer(N, r0=0.92, wrap=True)
    lay.rgb[:] = cor
    lay.h[:] = h
    lay.r[:] = 0.9 + 0.05 * fib - 0.04 * dentro
    fiapos(c, lay, 260, rgb(200, 188, 160), (10, 36), 1.4)
    fiapos(c, lay, 90, rgb(120, 108, 88), (8, 22), 1.0)
    return dict(albedo=lay.rgb, h=lay.h, rough=lay.r, aok=1.3)


@material('tecido_estandarte', 'tecido', 0.3, 'Sarja de lã clara (diagonais bem marcadas) com dobras leves, para estandartes, bandeiras, capas e tapeçarias — feita para tingir.',
          'Estandartes da Legião, bandeiras de Valdoria, capas, tapeçarias, tendas nobres. Albedo quase branco: use material.color para a cor.')
def tecido_estandarte(c):
    N = c.N
    h, urd, fio, fib, perfil = trama(c, 112, sarja=True, vaguear=0.2)
    # dobras longas e suaves de pano guardado (sem vincos marcados)
    dobra = c.fbm(2, 3, fy=1) * 8 + c.perlin(c.u, c.v, 1, 3) * 5
    h = h + dobra + c.fbm(8, 3) * 0.5
    vinco = c.zeros()
    cor = np.where(urd[..., None], rgb(222, 218, 208), rgb(232, 228, 219))
    cor = cor * (0.9 + 0.1 * fio + 0.04 * fib)[..., None] * (0.7 + 0.3 * perfil)[..., None]
    desbot = n01(c.fbm(3, 4))
    cor = cor * (0.95 + 0.06 * desbot)[..., None] * (1 - 0.12 * vinco)[..., None]
    lay = Layer(N, r0=0.88, wrap=True)
    lay.rgb[:] = cor
    lay.h[:] = h
    lay.r[:] = 0.86 + 0.05 * fib
    fiapos(c, lay, 120, rgb(236, 232, 224), (8, 26), 1.0)
    return dict(albedo=lay.rgb, h=lay.h, rough=lay.r, aok=1.2)


@material('couro', 'tecido', 0.5, 'Couro curtido com grão em relevo, vincos de dobra, rugas finas, partes gastas mais claras e lisas e arranhões.',
          'Selas, arreios, cintos, bainhas, botas, bolsas, encadernações, escudos de couro, cadeiras.')
def couro(c):
    u, v = c.warp(6, 0.012)
    # grão: "seixinhos" irregulares separados por sulcos finos
    vo = c.voronoi(120, u=u, v=v, relax=1)
    e = vo['edge'] * F(1024 / 120)
    seixo = np.sqrt(clamp01(e / 3.0)) * por_id(c, vo['id'], 0.65, 1.0, 120 * 120)

    def linhas(fx, fy, w):
        n = c.perlin(u, v, fx, fy) + 0.35 * c.perlin(u, v, fx * 2, fy * 2)
        return 1 - smooth(0.0, w, np.abs(n))
    vinco = linhas(2, 5, 0.09) * smooth(0.45, 0.7, n01(c.fbm(4, 3)))
    vinco2 = linhas(6, 12, 0.08) * smooth(0.5, 0.75, n01(c.fbm(6, 3)))
    rugas = linhas(20, 30, 0.06) * smooth(0.5, 0.8, n01(c.fbm(5, 3)))
    gasto = smooth(0.55, 0.85, n01(c.fbm(6, 4) * 0.7 + c.fbm(20, 3) * 0.4))
    h = c.fbm(3, 4) * 5 + seixo * 1.4 * (1 - 0.7 * gasto) - vinco * 2.2 - vinco2 * 1.1 - rugas * 0.6
    # arranhões retos em dois ângulos (coeficientes inteiros: o ruído continua sem costura)
    r1 = 1 - smooth(0, 0.012, np.abs(c.perlin(c.U + c.V, c.V - c.U, 3, 160)))
    r2 = 1 - smooth(0, 0.012, np.abs(c.perlin(2 * c.U - c.V, c.U + 2 * c.V, 2, 150)))
    risc = np.maximum(r1 * smooth(0.62, 0.78, n01(c.fbm(5, 3))), r2 * smooth(0.66, 0.8, n01(c.fbm(4, 3))))
    oleo = smooth(0.6, 0.85, n01(c.fbm(4, 4) + 0.3 * c.fbm(14, 3)))
    cav = c.cav(h, 3, 1.5)
    cor = ramp(n01(c.fbm(4, 4) * 0.7 + c.fbm(16, 3) * 0.3), [(0, (90, 54, 32)), (0.5, (99, 60, 35)), (1, (108, 67, 39))])
    cor = cor * (1 - 0.22 * (1 - seixo) * (1 - gasto))[..., None]
    cor = mixc(cor, rgb(132, 88, 54), gasto * 0.16)
    cor = mixc(cor, rgb(70, 42, 25), oleo * 0.18)
    cor = mixc(cor, rgb(168, 124, 86), risc * 0.55)
    cor = cor * (1 - 0.3 * cav - 0.12 * vinco - 0.06 * vinco2 - 0.04 * rugas)[..., None]
    rough = 0.6 + 0.08 * (1 - seixo) - 0.18 * gasto - 0.12 * oleo + 0.08 * vinco + 0.04 * c.fbm(30, 3)
    return dict(albedo=cor, h=h - risc * 0.35, rough=rough)
