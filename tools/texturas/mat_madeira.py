# Madeiras, cascas e telhados: madeira_tabuas, madeira_viga, casca, casca_pinheiro, casca_betula,
# telhado_telha, telhado_ardosia, telhado_palha.
from nucleo import *
from mat_solo import grao, amostra


def aneis(c, y_px, u, vv, esp, k=1.0):
    """Campo de anéis de crescimento (corte tangencial: desenha os 'arcos' de catedral)."""
    R = (y_px + (70 * c.perlin(u, vv, 2, 1) + 22 * c.perlin(u, vv, 5, 2) + 6 * c.perlin(u, vv, 13, 3)) * F(k)) / F(esp)
    return R


def nos_madeira(c, n, rmin, rmax, alvo=None):
    """Campo de nós: (soma de deformação dos anéis, núcleo escuro)."""
    N = c.N
    r = c.rng
    X = c.U * 1024
    Y = c.V * 1024
    deform = c.zeros()
    nucleo = c.zeros()
    for i in range(n):
        x0, y0 = r.uniform(0, 1024), r.uniform(0, 1024)
        if alvo is not None:
            y0 = alvo(r)
        rr = r.uniform(rmin, rmax)
        dx = (X - x0 + 512) % 1024 - 512
        dy = (Y - y0 + 512) % 1024 - 512
        d2 = (dx / 1.6) ** 2 + dy ** 2
        deform += np.exp(-d2 / (2.6 * rr) ** 2) * 2.2
        nucleo = np.maximum(nucleo, np.exp(-d2 / (0.55 * rr) ** 2))
    return deform.astype(F), nucleo.astype(F)


@material('madeira_tabuas', 'madeira', 2.0, 'Assoalho/parede de tábuas com veios, nós, frestas, pregos e desgaste.',
          'Pisos e paredes de casas, tavernas, celeiros, pontes, docas, carroças, baús, portas. Tábuas no sentido do U.')
def madeira_tabuas(c):
    L = fileiras(c, 7, 1, jr=0.12, jc=0.45, ncols_var=1)
    pid = L['id']
    vv = (pid % 97).astype(F) * F(0.173) + c.V * F(0.5)
    y_px = L['lv'] * L['h']
    deform, nucleo = nos_madeira(c, 7, 7, 16)
    R = aneis(c, y_px + por_id(c, pid, 0, 300), c.U, vv, 11.0) + deform
    R = R + c.perlin(c.u, c.v, 3, 40) * 0.35
    f = R - np.floor(R)
    tardio = smooth(0.5, 0.8, f) * (1 - smooth(0.88, 1.0, f))
    faixa = c.perlin(c.u, vv, 2, 30) * 0.5 + c.perlin(c.u, vv, 5, 60) * 0.3
    fib = c.perlin(c.u, c.v, 4, 360) * 0.6 + c.perlin(c.u, c.v, 8, 720) * 0.4
    poros = smooth(0.72, 0.88, n01(c.perlin(c.u, c.v, 40, 520)))
    d = caixa(L, 3) + c.perlin(c.u, c.v, 60, 4) * 0.5
    dd = d - 1.8
    borda = np.sqrt(clamp01(dd / 4.5))
    concavo = -1.2 * (2 * L['lv'] - 1) ** 2
    hs = 6 * borda + concavo + tardio * 0.45 + fib * 0.3 - poros * 0.25 - nucleo * 0.8 + por_id(c, pid, -1, 1)
    hp = -7 + c.fbm(80, 2) * 0.5
    m = smooth(-0.6, 0.8, dd)
    h = hp + (np.maximum(hs, hp) - hp) * m
    # pregos nas pontas das tábuas
    xe = np.minimum(L['lu'] * L['w'], (1 - L['lu']) * L['w']) - 14
    ye = np.minimum(np.abs(y_px - 0.27 * L['h']), np.abs(y_px - 0.73 * L['h']))
    dn = np.sqrt(xe ** 2 + ye ** 2)
    prego = 1 - smooth(2.4, 3.4, dn)
    halo = np.exp(-(dn / 9) ** 2)
    h = h + prego * 0.6 - halo * 0.6
    base = ramp(por_id(c, pid), [(0, (114, 78, 48)), (0.35, (134, 94, 58)), (0.7, (148, 106, 66)), (1, (120, 84, 52))])
    cor = sat(base * (1 - 0.38 * tardio + 0.08 * fib + 0.1 * faixa - 0.3 * poros)[..., None], 0.85)
    cor = mixc(cor, rgb(64, 42, 28), smooth(0.35, 0.8, nucleo))
    patina = smooth(0.5, 0.9, n01(c.fbm(5, 4) + 0.4 * c.fbm(20, 3))) * 0.22 + (1 - borda) * 0.25
    cor = mixc(cor, rgb(128, 118, 104) * (0.85 + 0.15 * n01(fib))[..., None], clamp01(patina))
    cor = mixc(cor, cor * rgb(140, 120, 110), halo * 0.6)
    cor = mixc(cor, rgb(52, 50, 50), prego)
    alb = mixc(rgb(30, 22, 16), cor, m)
    cav = c.cav(h, 4, 1.4)
    alb = alb * (1 - 0.35 * cav)[..., None]
    rough = 0.66 + 0.1 * tardio * 0 + 0.08 * patina - 0.05 * fib + 0.1 * (1 - m)
    rough = np.where(prego > 0.5, 0.45, rough)
    metal = prego * 0.8
    return dict(albedo=alb, h=h, rough=rough, metal=metal)


def rachas_veio(c, n, comp, larg, prof, rng):
    """Rachaduras de secagem desenhadas uma a uma: quase retas no sentido do U, afinando nas pontas.
    Devolve (máscara 0..1, profundidade em px-1024)."""
    X = c.U * 1024
    Y = c.V * 1024
    m = c.zeros()
    d = c.zeros()
    for _ in range(n):
        x0, y0 = rng.uniform(0, 1024), rng.uniform(0, 1024)
        L = rng.uniform(*comp)
        w = rng.uniform(*larg)
        dx = (X - x0) % 1024
        t = dx / L
        dentro = (t < 1).astype(F)
        ond = 5 * np.sin(t * rng.uniform(2, 5) + rng.uniform(0, 6)) + 2 * np.sin(t * rng.uniform(9, 15))
        dy = (Y - y0 - ond - rng.uniform(-14, 14) * t + 512) % 1024 - 512
        ww = w * np.clip(np.sin(np.pi * np.clip(t, 0, 1)), 0, 1) ** 0.6
        q = clamp01(1 - np.abs(dy) / np.maximum(ww, 0.3)) * dentro
        m = np.maximum(m, q)
        d = np.maximum(d, q * F(prof) * (0.6 + 0.4 * np.sin(np.pi * np.clip(t, 0, 1))))
    return m, d


@material('madeira_viga', 'madeira', 2.0, 'Viga lavrada a enxó: veio longo quase reto, conchas rasas das batidas da enxó, rachaduras de secagem, nós e pátina cinza.',
          'Enxaimel (com reboco), vigas, postes, escoras da mina, palanques, cercas grossas, pontes, mesas rústicas. Veio no sentido do U.')
def madeira_viga(c):
    deform, nucleo = nos_madeira(c, 3, 10, 20)
    R = (c.V * 1024 + 14 * c.perlin(c.u, c.v, 1, 2) + 5 * c.perlin(c.u, c.v, 3, 3) + 2.5 * c.perlin(c.u, c.v, 7, 5)) / F(5.5) + deform * 1.2
    f = R - np.floor(R)
    tardio = smooth(0.6, 0.85, f) * (1 - smooth(0.9, 1.0, f))
    fib = c.perlin(c.u, c.v, 3, 300) * 0.6 + c.perlin(c.u, c.v, 6, 600) * 0.4 + c.perlin(c.u, c.v, 2, 90) * 0.5
    # enxó: cada batida deixa uma concha rasa (mais funda no começo do golpe) com aresta viva entre as conchas
    uw, vw = c.warp(6, 0.01)
    vo = c.voronoi(16, u=uw, v=vw, relax=1)
    fundo = clamp01(1 - (vo['f1'] / 0.62) ** 2) * (1 + 0.45 * np.clip(vo['cx'] / 0.5, -1, 1))
    enxo = c.blur(-fundo * por_id(c, vo['id'], 1.2, 2.6, 256), 1.0)
    r = c.rng
    racha, prof1 = rachas_veio(c, 7, (250, 700), (1.8, 3.4), 9, r)
    racha2, prof2 = rachas_veio(c, 14, (80, 260), (0.8, 1.6), 4, r)
    h = enxo + tardio * 0.5 + fib * 0.5 + c.fbm(4, 3) * 2.5 - prof1 - prof2 - nucleo * 1.2 + deform * 0.3
    cav = c.cav(h, 4, 1.5)
    base = ramp(n01(c.fbm(3, 4) * 0.6 + c.perlin(c.u, c.v, 1, 12) * 0.4), [(0, (106, 75, 50)), (0.5, (120, 86, 58)), (1, (134, 98, 66))])
    cor = base * (1 - 0.28 * tardio + 0.1 * fib)[..., None]
    patina = smooth(0.48, 0.82, n01(c.fbm(4, 4) + 0.3 * c.fbm(16, 3) + 0.4 * c.perlin(c.u, c.v, 2, 24)))
    cor = mixc(cor, rgb(124, 116, 104) * (0.82 + 0.25 * n01(fib))[..., None], patina * 0.38)
    cor = mixc(cor, rgb(60, 42, 28), smooth(0.35, 0.8, nucleo))
    cor = cor * (1 + 0.06 * clamp01(c.cvx(h, 2, 3)))[..., None]
    alb = cor * (1 - 0.22 * cav - 0.75 * racha - 0.5 * racha2)[..., None]
    rough = 0.74 + 0.1 * patina + 0.14 * racha + 0.04 * c.fbm(20, 3)
    return dict(albedo=alb, h=h, rough=rough)


@material('casca', 'madeira', 1.0, 'Casca de árvore (carvalho/castanheira): sulcos verticais profundos, placas fibrosas, líquen e musgo.',
          'Troncos de árvores caducas de Valdoria, Árvore Morta (escurecida), toras, lenha. Sulcos no sentido do V.')
def casca(c):
    u, v = c.warp(4, 0.015)
    uw = u + c.perlin(u, v, 3, 3) * F(0.02) + c.perlin(u, v, 9, 6) * F(0.006)
    vo = c.voronoi(16, ny=4, u=uw, v=v)
    e = vo['edge'] * F(1024 / 16) + c.fbm(20, 3, u=uw, v=v) * 3 + c.perlin(c.u, c.v, 80, 20) * 1.2
    larg = 3 + 4 * n01(c.fbm(5, 3))
    crista = smooth(larg, larg + 14, e)
    topo = np.sqrt(crista)
    fibras = c.perlin(c.u, c.v, 140, 8) * 0.9 + c.perlin(c.u, c.v, 280, 16) * 0.5 + c.perlin(c.u, c.v, 60, 5) * 0.7
    lasca = c.fbm(24, 3, u=uw, v=v) * 2.2
    h = topo * (24 + 5 * c.fbm(8, 3)) + (fibras + lasca) * (0.25 + 0.75 * crista) + c.fbm(4, 3) * 5
    cav = c.cav(h, 5, 1.5)
    cvx = c.cvx(h, 3, 2.0)
    t = n01(c.fbm(6, 4) + 0.5 * n01(fibras) + 0.3 * por_id(c, vo['id'], 0, 1, 64))
    cor = ramp(t, [(0, (76, 66, 58)), (0.4, (98, 88, 78)), (0.75, (118, 108, 96)), (1, (138, 130, 118))])
    cor = mixc(rgb(36, 28, 22), cor, smooth(0.05, 0.7, crista))
    liq = smooth(0.7, 0.8, n01(c.fbm(9, 4) + 0.4 * c.fbm(40, 3))) * smooth(0.55, 0.7, n01(c.fbm(60, 3))) * crista
    cor = mixc(cor, ramp(n01(c.fbm(30, 3)), [(0, (126, 132, 106)), (1, (156, 158, 130))]), liq * 0.55)
    mus = smooth(0.62, 0.78, n01(c.fbm(4, 4))) * (1 - crista) * 0.6
    cor = mixc(cor, rgb(54, 68, 30), mus)
    alb = cor * (1 + 0.2 * cvx)[..., None] * (1 - 0.35 * cav)[..., None]
    rough = 0.9 + 0.05 * c.fbm(20, 3)
    return dict(albedo=alb, h=h + liq * 0.4 + mus * 1.2, rough=rough)


@material('casca_pinheiro', 'madeira', 1.0, 'Casca de pinheiro: placas grossas em camadas, laranja-avermelhadas por dentro, fendas escuras.',
          'Pinheiros e abetos (Pedra-Fria, encostas), toras de pinho, paliçadas.')
def casca_pinheiro(c):
    u, v = c.warp(5, 0.02)
    u = u + c.perlin(u, v, 4, 3) * F(0.02)
    vo = c.voronoi(7, ny=3, u=u, v=v, relax=1)
    e = vo['edge'] * F(1024 / 7) + c.fbm(16, 3) * 4 + c.perlin(c.u, c.v, 70) * 1.5
    placa = np.sqrt(clamp01((e - 6) / 14))
    nivel = c.fbm(10, 4, u=u, v=v) * 3.2 + por_id(c, vo['id'], 0, 2, 21)
    terr = np.floor(nivel) + smooth(0.75, 1.0, nivel - np.floor(nivel))
    fresco = smooth(0.0, 0.25, nivel - np.floor(nivel)) * (1 - smooth(0.25, 0.6, nivel - np.floor(nivel)))
    fib = c.perlin(c.u, c.v, 90, 10) * 0.5 + c.perlin(c.u, c.v, 200, 20) * 0.3
    h = placa * (16 + terr * 3.5 + fib) + c.fbm(4, 3) * 4
    cav = c.cav(h, 6, 1.5)
    cvx = c.cvx(h, 2, 2.0)
    externo = ramp(n01(c.fbm(8, 4) + 0.3 * fib), [(0, (84, 72, 64)), (0.5, (104, 90, 80)), (1, (124, 110, 98))])
    interno = ramp(n01(c.fbm(20, 3)), [(0, (124, 72, 48)), (1, (156, 96, 62))])
    cor = mixc(externo, interno, clamp01(fresco * smooth(0.4, 0.6, n01(c.fbm(6, 3)))) * 0.85)
    cor = mixc(rgb(34, 24, 20), cor, smooth(0.05, 0.45, placa))
    alb = cor * (1 + 0.16 * cvx)[..., None] * (1 - 0.4 * cav)[..., None]
    rough = 0.88 + 0.05 * c.fbm(20, 3)
    return dict(albedo=alb, h=h, rough=rough)


@material('casca_betula', 'madeira', 1.0, 'Casca de bétula: branca-creme, lenticelas escuras horizontais, cicatrizes pretas e lascas descascando.',
          'Bétulas claras (bosques de Valdoria, Feéria pálida), toras decorativas. Lenticelas no sentido do U.')
def casca_betula(c):
    u, v = c.warp(4, 0.01)
    lent = smooth(0.74, 0.86, n01(c.perlin(u, v, 22, 300) * 0.8 + c.perlin(u, v, 44, 600) * 0.3)) * smooth(0.25, 0.55, n01(c.fbm(4, 3)))
    cic = smooth(0.8, 0.86, n01(c.fbm(5, 5, u=u, v=v) + 0.35 * c.perlin(u, v, 10, 30)))
    descasca = smooth(0.7, 0.76, n01(c.perlin(u, v, 4, 36) + 0.5 * c.perlin(u, v, 8, 70) + 0.3 * c.fbm(6, 3)))
    sombra = smooth(0.62, 0.7, n01(c.perlin(u, v + F(0.004), 4, 36) + 0.5 * c.perlin(u, v + F(0.004), 8, 70) + 0.3 * c.fbm(6, 3))) * (1 - descasca)
    rug = c.fbm(30, 3) * 0.6 + c.perlin(c.u, c.v, 200, 400) * 0.3
    h = rug - lent * 0.8 - cic * (3 + c.fbm(20, 3) * 2) + descasca * 1.6 + c.fbm(3, 4) * 3
    cor = ramp(n01(c.fbm(6, 4) + 0.3 * c.perlin(c.u, c.v, 3, 40)), [(0, (196, 192, 184)), (0.5, (220, 216, 206)), (1, (234, 230, 220))])
    cor = mixc(cor, rgb(214, 196, 170), smooth(0.6, 0.9, n01(c.fbm(4, 3))) * 0.4)
    cor = mixc(cor, rgb(66, 58, 54), lent * 0.85)
    cor = mixc(cor, ramp(n01(c.fbm(40, 3)), [(0, (34, 30, 28)), (1, (70, 64, 60))]), cic)
    cor = mixc(cor, rgb(212, 184, 150), descasca * 0.45)
    cor = mixc(cor, cor * 0.55, sombra * 0.7)
    cav = c.cav(h, 4, 1.4)
    alb = cor * (1 - 0.25 * cav)[..., None]
    rough = 0.62 + 0.25 * cic + 0.05 * c.fbm(20, 3)
    return dict(albedo=alb, h=h, rough=rough)


TERRACOTA = [(0, (128, 62, 44)), (0.2, (150, 76, 50)), (0.4, (166, 90, 58)), (0.6, (176, 106, 70)), (0.8, (142, 82, 58)), (1, (112, 66, 52))]


@material('telhado_telha', 'telhado', 1.5, 'Telhado de telhas planas de barro com ponta arredondada (rabo-de-castor), sobrepostas, com musgo e sujeira.',
          'Telhados de casas e igrejas de Vale-Claro. A ponta arredondada aponta para +V (beiral para baixo na textura).')
def telhado_telha(c):
    L = fileiras(c, 8, 6, jr=0.02, jc=0.04, desloc='meio')
    tid = L['id']
    x = 2 * L['lu'] - 1
    R = 0.34
    curva = 1 - R * (1 - np.sqrt(clamp01(1 - x * x)))
    dentro = L['lv'] < curva
    dbord = (curva - L['lv']) * L['h']
    lado = np.minimum(L['lu'], 1 - L['lu']) * L['w']
    m_lado = smooth(0.8, 2.2, lado)
    m_fundo = smooth(0.0, 1.6, dbord)
    m = m_lado * m_fundo
    rampa = 1.5 + 11 * L['lv']
    face = 1.6 * (1 - x * x) + c.fbm(12, 3) * 0.6 + grao(c, 0.35) + por_id(c, tid, -1, 1)
    chip = smooth(0.7, 0.85, n01(c.fbm(30, 3))) * (1 - smooth(0, 6, np.minimum(dbord, lado)))
    ht = rampa + face - chip * 2
    hb = 0.5 + c.fbm(40, 3) * 0.4 + 1.2 * np.cos(np.pi * x)
    h = hb + (ht - hb) * m
    cav = c.cav(h, 5, 1.6)
    cor = ramp(por_id(c, tid), TERRACOTA)
    cor = cor * (0.85 + 0.22 * n01(c.fbm(10, 3) + 0.5 * c.perlin(c.u, c.v, 180)))[..., None]
    cor = mixc(cor, cor * 0.55, clamp01(1 - m) * 0.9)
    gr = smooth(0.55, 0.9, L['lv']) * smooth(0.5, 0.8, n01(c.fbm(6, 3)))
    cor = mixc(cor, cor * rgb(160, 150, 140), gr * 0.5)
    liq = smooth(0.76, 0.84, n01(c.fbm(10, 4))) * smooth(0.55, 0.7, n01(c.fbm(70, 3))) * m
    cor = mixc(cor, rgb(170, 166, 132), liq * 0.7)
    cor = sat(cor, 0.85)
    mus = smooth(0.55, 0.7, n01(c.fbm(5, 4))) * clamp01(1 - m * 1.5) * 0.9
    cor = mixc(cor, rgb(64, 80, 32), mus)
    alb = cor * (1 - 0.45 * cav)[..., None]
    rough = 0.82 + 0.06 * c.fbm(20, 3) + 0.08 * (1 - m)
    return dict(albedo=alb, h=h + mus * 1.5 + liq * 0.3, rough=rough)


@material('telhado_ardosia', 'telhado', 1.0, 'Telhado de ardósia: placas escuras retangulares, bordas lascadas, camadas de clivagem e líquen.',
          'Fortaleza, torres, Pedra-Fria, casas nobres, catedral. Fileiras sobrepostas no sentido do V (beiral para baixo).')
def telhado_ardosia(c):
    L = fileiras(c, 10, 5, jr=0.03, jc=0.12, desloc='meio')
    sid = L['id']
    lasca = smooth(0.6, 0.8, n01(c.fbm(16, 4))) * (3 + 4 * c.fbm(40, 3))
    dfundo = (1 - L['lv']) * L['h'] - lasca - c.fbm(30, 3) * 1.2
    lado = np.minimum(L['lu'], 1 - L['lu']) * L['w'] - c.perlin(c.u, c.v, 40) * 0.8
    m = smooth(0.3, 1.5, dfundo) * smooth(0.5, 1.8, lado)
    cliv = c.perlin(c.u, c.v, 6, 3) * 2 + c.perlin(c.u, c.v, 3, 12) * 0.8
    terr = (np.floor(cliv) + smooth(0.8, 1.0, cliv - np.floor(cliv))) * 0.35 + c.fbm(20, 3) * 0.3 + grao(c, 0.25)
    hs = 1 + 5 * L['lv'] + terr + por_id(c, sid, -0.8, 0.8)
    hb = 0.3 + c.fbm(60, 3) * 0.3
    h = hb + (hs - hb) * m
    cav = c.cav(h, 4, 1.6)
    cor = ramp(por_id(c, sid), [(0, (54, 58, 66)), (0.3, (66, 70, 78)), (0.55, (76, 78, 84)), (0.75, (62, 66, 64)), (0.9, (84, 74, 66)), (1, (50, 52, 56))])
    cor = cor * (0.85 + 0.2 * n01(c.fbm(8, 3) + 0.4 * cliv))[..., None] * (1 + 0.05 * c.perlin(c.u, c.v, 300))[..., None]
    liq = smooth(0.82, 0.9, n01(c.fbm(9, 4))) * smooth(0.6, 0.74, n01(c.fbm(80, 3))) * m
    cor = mixc(cor, ramp(n01(c.fbm(50, 3)), [(0, (150, 152, 120)), (1, (190, 170, 110))]), liq * 0.8)
    cor = mixc(cor, cor * 0.5, clamp01(1 - m))
    alb = cor * (1 - 0.35 * cav)[..., None]
    rough = 0.55 + 0.12 * n01(c.fbm(10, 3)) + 0.25 * liq + 0.2 * (1 - m)
    return dict(albedo=alb, h=h + liq * 0.3, rough=rough)


@material('telhado_palha', 'telhado', 2.0, 'Telhado de palha/sapê em camadas: feixes de colmo, pontas irregulares, tons dourados e acinzentados.',
          'Casas de camponeses, celeiros, estábulos, cabanas. Palha descendo no sentido +V (beiral para baixo).')
def telhado_palha(c):
    N = c.N
    S = float(c.s)
    r = c.rng
    ncur = 6
    banda = N / ncur
    lay = Layer(N, r0=0.92, wrap=True)
    lay.rgb[:] = rgb(40, 32, 24)
    lay.h[:] = 0
    macro = n01(c.fbm(4, 4) * 0.7 + c.fbm(12, 3) * 0.3)
    alga = smooth(0.6, 0.78, n01(c.fbm(5, 4)))

    def fio(k, so_ponta=False, sem=None):
        rr = np.random.default_rng(sem)
        x = rr.uniform(0, N)
        y0 = k * banda + rr.uniform(0.0, 0.25) * banda
        Lr = rr.uniform(1.0, 1.45) * banda / S
        ang = np.pi / 2 + rr.normal(0, 0.06)
        a, sr, tr, xo, yo = haste(c, Lr, rr.uniform(2.6, 3.8), ang, rr.uniform(-0.04, 0.04), afina=0.05)
        if so_ponta:
            corte = ((k + 1) * banda - y0) / (Lr * S)
            a = a * (sr > corte)
        mac = amostra(macro, x, y0)
        col = ramp(np.float32(0.55 * rr.random() + 0.45 * mac), [(0, (104, 90, 70)), (0.35, (132, 114, 86)), (0.7, (160, 138, 96)), (1, (182, 158, 108))])
        if amostra(alga, x, y0 + banda) > 0.5 and rr.random() < 0.6:
            col = col * rgb(200, 215, 170)
        cil = np.sqrt(clamp01(1 - tr * tr))
        sh = (0.45 + 0.55 * smooth(0.0, 0.9, sr)) * (0.7 + 0.35 * cil) * (1 - 0.25 * smooth(0.96, 1.0, sr))
        hh = sr * 16 + cil * 1.4 + rr.uniform(0, 2.5)
        lay.put(int(x) + xo, int(y0) + yo, a, sh[..., None] * col, hh, 0.88 + 0.08 * rr.random())

    sementes = {}
    for k in range(ncur - 1, -1, -1):
        sementes[k] = [int(r.integers(1 << 30)) for _ in range(1100)]
        for sem in sementes[k]:
            fio(k, sem=sem)
    for sem in sementes[ncur - 1]:
        fio(ncur - 1, so_ponta=True, sem=sem)
    cav = c.cav(lay.h, 4, 1.4)
    alb = lay.rgb * (1 - 0.4 * cav)[..., None]
    return dict(albedo=alb, h=lay.h, rough=lay.r, aok=1.3)
