# Tecidos e couro: tecido (linho rústico), tecido_estandarte (sarja clara para tingir), couro.
from nucleo import *
from mat_solo import grao


def trama(c, n, sarja=False):
    """Tecelagem: fios de urdume (verticais) e trama (horizontais). n par = fios por repetição."""
    U = c.U * n
    V = c.V * n
    i = np.floor(U).astype(np.int64)
    j = np.floor(V).astype(np.int64)
    fu = U - i
    fv = V - j
    if sarja:
        cima = (((i + j) % 4) < 2).astype(F)
    else:
        cima = ((i + j) % 2 == 0).astype(F)
    sob = c.blur(cima, 1024 / n * 0.28)
    slub_w = 0.8 + 0.14 * c.perlin(c.u, c.v, n * 2, 6) + 0.06 * por_id(c, i % n, -1, 1, n)
    slub_f = 0.8 + 0.14 * c.perlin(c.u, c.v, 6, n * 2) + 0.06 * por_id(c, j % n, -1, 1, n)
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


@material('tecido', 'tecido', 0.3, 'Linho/lã rústica tecida à mão (tela), fios irregulares e fiapos.',
          'Roupas de camponeses, sacos, toldos, velas, cortinas, tendas, panos de mesa. Pode tingir com material.color.')
def tecido(c):
    h, urd, fio, fib, perfil = trama(c, 96)
    h = h + c.fbm(6, 3) * 0.6 + c.perlin(c.u, c.v, 400) * 0.15
    cor = np.where(urd[..., None], rgb(178, 162, 130), rgb(188, 174, 144))
    cor = cor * (0.9 + 0.12 * fio + 0.06 * fib)[..., None] * (0.72 + 0.28 * perfil)[..., None]
    cor = cor * (1 - 0.1 * smooth(0.5, 0.9, n01(c.fbm(4, 4))))[..., None]
    rough = 0.9 + 0.05 * fib
    return dict(albedo=cor, h=h, rough=rough, aok=1.2)


@material('tecido_estandarte', 'tecido', 0.3, 'Sarja de lã clara (diagonais) para estandartes, bandeiras, capas e tapeçarias — feita para tingir.',
          'Estandartes da Legião, bandeiras de Valdoria, capas, tapeçarias, tendas nobres. Albedo quase branco: use material.color para a cor.')
def tecido_estandarte(c):
    h, urd, fio, fib, perfil = trama(c, 128, sarja=True)
    h = h + c.fbm(5, 3) * 0.5
    cor = np.where(urd[..., None], rgb(224, 220, 212), rgb(232, 228, 220))
    cor = cor * (0.93 + 0.07 * fio + 0.04 * fib)[..., None] * (0.78 + 0.22 * perfil)[..., None]
    rough = 0.88 + 0.05 * fib
    return dict(albedo=cor, h=h, rough=rough, aok=1.2)


@material('couro', 'tecido', 0.5, 'Couro curtido com grão, vincos, poros, partes gastas mais claras e brilhantes.',
          'Selas, arreios, cintos, bainhas, botas, bolsas, encadernações, escudos de couro, cadeiras.')
def couro(c):
    u, v = c.warp(5, 0.02)
    vo = c.voronoi(150, u=u, v=v, relax=1)
    grao_c = c.blur(np.sqrt(clamp01(vo['edge'] * F(1024 / 150) / 2.5)), 0.7) * 0.55
    vinco = c.fbm(5, 4, u=u, v=v, ridged=True)
    vinco2 = c.fbm(12, 3, u=u, v=v, ridged=True)
    poros = smooth(0.8, 0.92, n01(c.perlin(c.u, c.v, 300) + 0.4 * c.perlin(c.u, c.v, 600)))
    h = grao_c - vinco * 4 - vinco2 * 1.6 + c.fbm(3, 4) * 3 - poros * 0.3
    gasto = smooth(0.55, 0.8, n01(c.fbm(4, 4) + c.blur(h, 20) * 0.1))
    risc = (1 - smooth(0, 0.012, np.abs(c.perlin(c.U + c.V, c.V - c.U, 3, 200)))) * smooth(0.6, 0.75, n01(c.fbm(5, 3)))
    cav = c.cav(h, 3, 1.5)
    cor = ramp(n01(c.fbm(6, 4) + 0.3 * grao_c), [(0, (78, 46, 28)), (0.5, (100, 60, 34)), (1, (122, 76, 44))])
    cor = mixc(cor, rgb(150, 104, 66), gasto * 0.45)
    cor = mixc(cor, rgb(170, 130, 96), risc * 0.5)
    cor = cor * (1 - 0.45 * cav - 0.25 * vinco)[..., None]
    rough = 0.62 - 0.2 * gasto + 0.08 * cav + 0.05 * c.fbm(30, 3)
    return dict(albedo=cor, h=h - risc * 0.2, rough=rough)
