# Materiais dos reinos: cinzas (Terras Cinzentas), lava e obsidiana (Abismo), cristal (Subterra/Feéria), osso, agua.
from nucleo import *
from mat_madeira import rachas_veio
from mat_solo import grao, pedrinhas, gravetos


@material('cinzas', 'reino', 2.0, 'Chão de cinzas finas com crosta rachada, pedaços carbonizados, lascas de osso e brasas raras.',
          'Terras Cinzentas (reino da Morte), campos queimados, ruínas incendiadas. O mapa emissivo traz brasas (opcional).')
def cinzas(c):
    N = c.N
    u, v = c.warp(3, 0.05)
    h = c.blur(c.fbm(2, 5, u=u, v=v) * 22 + c.fbm(6, 4, u=u, v=v) * 6, 3) + c.perlin(c.u, c.v, 300) * 0.25 + c.perlin(c.u, c.v, 600) * 0.15
    vo = c.voronoi(12, u=u, v=v)
    crosta = smooth(0.6, 0.7, n01(c.fbm(4, 4)))
    rach = (1 - smooth(0, 0.01, vo['edge'])) * crosta
    h = h + crosta * 1.2 - rach * 1.8
    lay = Layer(N, r0=0.96, wrap=True, emis=True)
    t = n01(c.fbm(5, 4) + 0.4 * c.fbm(30, 3) + 0.02 * h)
    fuligem = smooth(0.5, 0.8, n01(c.fbm(4, 4) + 0.4 * c.fbm(16, 3)))
    lay.rgb[:] = ramp(t, [(0, (88, 86, 84)), (0.5, (120, 118, 115)), (1, (150, 148, 144))])
    lay.rgb[:] = mixc(lay.rgb, rgb(58, 56, 55), fuligem * 0.6)
    lay.rgb[:] = mixc(lay.rgb, lay.rgb * 0.7, rach)
    lay.h[:] = h
    pedrinhas(c, lay, 380, 1.5, 4.0, [(0, (40, 38, 37)), (0.6, (58, 54, 52)), (1, (80, 76, 72))], 0.6, 0.5, (0.6, 0.8), brilho=(0.75, 1.05))
    pedrinhas(c, lay, 110, 4.0, 10.0, [(0, (34, 32, 31)), (0.6, (50, 46, 44)), (1, (72, 66, 62))], 0.6, 0.7, (0.6, 0.8), brilho=(0.7, 1.05))
    gravetos(c, lay, 12, (8, 22), (2.0, 3.5), [(0, (150, 144, 132)), (1, (184, 178, 164))], 1.2)
    brasa = smooth(0.9975, 1.0, c.rng.random((N, N), dtype=F)) * smooth(0.6, 0.8, n01(c.fbm(4, 3)))
    brasa = clamp01(c.blur(brasa, 0.8) * 6)
    emis = brasa[..., None] * rgb(255, 120, 40)
    alb = mixc(lay.rgb, rgb(120, 50, 20), brasa)
    cav = c.cav(lay.h, 8, 1.5)
    alb = alb * (1 - 0.3 * cav)[..., None]
    return dict(albedo=alb, h=lay.h, rough=lay.r, emis=emis)


@material('lava', 'reino', 2.0, 'Lava: crosta de basalto escuro rachada em placas, com fendas incandescentes e poças derretidas.',
          'Abismo (reino de Belzamor), vulcões, forjas infernais. Use o emissivo com emissiveIntensity 2–4 para o bloom.')
def lava(c):
    u, v = c.warp(3, 0.05, oct=4)
    u2, v2 = c.warp(9, 0.01, u=u, v=v)
    vo = c.voronoi(7, u=u2, v=v2, relax=1)
    e = vo['edge'] * F(1024 / 7) + c.fbm(20, 3) * 5 + c.perlin(c.u, c.v, 90) * 1.5
    larg = 2 + 7 * n01(c.fbm(4, 3))
    fenda = 1 - smooth(larg * 0.3, larg + 6, e)
    poca = smooth(0.72, 0.8, n01(c.fbm(3, 5, u=u, v=v)))
    corda = c.fbm(8, 4, u=u2, v=v2, ridged=True) * 5 + c.fbm(26, 3) * 1.4
    vesic = smooth(0.8, 0.92, n01(c.perlin(c.u, c.v, 160) + 0.5 * c.perlin(c.u, c.v, 320)))
    crosta = 12 * np.sqrt(clamp01((e - larg * 0.3) / 14)) + corda - vesic * 0.8 + c.fbm(4, 3) * 4
    hp = -6 + c.fbm(6, 4, u=u, v=v) * 1.5
    quente = clamp01(np.maximum(fenda, poca))
    h = crosta * (1 - quente) + hp * quente
    temp = clamp01(np.maximum(fenda * (0.55 + 0.45 * n01(c.fbm(10, 3))), poca * (0.75 + 0.25 * n01(c.fbm(8, 4, u=u, v=v)))))
    emis = ramp(temp, [(0, (0, 0, 0)), (0.25, (90, 12, 0)), (0.5, (210, 60, 6)), (0.75, (255, 132, 30)), (1, (255, 214, 120))])
    cr = ramp(n01(c.fbm(6, 4) + 0.3 * corda), [(0, (30, 26, 25)), (0.5, (44, 38, 36)), (1, (62, 54, 50))])
    cr = mixc(cr, rgb(84, 40, 28), smooth(0.6, 0.85, n01(c.fbm(5, 3))) * 0.5)
    cr = mixc(cr, cr * rgb(400, 200, 150), clamp01(1 - smooth(larg, larg + 18, e)) * (1 - quente) * 0.7)
    alb = mixc(cr, rgb(140, 50, 14) + temp[..., None] * rgb(110, 90, 40), quente)
    cav = c.cav(h, 5, 1.5)
    alb = alb * (1 - 0.3 * cav * (1 - quente))[..., None]
    rough = 0.82 * (1 - quente) + 0.4 * quente + 0.06 * c.fbm(20, 3)
    return dict(albedo=alb, h=h, rough=rough, emis=emis)


@material('obsidiana', 'reino', 1.0, 'Obsidiana: vidro vulcânico preto com fraturas conchoidais, arestas vivas e brilho arroxeado.',
          'Abismo (trono, altares, espinhos, pilares), lâminas, portais sombrios. Bem lisa: reflete o ambiente.')
def obsidiana(c):
    u, v = c.warp(3, 0.04)
    vo = c.voronoi(6, u=u, v=v, relax=1)
    gx = por_id(c, vo['id'], -1, 1, 36)
    gy = por_id(c, vo['id'], -1, 1, 36)
    plano = (gx * vo['cx'] + gy * vo['cy']) * 28
    concha = np.sin(vo['f1'] * F(TAU * 4) + c.fbm(6, 3) * 2) * 0.35 * smooth(0.55, 0.8, por_id(c, vo['id'], 0, 1, 36))
    vo2 = c.voronoi(15, u=u + F(0.3), v=v)
    plano2 = (por_id(c, vo2['id'], -1, 1, 225) * vo2['cx'] + por_id(c, vo2['id'], -1, 1, 225) * vo2['cy']) * 8
    h = c.blur(plano + plano2, 0.6) + concha + c.fbm(4, 3) * 3
    fosco = smooth(0.66, 0.8, n01(c.fbm(5, 4)))
    tom = n01(c.fbm(4, 4) + 0.3 * por_id(c, vo['id'], 0, 1, 36))
    alb = ramp(tom, [(0, (12, 11, 15)), (0.6, (20, 18, 26)), (1, (32, 26, 40))])
    alb = mixc(alb, rgb(46, 44, 50), fosco * 0.7)
    aresta = 1 - smooth(0, 0.02, vo['edge'])
    alb = alb + aresta[..., None] * rgb(30, 28, 36)
    rough = 0.05 + 0.04 * n01(c.fbm(10, 3)) + 0.45 * fosco
    return dict(albedo=alb, h=h, rough=rough)


@material('cristal', 'reino', 1.0, 'Cristal facetado translúcido (azul-ciano) com brilho interno nas arestas e veios.',
          'Subterra (veios de cristal, lanternas), Feéria (tinja o emissivo de violeta/rosa), portais, relíquias.')
def cristal(c):
    u, v = c.warp(2, 0.02)
    vo = c.voronoi(5, u=u, v=v, relax=1)
    plano = (por_id(c, vo['id'], -1, 1, 25) * vo['cx'] + por_id(c, vo['id'], -1, 1, 25) * vo['cy']) * 40
    vo2 = c.voronoi(12, u=u + F(0.17), v=v + F(0.29))
    plano2 = (por_id(c, vo2['id'], -1, 1, 144) * vo2['cx'] + por_id(c, vo2['id'], -1, 1, 144) * vo2['cy']) * 12
    h = c.blur(plano + plano2, 0.5)
    aresta = (1 - smooth(0, 0.025, vo['edge'])) + (1 - smooth(0, 0.02, vo2['edge'])) * 0.5
    veio = (1 - smooth(0, 0.01, np.abs(c.fbm(4, 4, u=u, v=v)))) * 0.7
    brilho = clamp01(aresta * 0.8 + veio + smooth(0.7, 0.95, n01(c.fbm(3, 3))) * 0.5)
    tom = n01(c.fbm(4, 3) + 0.5 * por_id(c, vo2['id'], 0, 1, 144))
    alb = ramp(tom, [(0, (34, 84, 128)), (0.5, (62, 136, 182)), (1, (110, 190, 220))])
    alb = alb + brilho[..., None] * rgb(60, 70, 60)
    emis = ramp(brilho, [(0, (0, 0, 0)), (0.4, (20, 80, 120)), (0.8, (80, 200, 255)), (1, (200, 245, 255))])
    rough = 0.06 + 0.05 * n01(c.fbm(8, 3)) + 0.1 * aresta
    return dict(albedo=alb, h=h, rough=rough, emis=emis)


@material('osso', 'reino', 0.5, 'Osso velho: marfim amarelado, fibras longitudinais, rachaduras ao longo da fibra, poros alongados, descamação e manchas de terra.',
          'Terras Cinzentas (pilhas de ossos, tronos e arcos de ossos), esqueletos, relíquias, cabos de armas. Fibras no sentido do U.')
def osso(c):
    u, v = c.warp(4, 0.015)
    fib = c.perlin(u, v, 3, 90) * 0.5 + c.perlin(u, v, 6, 200) * 0.35 + c.perlin(u, v, 12, 420) * 0.2
    forma = c.fbm(2, 4) * 10 + c.perlin(c.u, c.v, 1, 4) * 6

    def linhas(fx, fy, w):
        n = c.perlin(c.u, c.v, fx, fy) + 0.15 * c.perlin(c.u, c.v, fx * 2, fy * 2)
        return 1 - smooth(0.0, w, np.abs(n))
    # rachaduras de intemperismo: longas, retas e paralelas à fibra; poucas transversais
    r = c.rng
    rl, p1 = rachas_veio(c, 6, (300, 800), (1.4, 2.6), 6, r)
    rl2, p2 = rachas_veio(c, 12, (90, 300), (0.7, 1.3), 3, r)
    rt = linhas(16, 2, 0.02) * smooth(0.86, 0.94, n01(c.fbm(4, 3))) * smooth(0.4, 0.7, n01(c.perlin(c.u, c.v, 2, 9)))
    # descamação: placas onde a camada de fora já saiu (degrau e superfície mais áspera)
    fl = n01(c.fbm(5, 4) + 0.3 * c.fbm(20, 3) + 0.15 * fib)
    desc = smooth(0.7, 0.74, fl)
    # poros alongados no sentido da fibra (canais vasculares)
    vo = c.voronoi(24, 110, u=u, v=v)
    rr = por_id(c, vo['id'], 0.12, 0.3, 24 * 110)
    poro = (1 - smooth(0.55, 1.0, vo['f1'] / rr)) * (por_id(c, vo['id'], 0, 1, 24 * 110) > 0.75)
    h = forma + fib * 0.8 - p1 - p2 - rt * 1.5 - desc * 2.2 - poro * 1.3 + c.fbm(40, 3) * 0.4 + desc * c.fbm(30, 3) * 0.8
    cav = c.cav(h, 5, 1.6)
    cor = ramp(n01(c.fbm(4, 4) * 0.7 + fib * 0.25), [(0, (192, 176, 142)), (0.5, (212, 198, 168)), (1, (226, 218, 194))])
    cor = cor * (1 + 0.06 * fib)[..., None]
    giz = smooth(0.55, 0.85, n01(c.fbm(3, 4) + 0.3 * c.fbm(10, 3)))
    cor = mixc(cor, rgb(212, 210, 200), giz * 0.35)
    mancha = smooth(0.5, 0.85, n01(c.fbm(5, 4) + 0.45 * c.fbm(16, 3)))
    cor = mixc(cor, rgb(158, 134, 98), mancha * 0.5)
    cor = mixc(cor, rgb(196, 174, 132), desc * 0.4)
    terra = clamp01(rl * 0.9 + rl2 * 0.6 + rt * 0.6 + poro * 0.4 + cav * 1.2)
    cor = mixc(cor, rgb(112, 92, 66), terra * 0.85)
    cor = cor * (1 - 0.2 * cav)[..., None]
    rough = 0.48 + 0.12 * mancha + 0.25 * desc + 0.25 * terra + 0.05 * c.fbm(20, 3) - 0.06 * giz
    return dict(albedo=cor, h=h, rough=rough)


@material('agua', 'reino', 4.0, 'Ondulações de água (use só o normal; role dois deslocamentos em sentidos diferentes para animar).',
          'Rios, lagos, Pântano, poças, fontes, mar de nuvens (Elísia) com cor clara. Albedo/orm são neutros.')
def agua(c):
    r = np.random.default_rng(c.seed())
    h = c.zeros()
    for k in range(28):
        kx, ky = 0, 0
        while kx == 0 and ky == 0:
            kx, ky = int(r.integers(-14, 15)), int(r.integers(-14, 15))
        mag = np.hypot(kx, ky)
        a = 6.0 / mag ** 1.2
        h = h + F(a) * np.sin((c.U * kx + c.V * ky + r.random()) * TAU).astype(F)
    h = h + c.fbm(24, 3) * 0.25
    alb = np.broadcast_to(rgb(28, 58, 66), h.shape + (3,)).copy()
    return dict(albedo=alb, h=h, rough=0.05, aok=0.0)
