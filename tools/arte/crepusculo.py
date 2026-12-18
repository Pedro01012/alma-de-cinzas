"""Rosto, cabelo e capuz da Morte. Execute blender -b -t 2 --python tools/arte/crepusculo.py."""
from math import sin, cos, pi, tau, exp, sqrt
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from oficina import Peca, limpar, material, salvar

limpar()
pele=material("Marfim rosado","eabca8",0,.56)
labio=material("Carmim","97455b",0,.47)
sombra=material("Sombra","582c3e",0,.62)
olho=material("Esclerótica","eed8d7",0,.3)
iris=material("Íris","7395b6",.05,.23,.26)
pupila=material("Pupila","261a31",.05,.25)
reflexo=material("Reflexo","fff2ee",0,.13,1.4)
cinza=material("Capa de crepúsculo","49425e",.075,.72)
forro=material("Forro","201c30",0,.92)
ouro=material("Bordado","e2ad65",.7,.31)
cabelo=material("Prata","bcb6ca",.18,.5)
fio=material("Luz do cabelo","efe2dc",.13,.41)
p=Peca("Semblante")
olhos=Peca("Olhos")

# Largura, profundidade e centro das seções, do queixo ao alto da testa.
aneis=[(0,.001,.003,.095),(.006,.031,.027,.088),(.02,.049,.053,.068),
  (.049,.070,.086,.042),(.08,.088,.101,.022),(.121,.104,.113,.01),
  (.16,.106,.116,.006),(.193,.109,.117,.009),(.217,.106,.111,.009),
  (.251,.091,.095,.004),(.274,.059,.061,0),(.29,.001,.001,0)]


def perfil(y):
    for i in range(len(aneis)-1):
        a,b=aneis[i:i+2]
        if y<=b[0]:
            t=(y-a[0])/(b[0]-a[0])
            return [a[j]+t*(b[j]-a[j]) for j in [1,2,3]]
    return aneis[-1][1:]


def relevo(x,y):
    x=abs(x)
    def volume(cx,cy,w,h):
        return exp(-((x-cx)/w)**2-((y-cy)/h)**2)
    return (.019*volume(0,.142,.014,.046)+.033*volume(0,.097,.018,.017)
        +.011*volume(.015,.096,.008,.009)-.008*volume(.045,.149,.037,.021)
        +.008*volume(.052,.122,.03,.022)+.009*volume(0,.063,.034,.022)
        +.004*volume(0,.021,.022,.015)+.004*volume(.04,.176,.029,.013))


def zface(x,y):
    w,r,c=perfil(y)
    return c+r*sqrt(max(0,1-(x/w)**2))+relevo(x,y)


def face(u,v):
    a=tau*u
    y=.29*v
    w,r,c=perfil(y)
    x=w*sin(a)
    return (x,y,r*cos(a)+c+(relevo(x,y) if cos(a)>0 else 0))


p.grade(pele,96,68,face,True)
for lado in [-1,1]:
    # Os olhos são superfícies amendoadas com cílios em curva, não esferas.
    def olho_em(t,v):
        x=lado*(.018+.054*t)
        y=.145+.006*t+(.0097*v-.0065*(1-v))*max(0,sin(pi*t))**.77
        return x,y,zface(x,y)+.001+.004*sin(t*pi)
    olhos.grade(olho,20,6,olho_em)
    x,y=lado*.043,.148
    z=zface(x,y)+.0057
    for m,r,d in [(pupila,.0102,.0003),(iris,.0089,.001),(pupila,.0046,.002)]:
        olhos.gema(m,(x,y,z+d),(r,r*.98,.0025),14,6)
    olhos.gema(reflexo,(x-.0028,y+.004,z+.004),(.0019,.0018,.0013),8,4)
    olhos.fio(pupila,[olho_em(i/18,1) for i in range(19)]+[(lado*.082,.156,.092)],
              lambda t:.0005+.0023*sin(t*pi)**.61,6)
    olhos.fio(sombra,[olho_em(i/16,0) for i in range(17)],.00083,5)
    for j in range(4):
        x,y,z=olho_em(.76+.062*j,1)
        olhos.fio(pupila,[(x,y,z),(x+.006*lado,y+.003,z+.002)],
                  lambda t:.0012-.001*t,4)
    curva=[]
    for i in range(21):
        t=i/20
        x=lado*(.018+.065*t)
        y=.177+.007*sin(pi*t*.95)-.005*t**4
        curva.append((x,y,zface(x,y)+.001))
    p.fio(sombra,curva,lambda t:.004*(1-t**1.7)+.00031,8)
    x,y=lado*.0115,.091
    p.gema(sombra,(x,y,zface(x,y)+.0005),(.0046,.0017,.0016),10,4)
    p.gema(ouro,(lado*.095,.076,.068),(.004,.012,.006),8,6)

for lado in [-1,1]:
    def boca(u,v):
        x=(u-.5)*.068
        t=abs(x)/.034
        h=.0078*(1-t*t)*(.71+.41*sin(t*pi)) if lado>0 else .0083*(1-t*t)
        y=.0635+.00095*t + lado*(v*h+.0008)
        return (x,y,zface(x,y)+.0006+(1-t)*(.0028+.002*sin(pi*v)))
    p.grade(labio,24,5,boca)
p.fio(sombra,[(x,.064,zface(x,.064)+.0012) for x in [i*.002 for i in range(-17,18)]],.001)
# O capuz fecha atrás da cabeça e se abre sobre a gola.
p.gema(forro,(0,.134,-.058),(.169,.215,.138),40,20)
def capuz(a,t):
    ca=cos(a)
    x=.157*sin(a)*(1+.22*t+.057*cos(9*a+t*2))
    y=.123+.207*ca+.029*exp(-(a/.32)**2)-.086*t*t+.012*t*cos(5*a)
    z=.095+.089*ca-.356*t+.046*sin(t*pi)+.014*sin(a*6+t)
    return (x*(1-.36*t*t),y,z)
p.grade(cinza,88,18,lambda u,v:capuz((u-.5)*5.44,v),inverter=True)
for v,r,m in [(0,.012,forro),(.025,.0033,ouro),(.083,.0015,ouro),(.119,.006,cinza)]:
    p.fio(m,[(x,y,z+(.012 if m==ouro else 0)) for x,y,z in
             (capuz((i/88-.5)*5.44,v) for i in range(89))],r,7,(0,0,1))
for lado in [-1,1]:
    for j in range(15):
        a=lado*(.135+.132*j)
        x,y,z=capuz(a,.003)
        p.gema(ouro,(x,y,z+.012),(.003,.003,.002),6,4)
    # Mechas largas curvadas. A risca central e os fios claros seguem a testa.
    for j in range(7):
        def mecha(t):
            x=.012*j+.105*(1-exp(-6*t))+.013*sin(11*t+.67*j)-.010*j*t
            y=.291-.014*j-.435*t+.026*sin(t*4)
            z=.091+.108*t*t+.019*sin(7*t+j*.53)-.008*j
            return (x*lado,y,z)
        pts=[mecha(i/26) for i in range(27)]
        p.fio(cabelo,pts,lambda t:(.019+.009*sin(pi*t))*(1-t**3)+.0005,7,(0,0,1))
        p.fio(fio,[(x+.003*lado,y,z+.018*(1-(i/26)**3)) for i,(x,y,z) in enumerate(pts)],
              lambda t:.0024*(1-.91*t),4,(0,0,1))
    for j in range(3):
        curva=[]
        for i in range(17):
            t=i/16
            x=-.004+t*(.112+.009*j)
            y=.244-.032*t+.017*j-.071*t**3
            curva.append((x*lado,y,.121-.044*t*t))
        p.fio(cabelo,curva,.016,8)
        p.fio(fio,[(x,y,z+.015) for x,y,z in curva],.0017,4)
    for v in [0,.014]:
        p.fio(ouro,[(lado*.106*t,.273+v-.06*(1-t)**3,.143-.026*t) for t in (i/20 for i in range(21))],
              lambda t:.0035-.002*t,6)
p.gema(ouro,(0,.237,.148),(.016,.027,.006),8,6)
p.gema(iris,(0,.236,.154),(.009,.017,.004),8,6)
p.concluir()
olhos.concluir()
salvar("capuz")
