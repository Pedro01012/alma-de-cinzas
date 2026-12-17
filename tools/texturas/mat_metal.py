# Metais: ferro (com ferrugem), bronze (com pátina verde), ouro.
from nucleo import *
from mat_solo import grao


def riscos(c, n=3, lim=0.012):
    """Riscos finos em direções variadas (periódicos)."""
    U, V = c.U, c.V
    out = c.zeros()
    dirs = [(U, V, 2, 300), (U + V, V - U, 3, 260), (U - V, U + V, 3, 240), (V, U, 2, 280)]
    for k, (a, b, fx, fy) in enumerate(dirs[:n + 1]):
        lin = 1 - smooth(0, lim, np.abs(c.perlin(a, b, fx, fy)))
        out = np.maximum(out, lin * smooth(0.55, 0.75, n01(c.fbm(6, 3))))
    return out


def martelado(c, n=14, prof=2.0):
    vo = c.voronoi(n, relax=1)
    cov = -(1 - clamp01(vo['f1'] * 1.5)) ** 2 * prof
    return c.blur(cov, 1.5)


@material('ferro', 'metal', 1.0, 'Ferro forjado/batido com marcas de martelo, carepa escura, riscos e ferrugem em placas.',
          'Portões, grades, dobradiças, armaduras velhas, correntes, engrenagens de Subterra, Abismo, cravos e chapas.')
def ferro(c):
    base = c.fbm(4, 4) * 2 + c.fbm(20, 3) * 0.5 + martelado(c) + grao(c, 0.15)
    cav0 = c.cav(base, 10, 2)
    rz = n01(c.fbm(4, 6) * 0.8 + 0.9 * c.fbm(16, 4) + 0.35 * c.fbm(48, 3) + cav0 * 1.8)
    rust = smooth(0.68, 0.76, rz + c.perlin(c.u, c.v, 120) * 0.05 + smooth(0.8, 0.92, n01(c.perlin(c.u, c.v, 220))) * 0.12)
    mancha = smooth(0.42, 0.62, rz) * (1 - rust)
    lasc = (1 - np.abs(c.perlin(c.u, c.v, 60))) * 0.8 + c.fbm(40, 3) * 0.8
    pits = smooth(0.7, 0.85, n01(c.perlin(c.u, c.v, 90) + 0.5 * c.perlin(c.u, c.v, 180))) * smooth(0.45, 0.6, rz)
    risc = riscos(c) * (1 - rust)
    h = base + rust * (1.2 + lasc) - pits * 1.2 - risc * 0.25
    carepa = smooth(0.45, 0.7, n01(c.fbm(6, 4)))
    cav = c.cav(h, 4, 1.4)
    m_cor = ramp(n01(c.fbm(10, 3) + 0.5 * martelado(c, 30, 1)), [(0, (118, 118, 120)), (1, (162, 162, 164))])
    m_cor = mixc(m_cor, rgb(72, 72, 76), carepa * 0.75)
    m_cor = mixc(m_cor, rgb(196, 196, 198), risc * 0.6)
    m_cor = mixc(m_cor, rgb(104, 76, 60), mancha * 0.55)
    r_cor = ramp(n01(lasc + c.fbm(20, 3) + rz * 2), [(0, (48, 28, 20)), (0.3, (76, 42, 26)), (0.6, (104, 56, 32)), (0.85, (128, 74, 42)), (1, (92, 50, 32))])
    alb = mixc(m_cor, r_cor, rust)
    alb = alb * (1 - 0.35 * cav - 0.4 * pits)[..., None]
    metal = clamp01((1 - rust) * (1 - 0.6 * carepa) * (1 - 0.6 * mancha))
    rough = (1 - rust) * (0.38 + 0.2 * carepa + 0.25 * mancha + 0.08 * c.fbm(20, 3) - 0.1 * risc) + rust * (0.86 + 0.08 * c.fbm(30, 3))
    return dict(albedo=alb, h=h, rough=rough, metal=metal)


@material('bronze', 'metal', 1.0, 'Bronze fundido envelhecido: brilho dourado-avermelhado com pátina verde (azinhavre) nas reentrâncias.',
          'Sinos, estátuas, portas de templo, engrenagens e golens de Subterra, candelabros, escudos ornamentados.')
def bronze(c):
    poros = smooth(0.78, 0.9, n01(c.perlin(c.u, c.v, 200) + 0.5 * c.perlin(c.u, c.v, 400)))
    base = c.fbm(4, 4) * 2.5 + c.fbm(16, 3) * 0.8 + martelado(c, 10, 1.2) - poros * 0.5 + grao(c, 0.15)
    cav = c.cav(base, 8, 2.0)
    z = n01(c.fbm(4, 5) * 0.8 + 0.8 * c.fbm(14, 3) + 0.3 * c.fbm(40, 3) + cav * 3.0)
    patina = smooth(0.66, 0.76, z + c.perlin(c.u, c.v, 100) * 0.05 + smooth(0.82, 0.92, n01(c.perlin(c.u, c.v, 200))) * 0.1)
    escuro = smooth(0.3, 0.6, z) * (1 - patina)
    risc = riscos(c, 2) * (1 - patina)
    h = base + patina * (0.8 + c.fbm(40, 3) * 0.6)
    m_cor = ramp(n01(c.fbm(8, 3)), [(0, (176, 118, 66)), (0.5, (198, 140, 84)), (1, (218, 164, 104))])
    m_cor = mixc(m_cor, rgb(84, 58, 38), escuro * 0.75)
    m_cor = mixc(m_cor, rgb(232, 186, 130), risc * 0.6)
    p_cor = ramp(n01(c.fbm(20, 3) + z), [(0, (52, 80, 70)), (0.5, (72, 106, 92)), (1, (104, 134, 116))])
    alb = mixc(m_cor, p_cor, patina)
    alb = alb * (1 - 0.3 * c.cav(h, 4, 1.4) - 0.3 * poros)[..., None]
    metal = clamp01((1 - patina) * (1 - 0.5 * escuro))
    rough = (1 - patina) * (0.3 + 0.25 * escuro + 0.06 * c.fbm(20, 3) - 0.08 * risc) + patina * 0.88
    return dict(albedo=alb, h=h, rough=rough, metal=metal)


@material('ouro', 'metal', 0.5, 'Ouro batido: polido nas partes altas, levemente escurecido nas reentrâncias, com riscos finos.',
          'Tesouros de Subterra (Grimbolt), cálices, coroas, molduras, detalhes de Elísia, moedas.')
def ouro(c):
    base = martelado(c, 8, 2.6) + c.fbm(3, 3) * 1.2 + c.fbm(12, 3) * 0.25 + grao(c, 0.02)
    risc = riscos(c, 3, 0.008)
    h = base - risc * 0.15
    cav = c.cav(h, 16, 2.0)
    alb = ramp(n01(c.fbm(5, 3) + 0.15 * base), [(0, (232, 178, 92)), (0.5, (244, 198, 112)), (1, (255, 216, 136))])
    alb = mixc(alb, rgb(176, 122, 56), clamp01(cav * 1.2) * 0.45)
    alb = mixc(alb, rgb(255, 230, 170), risc * 0.3)
    rough = 0.14 + 0.16 * clamp01(cav * 1.2) + 0.04 * c.fbm(20, 3) + 0.08 * risc
    return dict(albedo=alb, h=h, rough=rough, metal=1.0)
