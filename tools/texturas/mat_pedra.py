# Rochas e alvenaria: rocha, rocha_musgo, pedra_caverna, pedra_muro, tijolo, paralelepipedo, lajota, reboco, marmore.
# Alturas em px-1024 (1 px = tamanho/1024 metros): assim o relevo do mapa normal tem escala física coerente.
from nucleo import *


def facetas(c, n, u, v, relax=0):
    """Planos inclinados por célula de Voronoi (lascas/faces de rocha)."""
    vo = c.voronoi(n, u=u, v=v, relax=relax)
    gx = por_id(c, vo['id'], -1, 1, n * n)
    gy = por_id(c, vo['id'], -1, 1, n * n)
    return (gx * vo['cx'] + gy * vo['cy']).astype(F), vo


def grao(c, a=1.0):
    """Granulação fina (px)."""
    return (c.perlin(c.u, c.v, 220) * 0.55 + c.perlin(c.u, c.v, 440) * 0.28) * F(a)


def base_rocha(c):
    u, v = c.warp(3, 0.06, oct=4)
    u2, v2 = c.warp(10, 0.01, u=u, v=v, oct=3)
    p1, vo1 = facetas(c, 4, u2, v2)
    p2, vo2 = facetas(c, 9, u2 + F(0.37), v2 + F(0.11))
    p3, _ = facetas(c, 21, u2 + F(0.71), v2 + F(0.53))
    fac = c.blur(p1 * 34 + p2 * 14 + p3 * 5, 1.0)
    big = c.fbm(3, 5, u=u, v=v) * 55 + c.fbm(2, 5, u=u, v=v, ridged=True) * 25
    sel = smooth(0.12, 0.35, c.fbm(5, 3))
    larg = 0.006 + 0.008 * n01(c.perlin(c.u, c.v, 12))
    crack = (1 - smooth(0.0, larg, vo1['edge'])) * sel
    crack2 = (1 - smooth(0.0, 0.014, vo2['edge'])) * smooth(0.22, 0.45, c.fbm(8, 3))
    meso = c.fbm(14, 4, u=u2, v=v2) * 7
    h = big + fac + meso + c.fbm(60, 3) * 1.8 + grao(c) - crack * 9 - crack2 * 4
    return h.astype(F), crack, crack2, vo1


def liquen(c, cav, k=1.0):
    zona = smooth(0.62, 0.74, n01(c.fbm(9, 5)))
    pontos = smooth(0.48, 0.62, n01(c.fbm(80, 3) + 0.5 * c.fbm(24, 3)))
    m = zona * pontos * clamp01(1 - cav * 2) * F(k)
    cor = ramp(n01(c.fbm(25, 3)), [(0, (128, 134, 104)), (0.55, (160, 162, 130)), (0.8, (176, 160, 108)), (1, (184, 132, 72))])
    return m, cor


def cor_rocha(c, h, vo1, paleta):
    cav = c.cav(h, 6, 1.5)
    cav2 = c.cav(h, 24, 2.0)
    cvx = c.cvx(h, 3, 2.0)
    t = n01(0.45 * n01(c.blur(h, 30)) + 0.22 * por_id(c, vo1['id'], 0, 1, 16) + 0.33 * n01(c.fbm(10, 4)))
    alb = ramp(t, paleta)
    alb = alb * (1 + 0.07 * c.perlin(c.u, c.v, 300) + 0.04 * c.perlin(c.u, c.v, 120))[..., None]
    oxido = smooth(0.55, 0.85, n01(c.fbm(4, 4) + 0.3 * c.fbm(16, 3)))
    alb = mixc(alb, alb * rgb(290, 245, 205), 0.45 * oxido)
    alb = alb * (1 + 0.16 * cvx)[..., None]
    alb = mixc(alb, alb * rgb(190, 175, 160), clamp01(cav2 * 1.5))
    alb = alb * (1 - 0.5 * cav)[..., None]
    return alb, cav, cav2, cvx


ROCHA = [(0, (80, 76, 71)), (0.35, (104, 99, 92)), (0.65, (130, 124, 115)), (1, (156, 150, 140))]


@material('rocha', 'rocha', 3.0, 'Rocha de penhasco/rochedo cinza-amarronzada, com faces lascadas, fraturas e líquen.',
          'Penhascos, rochedos, montanhas, Pico do Alvorecer, círculo de pedras. Ótima com projeção triplanar.')
def rocha(c):
    h, crack, crack2, vo1 = base_rocha(c)
    alb, cav, cav2, cvx = cor_rocha(c, h, vo1, ROCHA)
    lm, lc = liquen(c, cav)
    alb = mixc(alb, lc, lm * 0.8)
    alb = alb * (1 - 0.55 * crack - 0.25 * crack2)[..., None]
    rough = 0.84 + 0.06 * c.fbm(16, 3) + 0.08 * crack - 0.08 * cvx + 0.04 * lm
    return dict(albedo=alb, h=h + lm * 0.6, rough=rough)


@material('rocha_musgo', 'rocha', 3.0, 'Rocha com almofadas de musgo nas reentrâncias e partes mais abrigadas; a pedra fica escura e úmida em volta do musgo.',
          'Florestas, Feéria, beira de rio, Pântano, ruínas antigas. Misture com "rocha" para variar.')
def rocha_musgo(c):
    h, crack, crack2, vo1 = base_rocha(c)
    alb, cav, cav2, cvx = cor_rocha(c, h, vo1, [(0, (72, 70, 64)), (0.4, (96, 93, 86)), (0.7, (120, 117, 108)), (1, (144, 140, 130))])
    alb = alb * (1 - 0.55 * crack - 0.25 * crack2)[..., None]
    fib = c.perlin(c.u, c.v, 128) * 0.4 + c.perlin(c.u, c.v, 256) * 0.5 + c.perlin(c.u, c.v, 512) * 0.35
    almof = c.fbm(22, 3)
    zona = n01(c.fbm(4, 5) * 0.9 + c.cav(h, 40, 2.5) * 1.1 + crack * 0.3 + 0.08 * almof)
    musgo = smooth(0.5, 0.57, zona + fib * 0.05)
    umido = smooth(0.4, 0.5, zona) * (1 - musgo)
    mh = musgo * (5 + 4 * almof + 1.3 * fib)
    mcor = ramp(n01(almof * 0.5 + fib * 0.35 + c.fbm(6, 3) * 0.5), [(0, (36, 44, 20)), (0.4, (52, 62, 26)), (0.75, (70, 80, 34)), (1, (92, 98, 46))])
    mcor = sat(mcor * (0.8 + 0.4 * n01(fib))[..., None], 0.85)
    seco = smooth(0.6, 0.85, n01(c.fbm(7, 3)))
    mcor = mixc(mcor, ramp(n01(fib), [(0, (78, 72, 40)), (1, (116, 106, 60))]), seco * 0.35)
    alb = alb * (1 - 0.28 * umido)[..., None]
    alb = mixc(alb, mcor, musgo)
    rough = np.where(musgo > 0.5, 0.96, 0.85 + 0.06 * c.fbm(16, 3)) + 0.04 * crack - 0.06 * cvx * (1 - musgo) - 0.25 * umido
    return dict(albedo=alb, h=h + mh, rough=rough)


@material('pedra_caverna', 'rocha', 3.0, 'Rocha escura de caverna/mina, em camadas, úmida, com veios finos de quartzo.',
          'Subterra, Mina de Valdoria, grutas, masmorras naturais. Partes úmidas brilham (rugosidade baixa).')
def pedra_caverna(c):
    u, v = c.warp(3, 0.05, oct=4)
    camadas = c.perlin(u, v, 2, 18) * 12 + c.perlin(u, v, 4, 40) * 5 + c.perlin(u, v, 3, 90) * 2
    big = c.fbm(3, 5, u=u, v=v) * 50 + c.fbm(2, 4, u=u, v=v, ridged=True) * 20
    t = big / 14
    terr = (np.floor(t) + smooth(0.72, 1.0, t - np.floor(t))) * 14
    p1, vo1 = facetas(c, 5, u, v)
    h = 0.55 * terr + 0.45 * big + camadas + c.blur(p1 * 18, 1) + c.fbm(16, 4) * 5 + c.fbm(60, 3) * 1.5 + grao(c)
    crack = (1 - smooth(0.0, 0.012, vo1['edge'])) * smooth(0.0, 0.2, c.fbm(5, 3))
    h = h - crack * 8
    vr = c.fbm(3, 6, u=u, v=v)
    veio = (1 - smooth(0.0, 0.012, np.abs(vr))) * smooth(0.45, 0.6, n01(c.fbm(4, 3)))
    vr2 = c.fbm(7, 5, u=u + F(0.3), v=v)
    veio2 = (1 - smooth(0.0, 0.006, np.abs(vr2))) * smooth(0.5, 0.65, n01(c.fbm(5, 3)))
    cav = c.cav(h, 6, 1.5)
    cav2 = c.cav(h, 30, 2.0)
    cvx = c.cvx(h, 3, 2.0)
    tom = n01(0.5 * n01(c.blur(h, 20)) + 0.5 * n01(c.fbm(6, 5)) + 0.25 * n01(camadas))
    alb = ramp(tom, [(0, (44, 42, 43)), (0.4, (66, 62, 60)), (0.75, (88, 82, 76)), (1, (108, 100, 92))])
    alb = alb * (1 + 0.06 * c.perlin(c.u, c.v, 300))[..., None]
    ferrugem = smooth(0.6, 0.85, n01(c.fbm(5, 4)))
    alb = mixc(alb, alb * rgb(300, 230, 180), 0.45 * ferrugem)
    alb = alb * (1 + 0.18 * cvx)[..., None] * (1 - 0.5 * cav - 0.25 * cav2 - 0.4 * crack)[..., None]
    alb = mixc(alb, rgb(196, 192, 184), veio * 0.85)
    alb = mixc(alb, rgb(170, 166, 160), veio2 * 0.6)
    umido = smooth(0.45, 0.75, n01(c.fbm(4, 4)) * 0.7 + cav2 * 0.6)
    alb = alb * (1 - 0.3 * umido)[..., None]
    rough = np.clip(0.84 - 0.6 * umido + 0.05 * c.fbm(24, 3), 0.15, 1) - 0.3 * veio
    return dict(albedo=alb, h=h + veio * 0.8, rough=rough)


@material('pedra_muro', 'construcao', 2.0, 'Muro medieval de blocos de pedra rústicos em fileiras, juntas fundas de argamassa e musgo.',
          'Muralhas, Fortaleza de Cinzas, casas de pedra, pontes, poços, torres, ruínas. 1 repetição = 2 m.')
def pedra_muro(c):
    L = fileiras(c, 7, 4, jr=0.35, jc=0.5, ncols_var=1)
    sid = L['id']
    rc = por_id(c, sid, 10, 32)
    qx, qy = L['du'], L['dv']
    dc = rc - np.sqrt((rc - qx) ** 2 + (rc - qy) ** 2)
    d = np.where((qx < rc) & (qy < rc), dc, np.minimum(qx, qy))
    d = d + c.fbm(10, 3) * 9 + c.fbm(40, 3) * 3 + c.perlin(c.u, c.v, 150) * 1.2
    d = d - smooth(0.62, 0.8, n01(c.fbm(16, 4))) * 9
    dd = d - 6.0
    bojo = np.sqrt(clamp01(dd / 50)) * 16
    face = c.fbm(8, 5) * 6 + c.fbm(30, 3) * 2.2 + grao(c, 0.9)
    tilt = (por_id(c, sid, -1, 1) * (L['lu'] - 0.5) * L['w'] + por_id(c, sid, -1, 1) * (L['lv'] - 0.5) * L['h']) * 0.05
    hs = 9 + bojo + face + tilt + por_id(c, sid, -3, 3)
    hm = -5 + c.fbm(60, 3) * 1.5 + c.perlin(c.u, c.v, 300) * 0.5 + c.fbm(12, 3) * 2
    m = smooth(-1, 2, dd)
    h = hm + (np.maximum(hs, hm + 2) - hm) * m
    cav = c.cav(h, 6, 1.4)
    cvx = c.cvx(h, 3, 2.0)
    t = por_id(c, sid)
    cor_p = ramp(t, [(0, (96, 94, 90)), (0.3, (120, 116, 109)), (0.6, (138, 130, 116)), (0.85, (150, 139, 120)), (1, (108, 103, 97))])
    tom = n01(face + 0.5 * c.fbm(5, 3) * 6)
    cor_p = cor_p * (0.8 + 0.32 * tom)[..., None] * (1 + 0.06 * c.perlin(c.u, c.v, 300))[..., None]
    cor_p = mixc(cor_p, cor_p * rgb(150, 140, 125), clamp01(L['lv'] * 1.3 - 0.5) * 0.35)
    cor_m = ramp(n01(c.fbm(60, 3) + 0.5 * c.fbm(8, 3)), [(0, (96, 90, 80)), (1, (146, 138, 122))])
    alb = mixc(cor_m, cor_p, m)
    musgo = (1 - m) * smooth(0.52, 0.7, n01(c.fbm(5, 4) + 0.35 * c.fbm(30, 3)))
    alb = mixc(alb, ramp(n01(c.fbm(120, 3)), [(0, (44, 56, 24)), (1, (88, 102, 40))]), musgo * 0.9)
    lm, lc = liquen(c, cav, 0.6)
    alb = mixc(alb, lc, lm * m * 0.75)
    alb = alb * (1 + 0.14 * cvx)[..., None] * (1 - 0.45 * cav)[..., None]
    rough = np.where(m > 0.5, 0.84 + 0.06 * c.fbm(24, 3) - 0.06 * cvx, 0.95)
    return dict(albedo=alb, h=h + musgo * 1.5, rough=rough)


@material('tijolo', 'construcao', 1.0, 'Tijolos de barro cozido feitos à mão, amarração corrida, quinas gastas e lascadas, eflorescência leve.',
          'Casas, chaminés, fornos, fortes, bordas de poço. 1 repetição ≈ 1 m (4 tijolos por fileira).')
def tijolo(c):
    L = fileiras(c, 12, 4, jr=0.04, jc=0.05, desloc='meio')
    sid = L['id']
    d = caixa(L, 5)
    lasca = smooth(0.62, 0.78, n01(c.fbm(14, 4))) * (5 + 5 * c.fbm(50, 3))
    d = d + c.fbm(40, 3) * 2.0 + c.perlin(c.u, c.v, 200) * 0.6 - lasca
    dd = d - 5.0
    perfil = np.sqrt(clamp01(dd / 7))
    poros = smooth(0.66, 0.8, n01(c.perlin(c.u, c.v, 240) + 0.5 * c.perlin(c.u, c.v, 480)))
    curva = (1 - (2 * L['lu'] - 1) ** 2) * por_id(c, sid, -1.5, 1.5)
    face = c.fbm(10, 4) * 1.2 + grao(c, 0.5) - poros * 1.4 + curva
    hs = 7 * perfil + face + por_id(c, sid, -1, 1)
    hm = -4 + c.fbm(80, 3) * 0.8 + c.perlin(c.u, c.v, 400) * 0.35
    m = smooth(-0.8, 1.2, dd)
    h = hm + (np.maximum(hs, hm + 1) - hm) * m
    cav = c.cav(h, 4, 1.4)
    cvx = c.cvx(h, 2, 2.0)
    t = por_id(c, sid)
    cor = ramp(t, [(0, (128, 62, 46)), (0.22, (148, 74, 52)), (0.45, (160, 88, 62)), (0.65, (142, 80, 60)), (0.82, (118, 64, 52)), (0.93, (96, 56, 50)), (1, (150, 104, 78))])
    lado = por_id(c, sid, -1, 1)
    queima = n01(c.fbm(12, 4) + 0.7 * (L['lu'] - 0.5) * lado)
    cor = cor * (0.8 + 0.3 * queima)[..., None]
    cor = cor * (1 + 0.07 * c.perlin(c.u, c.v, 260) + 0.05 * c.perlin(c.u, c.v, 90))[..., None]
    cor = mixc(cor, cor * 0.6, poros * 0.5)
    arg = ramp(n01(c.fbm(80, 3) + 0.4 * c.fbm(10, 3)), [(0, (118, 112, 100)), (1, (162, 156, 142))])
    alb = mixc(arg, cor, m)
    efl = smooth(0.7, 0.86, n01(c.fbm(6, 5) + 0.4 * c.fbm(24, 3))) * (0.4 + 0.6 * clamp01(1 - m + cav))
    alb = mixc(alb, rgb(200, 194, 182), clamp01(efl) * 0.45)
    alb = alb * (1 - 0.18 * smooth(0.6, 0.9, n01(c.fbm(4, 4))))[..., None]
    alb = alb * (1 + 0.12 * cvx)[..., None] * (1 - 0.4 * cav)[..., None]
    alb = sat(alb, 0.82)
    rough = np.where(m > 0.5, 0.86 - 0.05 * cvx, 0.95) + 0.04 * c.fbm(30, 3)
    return dict(albedo=alb, h=h, rough=rough)


@material('paralelepipedo', 'construcao', 2.0, 'Calçamento de seixos arredondados e polidos pelo uso, com terra, pedrinhas e musgo nas juntas.',
          'Ruas de Vale-Claro e Pedra-Fria, praças, pátio da fortaleza, pontes. 1 repetição = 2 m.')
def paralelepipedo(c):
    u, v = c.warp(7, 0.007, oct=3)
    vo = c.voronoi(11, u=u, v=v, relax=1)
    e = c.blur(vo['edge'] * F(1024 / 11), 7)
    e = e + c.fbm(30, 3) * 2.5 + por_id(c, vo['id'], -3, 3, 121)
    dd = e - 6.0
    x = clamp01(dd / 32)
    domo = np.sqrt(1 - (1 - x) ** 2) * 15
    surf = c.fbm(14, 4) * 1.6 + grao(c, 0.6)
    hs = 4 + domo + surf + por_id(c, vo['id'], -3, 3, 121)
    seixo = smooth(0.66, 0.8, n01(c.perlin(c.u, c.v, 160) + 0.6 * c.perlin(c.u, c.v, 320)))
    hj = -6 + c.fbm(90, 3) * 1.2 + seixo * 2.5
    m = smooth(-0.5, 1.5, dd)
    h = hj + (np.maximum(hs, hj) - hj) * m
    cav = c.cav(h, 6, 1.4)
    t = por_id(c, vo['id'], 0, 1, 121)
    cor = ramp(t, [(0, (98, 98, 100)), (0.22, (124, 120, 114)), (0.45, (142, 134, 122)), (0.62, (104, 104, 110)), (0.8, (152, 144, 130)), (1, (88, 86, 84))])
    salp = c.perlin(c.u, c.v, 330)
    cor = cor * (0.86 + 0.2 * n01(surf + c.fbm(6, 3) * 2))[..., None] * (1 + 0.12 * salp)[..., None]
    pol = clamp01(x * 1.3 - 0.3)
    cor = cor * (1 + 0.06 * pol)[..., None]
    terra = ramp(n01(c.fbm(90, 3) + 0.6 * seixo + 0.3 * c.fbm(10, 3)), [(0, (52, 42, 32)), (0.6, (82, 68, 52)), (1, (118, 110, 98))])
    alb = mixc(terra, cor, m)
    musgo = (1 - m) * smooth(0.6, 0.76, n01(c.fbm(6, 4) + 0.3 * c.fbm(40, 3)))
    alb = mixc(alb, rgb(66, 80, 34), musgo * 0.75)
    alb = alb * (1 - 0.4 * cav)[..., None]
    rough = np.where(m > 0.5, 0.8 - 0.32 * pol + 0.05 * c.fbm(20, 3), 0.96)
    return dict(albedo=alb, h=h, rough=rough)


@material('lajota', 'construcao', 3.0, 'Piso de lajes grandes de pedra, gastas e polidas pelo uso, quinas lascadas, algumas rachadas.',
          'Pisos de castelo, catedral da Morte, salões, pátios, criptas. 1 repetição = 3 m.')
def lajota(c):
    L = fileiras(c, 4, 3, jr=0.2, jc=0.3)
    sid = L['id']
    d = caixa(L, 8)
    d = d + c.fbm(24, 3) * 2.5 + c.perlin(c.u, c.v, 160) * 0.6 - smooth(0.66, 0.8, n01(c.fbm(12, 4))) * 7
    dd = d - 3.5
    perfil = np.sqrt(clamp01(dd / 10))
    # rachaduras: uma linha irregular em parte das lajes
    tem = por_id(c, sid) > 0.55
    ang = por_id(c, sid, 0, np.pi)
    x = (L['lu'] - 0.5) * L['w']
    y = (L['lv'] - 0.5) * L['h']
    sd = np.cos(ang) * x + np.sin(ang) * y - por_id(c, sid, -40, 40) + c.fbm(10, 4) * 14 + c.fbm(50, 3) * 2.5
    rach = (1 - smooth(0.5, 2.0, np.abs(sd))) * tem
    lado = (sd > 0) & tem
    desg = clamp01(1 - ((2 * L['lu'] - 1) ** 2 + (2 * L['lv'] - 1) ** 2) * 0.7)
    face = c.fbm(6, 5) * 2.2 + c.fbm(40, 3) * 0.6 + grao(c, 0.5) - desg * 1.2 + c.fbm(20, 3) * 0.8
    tilt = (por_id(c, sid, -1, 1) * x + por_id(c, sid, -1, 1) * y) * 0.006
    hs = 5 * perfil + face + tilt - rach * 3 + lado * 0.8
    hm = -4 + c.fbm(120, 3) * 0.8
    m = smooth(-0.6, 1.2, dd)
    h = hm + (np.maximum(hs, hm + 1) - hm) * m
    cav = c.cav(h, 5, 1.4)
    t = por_id(c, sid)
    cor = ramp(t, [(0, (114, 110, 102)), (0.35, (134, 128, 118)), (0.7, (146, 138, 124)), (1, (104, 100, 96))])
    cor = cor * (0.84 + 0.26 * n01(face + c.fbm(16, 3) * 2))[..., None] * (1 + 0.07 * c.perlin(c.u, c.v, 300) + 0.04 * c.perlin(c.u, c.v, 110))[..., None]
    fossil = (1 - smooth(0, 0.01, np.abs(c.fbm(6, 5)))) * smooth(0.5, 0.7, n01(c.fbm(3, 3)))
    cor = mixc(cor, cor * 0.8, fossil * 0.6)
    manchas = smooth(0.58, 0.85, n01(c.fbm(5, 5)))
    cor = cor * (1 - 0.14 * manchas)[..., None]
    alb = mixc(ramp(n01(c.fbm(60, 3)), [(0, (56, 50, 42)), (1, (92, 86, 76))]), cor, m)
    alb = alb * (1 - 0.4 * cav - 0.5 * rach)[..., None]
    rough = np.where(m > 0.5, 0.74 - 0.22 * desg * (1 - manchas) + 0.04 * c.fbm(30, 3), 0.95)
    return dict(albedo=alb, h=h, rough=rough)


@material('reboco', 'construcao', 2.0, 'Reboco caiado com marcas de colher, trincas finas, manchas de água e buracos que mostram a pedra por baixo.',
          'Paredes de casas da vila, igrejas, tavernas (combine com madeira_viga para enxaimel). 1 repetição = 2 m.')
def reboco(c):
    u, v = c.warp(4, 0.03)
    colher = c.perlin(u, v, 3, 9) * 1.1 + c.perlin(u, v, 7, 16) * 0.6 + c.perlin(u, v, 12, 5) * 0.4
    surf = c.fbm(6, 4, u=u, v=v) * 2.0 + colher + grao(c, 0.4)
    zona = n01(c.fbm(4, 6) + 0.35 * c.fbm(16, 3))
    buraco = smooth(0.78, 0.8, zona + c.perlin(c.u, c.v, 120) * 0.012)
    vo = c.voronoi(13, u=u, v=v, relax=1)
    pe = vo['edge'] * F(1024 / 13)
    pedra = np.sqrt(clamp01((pe - 3) / 18)) * 7 + c.fbm(30, 3) * 1.5
    hb = -15 + pedra + grao(c, 0.6)
    uu, vv = c.warp(12, 0.02, u=u, v=v)
    vt = c.voronoi(6, u=uu, v=vv)
    trinca = (1 - smooth(0, 0.005, vt['edge'])) * smooth(0.5, 0.62, n01(c.fbm(7, 3)))
    hr = surf - trinca * 2.5
    h = hr * (1 - buraco) + hb * buraco
    cav = c.cav(h, 6, 1.4)
    cvx = c.cvx(h, 2, 2)
    alb = ramp(n01(surf + 0.8 * c.fbm(3, 4) * 3), [(0, (182, 172, 154)), (0.5, (206, 198, 180)), (1, (224, 218, 204))])
    agua = smooth(0.55, 0.85, n01(c.perlin(c.u, c.v, 22, 2) * 0.6 + c.perlin(c.u, c.v, 44, 3) * 0.3 + c.fbm(4, 3) * 0.6))
    alb = mixc(alb, alb * rgb(226, 208, 170), agua * 0.45)
    borda = smooth(0.7, 0.78, zona) * (1 - buraco)
    alb = mixc(alb, alb * rgb(205, 190, 165), borda * 0.6)
    cor_b = ramp(por_id(c, vo['id'], 0, 1, 169), [(0, (104, 98, 90)), (0.5, (128, 118, 104)), (1, (94, 90, 86))])
    cor_b = mixc(rgb(126, 114, 96), cor_b * (0.85 + 0.25 * n01(pedra))[..., None], smooth(1, 4, pedra))
    alb = mixc(alb, cor_b, buraco)
    alb = alb * (1 - 0.4 * cav - 0.45 * trinca)[..., None] * (1 + 0.1 * cvx)[..., None]
    rough = 0.9 + 0.05 * c.fbm(20, 3)
    return dict(albedo=alb, h=h, rough=rough)


@material('marmore', 'construcao', 2.0, 'Mármore branco polido com veios cinzentos sinuosos e veios dourados finos.',
          'Elísia (palácios, colunas, escadarias), altares, túmulos nobres, salão do trono. Bem liso: reflete o ambiente.')
def marmore(c):
    u, v = c.warp(2, 0.1, oct=5)
    u2, v2 = c.warp(6, 0.025, u=u, v=v, oct=4)
    z1 = c.fbm(2, 6, u=u2, v=v2)
    larg = 0.012 + 0.02 * n01(c.fbm(5, 3))
    veio1 = 1 - smooth(0, larg, np.abs(z1))
    halo1 = 1 - smooth(0, 0.09, np.abs(z1))
    z2 = c.fbm(5, 5, u=u2 + F(0.5), v=v2)
    veio2 = (1 - smooth(0, 0.006, np.abs(z2))) * smooth(0.45, 0.65, n01(c.fbm(4, 3)))
    z3 = c.fbm(3, 6, u=u + F(0.21), v=v2 + F(0.4))
    ouro = (1 - smooth(0, 0.008, np.abs(z3))) * smooth(0.5, 0.7, n01(c.fbm(3, 3)))
    nuvem = n01(c.fbm(4, 6, u=u, v=v))
    alb = ramp(nuvem, [(0, (210, 208, 204)), (0.5, (230, 228, 224)), (1, (242, 240, 236))])
    alb = mixc(alb, rgb(196, 194, 192), halo1 * 0.5)
    alb = mixc(alb, rgb(120, 118, 118), veio1 * 0.85)
    alb = mixc(alb, rgb(150, 148, 146), veio2 * 0.7)
    alb = mixc(alb, rgb(206, 166, 88), ouro * 0.9)
    alb = alb * (1 + 0.02 * c.perlin(c.u, c.v, 300))[..., None]
    h = -veio1 * 0.25 - veio2 * 0.15 + ouro * 0.1 + c.fbm(60, 3) * 0.08
    risco = smooth(0.94, 0.99, np.abs(c.perlin(c.u, c.v, 3, 240)))
    rough = 0.1 + 0.06 * n01(c.fbm(8, 3)) + 0.08 * veio1 + 0.12 * risco - 0.04 * ouro
    metal = ouro * 0.9
    alb = mixc(alb, rgb(232, 190, 110), ouro * 0.6)
    return dict(albedo=alb, h=h, rough=rough, metal=metal)
