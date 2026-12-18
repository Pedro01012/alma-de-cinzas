"""Ferramentas de modelagem no Blender. Coordenadas de entrada em metros, Y para cima e +Z para a frente."""
from math import sin, cos, pi, tau
from mathutils import Vector
from pathlib import Path
import bpy

DESTINO = Path(__file__).resolve().parents[2] / "game" / "modelos"


def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(nome, cor, metal=0, rugosidade=.6, luz=0, alfa=1):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    canais = [((int(cor[i:i+2], 16)/255+.055)/1.055)**2.4 for i in (0, 2, 4)]
    p = m.node_tree.nodes.get("Principled BSDF").inputs
    p["Base Color"].default_value = (*canais, 1)
    p["Metallic"].default_value = metal
    p["Roughness"].default_value = rugosidade
    if luz:
        p["Emission Color"].default_value = (*canais, 1)
        p["Emission Strength"].default_value = luz
    if alfa < 1:
        m.surface_render_method = 'BLENDED'
        p["Alpha"].default_value = alfa
    return m


class Peca:
    def __init__(self, nome):
        self.nome = nome
        self.vertices, self.faces, self.ids, self.materiais = [], [], [], []

    def grade(self, mat, an, bn, funcao, fechar=False, inverter=False):
        inicio = len(self.vertices)
        if mat not in self.materiais:
            self.materiais.append(mat)
        indice = self.materiais.index(mat)
        largura = an if fechar else an + 1
        for j in range(bn+1):
            for i in range(largura):
                x, y, z = funcao(i/an, j/bn)
                self.vertices.append((x, -z, y))
                if j == 0 or (i == an and not fechar):
                    continue
                a = inicio + (j-1)*largura+i
                b = inicio + (j-1)*largura+(i+1) % largura
                face = (a,b,b+largura,a+largura)
                self.faces.append(face[::-1] if inverter else face)
                self.ids.append(indice)

    def perfil(self, mat, aneis, lados=48, centro=(0,0,0)):
        x,y,z = centro
        def torno(u,v):
            h,w,*d = aneis[round(v*(len(aneis)-1))]
            return (x+sin(tau*u)*w, y+h, z+cos(tau*u)*(d[0] if d else w))
        self.grade(mat, lados, len(aneis)-1, torno, True)

    def gema(self, mat, centro, raio, lados=10, alturas=6):
        rx,ry,rz = raio
        self.perfil(mat, [(ry*sin(a),rx*cos(a),rz*cos(a))
                    for a in ((i/alturas-.5)*(pi-.005) for i in range(alturas+1))], lados, centro)

    def fio(self, mat, pontos, raio, lados=6, eixo=(0,1,0)):
        pontos = [Vector(p) for p in pontos]
        secoes = []
        ref = Vector(eixo)
        for i, p in enumerate(pontos):
            direcao = (pontos[min(i+1,len(pontos)-1)] - pontos[max(0,i-1)]).normalized()
            raio_i = raio(i/(len(pontos)-1)) if callable(raio) else raio
            if abs(ref.dot(direcao)) > .999:
                ref = direcao.orthogonal()
            lateral = direcao.cross(ref).normalized()
            ref = lateral.cross(direcao).normalized()
            secoes.append((p,ref*raio_i,lateral*raio_i))
        def anel(u,v):
            p, a, b = secoes[round(v*(len(secoes)-1))]
            return p + a*cos(u*tau) + b*sin(u*tau)
        self.grade(mat,lados,len(pontos)-1,anel,True)

    def anel(self, mat, h, r, fio, n=48, z=None):
        self.fio(mat, [(r*sin(i*tau/n),h,(z or r)*cos(i*tau/n)) for i in range(n+1)], fio)

    def concluir(self):
        malha = bpy.data.meshes.new(self.nome)
        malha.from_pydata(self.vertices, [], self.faces)
        for m in self.materiais:
            malha.materials.append(m)
        for face, indice in zip(malha.polygons,self.ids):
            face.material_index = indice
            face.use_smooth = True
        malha.validate()
        malha.update()
        objeto = bpy.data.objects.new(self.nome,malha)
        bpy.context.collection.objects.link(objeto)
        return objeto


def salvar(nome, objeto=None):
    if objeto:
        bpy.ops.object.select_all(action="DESELECT")
        objeto.select_set(True)
    DESTINO.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(DESTINO / (nome+".glb")), export_format="GLB",
        use_selection=objeto is not None, export_yup=True, export_texcoords=False, export_tangents=False, export_cameras=False,
        export_animations=False, export_lights=False)
