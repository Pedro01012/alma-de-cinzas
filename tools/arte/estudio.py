"""Retratos editoriais das malhas GLB. Exemplo na raiz do projeto
blender -b -t 6 --python tools/arte/estudio.py -- aldren 1440 40
"""
import sys
from pathlib import Path
from math import sin,cos,pi,tau
from random import Random
from mathutils import Vector
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
from oficina import limpar, material, Peca, DESTINO

limpar()
rng=Random(4356)
args=sys.argv[sys.argv.index("--")+1:]
tema=args[0]
largura=int(args[1])
cena=bpy.context.scene
cena.render.engine='CYCLES'
cena.cycles.samples=int(args[2])
cena.cycles.use_denoising=False
cena.cycles.max_bounces=5
cena.cycles.use_adaptive_sampling=True
cena.cycles.adaptive_threshold=.014
cena.cycles.use_light_tree=False
cena.cycles.diffuse_bounces=2
cena.cycles.glossy_bounces=3
cena.cycles.sample_clamp_indirect=5
cena.render.resolution_x=largura
cena.render.resolution_y=round(largura*1.25)
cena.render.resolution_percentage=100
cena.render.image_settings.file_format='PNG'
cena.view_settings.view_transform='AgX'
cena.view_settings.look='AgX - Medium High Contrast'
cena.world=bpy.data.worlds.new('Noite')
cena.world.color=(.011,.015,.033)
cena.render.filepath=str(DESTINO.parents[1]/'dist'/'estudio'/(tema+'.png'))


def orientar(obj,alvo):
    obj.rotation_euler=(Vector(alvo)-obj.location).to_track_quat('-Z','Y').to_euler()


def luz(pos,alvo,cor,potencia,lado,altura):
    fonte=bpy.data.lights.new("Rebatedor",'AREA')
    fonte.color=cor
    fonte.energy=potencia
    fonte.shape='RECTANGLE'
    fonte.size=lado
    fonte.size_y=altura
    obj=bpy.data.objects.new("Rebatedor",fonte)
    cena.collection.objects.link(obj)
    obj.location=pos
    orientar(obj,alvo)


def carregar(nome,pos,giro=0):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.gltf(filepath=str(DESTINO/(nome+'.glb')))
    for o in bpy.context.selected_objects:
        if o.parent is None:
            o.location=pos
            o.rotation_euler.z+=giro


def detalhes(m,escala,forca):
    arv=m.node_tree
    p=arv.nodes.get('Principled BSDF')
    if not p:return
    tex=arv.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value=escala
    tex.inputs['Detail'].default_value=4
    tex.inputs['Roughness'].default_value=.63
    bump=arv.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=forca
    bump.inputs['Distance'].default_value=.00075
    arv.links.new(tex.outputs['Fac'],bump.inputs['Height'])
    arv.links.new(bump.outputs['Normal'],p.inputs['Normal'])
    if p.inputs['Metallic'].default_value>.4:
        musgo=arv.nodes.new('ShaderNodeTexNoise')
        musgo.inputs['Scale'].default_value=10
        musgo.inputs['Detail'].default_value=7
        ajuste=arv.nodes.new('ShaderNodeMapRange')
        ajuste.inputs['To Min'].default_value=.105
        ajuste.inputs['To Max'].default_value=.499
        arv.links.new(musgo.outputs['Fac'],ajuste.inputs[0])
        arv.links.new(ajuste.outputs[0],p.inputs['Roughness'])


def fundo(tom,centro):
    # Fundo curvo de estúdio com pequenas fagulhas fora de foco.
    m=material('Fundo',tom,0,.94)
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0,2.3,centro),rotation=(pi/2,0,0))
    bpy.context.object.data.materials.append(m)
    faíscas=Peca("Cinzas na luz")
    cores=[material('Faísca '+str(i),'ff9852',0,.63,luz=3+6*i) for i in range(3)]
    for i in range(370):
        r=.00044+rng.random()**4*.003
        x,y,z=rng.uniform(-1.7,1.7),rng.uniform(.18,2.04),centro+rng.uniform(-1.3,1.3)
        faíscas.gema(rng.choice(cores),(x,z,-y),(r,r*(1+rng.random()*2.5),r),5,3)
    poeira=faíscas.concluir()
    poeira.visible_diffuse=False
    poeira.visible_glossy=False
    for m in cores: m.cycles.emission_sampling="NONE"


def camera(pos,alvo,foco,lente,abertura):
    bpy.ops.object.camera_add(location=pos)
    cam=cena.camera=bpy.context.object
    orientar(cam,alvo)
    cam.data.lens=lente
    cam.data.dof.use_dof=True
    cam.data.dof.focus_distance=(cam.location-Vector(foco)).length
    cam.data.dof.aperture_fstop=abertura
    cam.data.dof.aperture_blades=8


if tema=='aldren':
    carregar("elmo",(0,0,.58),-.19)
    carregar("peitoral",(0,0,0))
    for i in (-1,1):carregar("ombreira",(.28*i,0,.50))
    capa=Peca("Drapeado")
    veludo=material("Manto","122440",0,.8)
    def dobra(u,t):
        a=(u-.5)*(4.35-.94*t)
        r=(.54-.245*t)*(1+.049*sin(a*21+t))
        return (sin(a)*r,-.52+1.059*t,-cos(a)*r*.69-.079)
    capa.grade(veludo,120,30,dobra)
    capa.concluir()
    camera((1.13,-2.08,.731),(0,0,.609),(0,-.075,.737),84,4.0)
    fundo("10172b",.67)
    luz((-.64,-.8,1.56),(0,0,.73),(.89,.91,1),25,.47,.77)
    luz((.75,.47,1.24),(0,0,.75),(1,.385,.122),69,.26,1.24)
    luz((-.57,.42,.79),(0,0,.6),(.26,.45,1),30,.14,1.27)
    luz((1.25,-1.42,.14),(0,0,.61),(.45,.59,1),6,.68,1.24)
    luz((-.47,.48,1.3),(-1.1,2.3,.52),(.42,.53,1),43,1.4,1.5)
    luz((-.37,-.67,.29),(0,0,.68),(1,.6,.21),3,.08,.74)
elif tema=='ampulheta':
    carregar("ampulheta",(0,0,.227),.81)
    pedestal=Peca("Mesa do pacto")
    base=material("Obsidiana","19162a",.32,.195)
    ouro=material("Latão antigo","d49447",.79,.205)
    lampiao=material("Fogo","ffd893",0,.5,6)
    for mat,h,r in [(base,-.019,.9),(ouro,-.036,.907)]:
        pedestal.perfil(mat,[(h-.07,r-.01),(h-.012,r),(h+.019,r),(h+.019,.001)],120)
    for r in [.156,.161,.251,.276,.281,.352,.42,.46,.65,.67]:
        pedestal.anel(ouro,.0002,r,.0014,136)
    for j in range(48):
        a=tau*j/48
        r=.345 if j%6==0 else .313
        pedestal.fio(ouro,[(sin(a)*.285,.0003,cos(a)*.285),(sin(a)*r,.0003,cos(a)*r)],.0016,5)
        pedestal.fio(ouro,[(sin(a+t*.131)*(.257+.014*sin(t*pi)),.0001,cos(a+t*.131)*(.257+.014*sin(t*pi)))
                      for t in (i/8 for i in range(9))],.0013,5)
    cera=material("Cera","fff0ce",0,.63)
    for j,(x,y,h) in enumerate([(-.399,.29,.222),(-.475,.41,.372),(.070,.528,.323),(.12,.433,.155)]):
        pedestal.perfil(ouro,[(0,.067),(.012,.067),(.024,.045),(.027,.042)],28,(x,0,-y))
        pedestal.perfil(cera,[(.022,.035),(h-.02,.034),(h,.03),(h,.001)],24,(x,0,-y))
        pedestal.gema(lampiao,(x,h+.024,-y),(.010,.031,.011))
        bpy.ops.object.light_add(type='POINT',location=(x,y,h+.043))
        bpy.context.object.data.energy=.24
        bpy.context.object.data.color=(1,.25,.051)
        bpy.context.object.data.shadow_soft_size=.035
    pedestal.concluir()
    camera((.55,-1.19,.491),(0,0,.218),(0,-.056,.232),71,3.3)
    fundo("19112c",.35)
    luz((-.5,-.29,.89),(0,0,.34),(.61,.72,1),12,.18,.62)
    luz((.43,.27,.57),(0,0,.28),(1,.35,.082),8,.21,.43)
    luz((.11,-.95,.25),(0,0,.29),(.43,.33,1),3,.44,.51)
    luz((-.22,.56,.67),(-1.,2.3,.37),(.28,.16,1),33,1.5,1.5)
    luz((-.62,.15,.37),(0,0,.21),(.24,.17,1),11,.044,.6)
    cena.use_nodes=True
    arvore=cena.node_tree
    brilho=arvore.nodes.new('CompositorNodeGlare')
    brilho.glare_type='FOG_GLOW'
    brilho.quality='HIGH'
    brilho.threshold=1.3
    brilho.size=7
    brilho.mix=-.51
    arvore.links.new(arvore.nodes.get("Render Layers").outputs[0],brilho.inputs[0])
    arvore.links.new(brilho.outputs[0],arvore.nodes.get("Composite").inputs[0])
else:
    raise ValueError(tema)

for m in list(bpy.data.materials):
    if m.name.startswith(("Fogo", "Areia", "Grão de luz", "Granada")): m.cycles.emission_sampling="NONE"
    if m.use_nodes and m.name!="Fundo":
        detalhes(m,255,.12)
saida=Path(cena.render.filepath)
saida.parent.mkdir(parents=True,exist_ok=True)
cena.render.filepath='//'+saida.name
bpy.ops.wm.save_as_mainfile(filepath=str(saida.with_suffix('.blend')),compress=True,relative_remap=False)
if "salvar" not in args: bpy.ops.render.render(write_still=True)
