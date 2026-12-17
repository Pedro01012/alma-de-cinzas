#!/usr/bin/env python3
"""Gera as texturas PBR (sem costura) de Alma de Cinzas.

Uso:
  python3 tools/texturas/gerar.py                       # tudo: calcula em 2048 px e grava 1024 px em game/texturas/
  python3 tools/texturas/gerar.py --mestre ~/texturas_2k        # também grava a versão 2048 px (fora do repositório)
  python3 tools/texturas/gerar.py --res 4096 --mestre ~/texturas_4k --repo ""   # só a versão 4K
  python3 tools/texturas/gerar.py --so rocha,tijolo     # só alguns materiais (não reescreve o catálogo)
  python3 tools/texturas/gerar.py --previa /tmp/previas # também grava prévias iluminadas para conferir

Ao gerar todos os materiais em game/texturas/, reescreve game/texturas/catalogo.json e src/texturas_catalogo.js.

Precisa de Python 3 com numpy e Pillow. Determinístico: a mesma versão gera sempre as mesmas imagens.
"""
import argparse
import json
import os
import sys
import time
from multiprocessing import Pool

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from nucleo import *  # noqa
import mat_pedra, mat_solo, mat_madeira, mat_metal, mat_tecido, mat_cartoes, mat_reinos  # noqa

RAIZ = os.path.dirname(os.path.dirname(AQUI))


def reduz(a, fator):
    """Reduz por média de blocos (fator inteiro)."""
    if fator == 1:
        return a
    N = a.shape[0] // fator
    sh = (N, fator, N, fator) + a.shape[2:]
    return a.reshape(sh).mean(axis=(1, 3)).astype(F)


def renormal(n):
    return (n / np.linalg.norm(n, axis=-1, keepdims=True)).astype(F)


def calcula(nome, res):
    info = MATERIAIS[nome]
    c = Ctx(res, info['semente'])
    o = info['fn'](c)
    alb = clamp01(o['albedo'])
    hpx = o['h'].astype(F)                       # altura em px-1024
    nrm = o.get('normal')
    if nrm is None:
        nrm = c.normal(hpx, 1.0)
    ao = c.ao(hpx, k=o.get('aok', 1.0)) * clamp01(o.get('ao', 1.0) * np.ones_like(hpx))
    p0, p1 = np.percentile(hpx[::2, ::2], [0.1, 99.9])
    h = clamp01((hpx - p0) / (p1 - p0 + 1e-6))
    relevo_m = float(p1 - p0) / 1024 * info['tam']
    rough = np.clip(o['rough'] * np.ones_like(h), 0.03, 1).astype(F)
    metal = clamp01(o.get('metal', 0.0) * np.ones_like(h))
    alpha = o.get('alpha')
    if alpha is not None:
        alpha = clamp01(alpha)
        alb = dilate_rgb(c, alb, alpha)
    emis = o.get('emis')
    return dict(alb=alb, alpha=alpha, h=h, nrm=nrm, ao=ao, rough=rough, metal=metal, emis=emis,
                metalico=bool(np.any(metal > 0.5)), relevo_m=relevo_m)


def grava(dados, pasta, fator, q=88):
    os.makedirs(pasta, exist_ok=True)
    alb = reduz(dados['alb'], fator)
    arquivos = {}
    if dados['alpha'] is not None:
        a = reduz(dados['alpha'], fator)
        save(os.path.join(pasta, 'albedo.png'), np.dstack([alb, a]))
        arquivos['albedo'] = 'albedo.png'
    else:
        Image.fromarray(to8(alb), 'RGB').save(os.path.join(pasta, 'albedo.jpg'), quality=q, subsampling=0, optimize=True)
        arquivos['albedo'] = 'albedo.jpg'
    nrm = renormal(reduz(dados['nrm'], fator))
    save(os.path.join(pasta, 'normal.jpg'), nrm * 0.5 + 0.5, q=q + 2)
    arquivos['normal'] = 'normal.jpg'
    orm = np.dstack([reduz(dados['ao'], fator), reduz(dados['rough'], fator), reduz(dados['metal'], fator)])
    save(os.path.join(pasta, 'orm.jpg'), orm, q=q)
    arquivos['orm'] = 'orm.jpg'
    save(os.path.join(pasta, 'altura.jpg'), reduz(dados['h'], fator), q=q - 3)
    arquivos['altura'] = 'altura.jpg'
    if dados['emis'] is not None:
        Image.fromarray(to8(reduz(clamp01(dados['emis']), fator)), 'RGB').save(
            os.path.join(pasta, 'emissivo.jpg'), quality=q, subsampling=0, optimize=True)
        arquivos['emissivo'] = 'emissivo.jpg'
    return arquivos


def sombreia(alb, nrm, ao, rough, metal, alpha=None, emis=None):
    """Prévia: ilumina a textura com luz rasante (de cima/esquerda) para enxergar relevo e brilho."""
    A = alb.astype(np.float32) ** 2.2
    L = np.array([-0.55, 0.5, 0.67], np.float32)
    L /= np.linalg.norm(L)
    H = L + np.array([0, 0, 1], np.float32)
    H /= np.linalg.norm(H)
    ndl = np.clip((nrm * L).sum(-1), 0, 1)[..., None]
    ndh = np.clip((nrm * H).sum(-1), 0, 1)[..., None]
    r = np.clip(rough, 0.04, 1)[..., None]
    a2 = (r * r) ** 2
    D = a2 / (np.pi * (ndh * ndh * (a2 - 1) + 1) ** 2)
    m = metal[..., None]
    F0 = 0.04 * (1 - m) + A * m
    cor = (A * (1 - m) / np.pi + D * F0 * 0.25) * ndl * 3.2 + (A * (1 - m) * 0.32 + F0 * 0.25 * (1 - r)) * ao[..., None]
    if emis is not None:
        cor = cor + (emis.astype(np.float32) ** 2.2) * 3
    cor = cor * 1.1
    cor = (cor * (2.51 * cor + 0.03)) / (cor * (2.43 * cor + 0.59) + 0.14)
    out = np.clip(cor, 0, 1) ** (1 / 2.2)
    if alpha is not None:
        xx, yy = np.meshgrid(np.arange(out.shape[1]) // 32, np.arange(out.shape[0]) // 32)
        fundo = np.where(((xx + yy) % 2)[..., None] == 0, 0.32, 0.42) * np.ones(3)
        out = out * alpha[..., None] + fundo * (1 - alpha[..., None])
    return out


def previa(nome, dados, pasta, lado=512):
    f = dados['alb'].shape[0] // lado
    alb = reduz(dados['alb'], f)
    nrm = renormal(reduz(dados['nrm'], f))
    img = sombreia(alb, nrm, reduz(dados['ao'], f), reduz(dados['rough'], f), reduz(dados['metal'], f),
                   None if dados['alpha'] is None else reduz(dados['alpha'], f),
                   None if dados['emis'] is None else reduz(dados['emis'], f))
    if dados['alpha'] is None:
        img = np.tile(img, (2, 2, 1))
        cru = np.tile(alb, (2, 2, 1))
    else:
        cru = alb
    lado_a_lado = np.concatenate([img, cru], 1) if dados['alpha'] is not None else img
    Image.fromarray(to8(lado_a_lado), 'RGB').save(os.path.join(pasta, nome + '.jpg'), quality=88)


def trabalho(args):
    nome, res, mestre, repo, pasta_previa = args
    t = time.time()
    dados = calcula(nome, res)
    arq = None
    if mestre:
        arq = grava(dados, os.path.join(mestre, nome), 1)
    if repo:
        arq = grava(dados, os.path.join(repo[0], nome), res // repo[1])
    if pasta_previa:
        previa(nome, dados, pasta_previa)
    return nome, arq, (dados['metalico'], dados['relevo_m']), time.time() - t


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--res', type=int, default=2048, help='resolução de cálculo (potência de 2)')
    ap.add_argument('--mestre', default='', help='pasta para gravar também na resolução cheia (ex.: ~/texturas_2k)')
    ap.add_argument('--repo', default=os.path.join(RAIZ, 'game', 'texturas'), help='pasta das texturas do jogo ("" = não grava)')
    ap.add_argument('--repo-res', type=int, default=1024)
    ap.add_argument('--so', default='', help='lista de materiais separados por vírgula')
    ap.add_argument('--previa', default='', help='pasta para prévias iluminadas')
    ap.add_argument('-j', type=int, default=os.cpu_count() or 2)
    a = ap.parse_args()
    nomes = [n for n in a.so.split(',') if n] or list(MATERIAIS)
    for n in nomes:
        if n not in MATERIAIS:
            sys.exit(f'material desconhecido: {n}')
    if a.previa:
        os.makedirs(a.previa, exist_ok=True)
    repo = (a.repo, a.repo_res) if a.repo else None
    tarefas = [(n, a.res, a.mestre, repo, a.previa) for n in nomes]
    t0 = time.time()
    res = {}
    with Pool(a.j) as p:
        for nome, arq, metalico, dt in p.imap_unordered(trabalho, tarefas):
            res[nome] = (arq, metalico)
            print(f'{nome:22s} {dt:6.1f}s', flush=True)
    print(f'total {time.time() - t0:.1f}s')
    if len(nomes) == len(MATERIAIS):
        for pasta, r in ((a.mestre, a.res), (a.repo if repo else '', a.repo_res)):
            if pasta:
                escreve_catalogo(pasta, r, res)
        if repo and os.path.abspath(a.repo) == os.path.join(RAIZ, 'game', 'texturas'):
            escreve_catalogo_js(a.repo, os.path.join(RAIZ, 'src', 'texturas_catalogo.js'))


def escreve_catalogo(pasta, resolucao, res):
    cat = {'versao': 1, 'resolucao': resolucao,
           'convencoes': {'normal': 'OpenGL (verde = +Y), igual ao padrão do Three.js',
                          'orm': 'R = oclusão de ambiente, G = rugosidade, B = metal (use o mesmo arquivo em aoMap, roughnessMap e metalnessMap)',
                          'cor': 'albedo e emissivo em sRGB; normal, orm e altura são dados lineares',
                          'tamanho_m': 'metros reais cobertos por uma repetição da textura (para UV em coordenadas de mundo)'},
           'materiais': {}}
    for nome, info in MATERIAIS.items():
        arq, (metalico, relevo) = res[nome]
        cat['materiais'][nome] = {'categoria': info['cat'], 'tamanho_m': info['tam'], 'descricao': info['desc'],
                                  'uso': info['dicas'], 'cartao_alfa': info['cartao'], 'metalico': metalico,
                                  'relevo_m': round(relevo, 4),
                                  'arquivos': arq}
    with open(os.path.join(pasta, 'catalogo.json'), 'w', encoding='utf-8') as f:
        json.dump(cat, f, ensure_ascii=False, indent=1)


def escreve_catalogo_js(pasta, destino):
    """O mesmo catálogo como módulo JS: o jogo roda em file:// (Electron), onde fetch() de JSON local não funciona."""
    with open(os.path.join(pasta, 'catalogo.json'), encoding='utf-8') as f:
        cat = json.load(f)
    js = lambda b: 'true' if b else 'false'
    linhas = ['// GERADO por tools/texturas/gerar.py a partir de game/texturas/catalogo.json: não edite à mão.',
              '// m = metros reais cobertos por uma repetição; relevo = metros que o mapa altura.jpg (0..1) representa.',
              f"export const RESOLUCAO = {cat['resolucao']};",
              'export const MATERIAIS = {']
    for nome, m in cat['materiais'].items():
        linhas.append(f"  {nome}: {{ cat: '{m['categoria']}', m: {m['tamanho_m']}, relevo: {m['relevo_m']}, "
                      f"cartao: {js(m['cartao_alfa'])}, metal: {js(m['metalico'])}, emissivo: {js('emissivo' in m['arquivos'])} }},")
    linhas.append('};')
    with open(destino, 'w', encoding='utf-8') as f:
        f.write('\n'.join(linhas) + '\n')


if __name__ == '__main__':
    main()
