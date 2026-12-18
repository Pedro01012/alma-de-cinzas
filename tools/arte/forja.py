"""Na raiz do repositório, execute blender -b -t 2 --python tools/arte/forja.py."""
import sys
from pathlib import Path
from math import sin, cos, pi, tau
sys.path.insert(0, str(Path(__file__).resolve().parent))
from oficina import Peca, limpar, material, salvar

limpar()
aco = material("Aço temperado", "74859a", .76, .34)
azul = material("Aço azulado", "30435d", .69, .39)
ouro = material("Latão brunido", "edb65a", .77, .26)
luz = material("Fio de ouro", "ffe39a", .66, .21)
fresta = material("Frestas", "0d0c15", .07, .69)
rubis = material("Granada", "aa1934", .23, .21, .16)
penas = [material("Pluma "+str(i), cor, 0, .66) for i,cor in enumerate(["7e0c25","af1936","df343a"])]
p = Peca("Elmo de Aldren")
p.perfil(azul,[(-.022,.129,.136),(-.011,.13,.137),(.05,.119,.13),
              (.137,.122,.13),(.187,.121,.13),(.219,.112,.115),(.25,.093,.098),
              (.28,.054,.052),(.295,.001,.001)],64)
p.anel(ouro,-.015,.13,.005,64,.138)
p.anel(luz,.002,.127,.0018,64,.136)

# O bojo tem gomos que convergem na crista. A aba protege o vão da viseira.
def calota(a,t):
    k=t*pi*.5
    r=.136*cos(k)*(1+.022*sin(12*a)**2)
    return (sin(a)*r,.173+.127*sin(k)-.016*cos(a)*cos(k),cos(a)*r*1.08)

p.grade(aco,96,13,lambda u,v:calota(tau*u,v*.997),True)
for i in range(12):
    p.fio(ouro if i%3==0 else azul,[calota(i*tau/12,j/20) for j in range(20)],.0023,5)
p.fio(ouro,[calota(i*tau/80,0) for i in range(81)],.0065,8)
p.fio(luz,[calota(i*tau/80,.059) for i in range(81)],.0018,5)


def viseira(a,t):
    # Frente em bico e fenda de visão sob a aba.
    frente=max(0,cos(a))
    r=.129+t*.013
    return (sin(a)*r,.001+.134*t-(.021-.008*t)*frente+.011*t*abs(sin(2*a)),
            r*cos(a)+(.021+.041*sin(2.59*t))*frente**6)

p.grade(fresta,56,4,lambda u,v:(.133*sin((u-.5)*3.25),.11+.051*v,
                                 .144*cos((u-.5)*3.25)))
p.grade(aco,76,10,lambda u,v:viseira((u-.5)*3.59,v))
for t,r in [(0,.004),(.057,.0016),(.955,.0015),(1,.0047)]:
    p.fio(ouro,[viseira((i/70-.5)*3.59,t) for i in range(71)],r)
p.fio(ouro,[viseira(0,j/16) for j in range(17)]+[(0,.162,.161),(0,.183,.145)],.005)
for s in [-1,1]:
    for i in range(6):
        a=.18+i*.121
        p.fio(fresta,[viseira(s*(a-.087*j/9),.215+j/9*(.51-i*.043)) for j in range(10)],
              lambda t:.0041*(.37+.63*sin(t*pi)**.25),7)
    for i in range(7):
        a=(i+.64)*.366
        p.gema(ouro,calota(s*a,.127),(.0042,.0042,.0042),8,4)
    p.gema(ouro,(s*.134,.143,.006),(.018,.034,.034),20)
    p.gema(azul,(s*.147,.143,.006),(.009,.025,.025),16)
    p.gema(luz,(s*.155,.143,.006),(.004,.009,.009),12)
    # Galhada de metal aplicada na testa.
    for angulos in [[(.045,.15),(.18,.205),(.37,.236),(.54,.324),(.55,.52)],
                    [(.28,.225),(.241,.315),(.27,.395)],[(.49,.31),(.69,.29),(.85,.365)]]:
        p.fio(ouro,[calota(s*a,t) for a,t in angulos],lambda t:.0056*(1-.83*t),8)
p.gema(ouro,(0,.186,.148),(.017,.027,.009),10)
p.gema(rubis,(0,.186,.155),(.011,.019,.007),8)
p.perfil(ouro,[(.282,.038),(.304,.034),(.318,.019),(.341,.032),(.349,.031)],32,(0,0,-.023))
# Plumas curvas com uma nervura, borda irregular e ponta dividida.
for i in range(17):
    a=(i%5-2)*.023
    altura=.11+.041*sin(i*2.71)
    comprimento=.312+.128*sin(i*1.754)
    def pena(u,t):
        lado=(2*u-1)*(.001+sin(pi*t))**.61
        curva=altura*4*t*(1-t)-(.05+.017*(i%6))*t*t
        rasgo=1-.17*abs(sin(37*t+i))**10
        return (a*t+lado*.037*rasgo+.013*sin(7*t+i)*t,
                .329+curva+.022*lado*sin(i+.24)-.013*abs(lado),-.021-comprimento*t+.1*t*(1-t))
    p.grade(penas[i%3],4,27,pena)
    p.fio(penas[(i+1)%3],[pena(.5,j/20) for j in range(21)],lambda t:.002*(1.01-t),4)
p.concluir()
salvar("elmo")

# Peitoral abaulado. A nervura central corre até a ponta sobre a cintura.
p = Peca("Peitoral")
veludo = material("Veludo azul", "182b50", .06, .83)
p.perfil(azul,[(.018,.162,.126),(.134,.175,.14),(.328,.228,.154),
              (.477,.24,.16),(.54,.211,.122),(.6,.122,.108)],56)
for i in range(3):
    y=.021+.057*i
    def abdominal(a,t):
        largura=.171+.008*i+.009*(1-t)
        return (largura*sin(a),y+.088*t-.018*cos(a),largura*.856*cos(a))
    p.grade(aco,48,3,lambda u,v:abdominal(u*tau,v),True)
    p.fio(ouro if i==0 else azul,[abdominal(j*tau/48,0) for j in range(49)],.0045)

def peito(a,t):
    raio=.182+.082*sin(t*2.59)
    h=.204+.332*t+(.055-.071*t)*abs(sin(a))-.063*cos(a)*(1-t)
    z=(.177+.038*sin(t*pi))*cos(a)+.019*max(0,cos(a))**42
    return (raio*sin(a),h,z)
p.grade(aco,88,21,lambda u,v:peito((u-.5)*3.54,v))
for v in [0,.032,.94,1]:
    p.fio(ouro if v in (0,1) else azul,[peito((i/76-.5)*3.54,v) for i in range(77)],.006 if v in (0,1) else .002)
for s in [-1,1]:
    for j in range(5):
        inicio=.14+.089*j
        p.fio(azul,[peito(s*(inicio+.74*t*t),.071+.74*t) for t in (i/24 for i in range(25))],
              lambda t:.003*(.3+sin(t*pi)))
    # Ramos do brasão em relevo, aplicados à curvatura do peitoral.
    for chave in [[(.02,.397),(.18,.486),(.266,.584),(.245,.691),(.344,.812)],
                  [(.252,.622),(.39,.656),(.502,.731),(.54,.857)],
                  [(.26,.588),(.189,.697),(.123,.755),(.14,.839)],
                  [(.164,.485),(.38,.545),(.679,.734)]]:
        p.fio(ouro,[peito(s*a,t) for a,t in chave],lambda t:.0077*(1-.84*t),8)
    for j in range(8):
        p.gema(luz,peito(s*(.08+j*.139),.072),(.004,.004,.004),7,4)
    p.gema(ouro,peito(s*.76,.831),(.044,.044,.023),16)
    p.gema(azul,peito(s*.76,.831),(.035,.035,.028),16)
    p.gema(luz,peito(s*.76,.831),(.019,.019,.035),12)
p.fio(ouro,[peito(0,j/23) for j in range(24)],.005)
p.gema(ouro,peito(0,.473),(.036,.061,.017),8)
p.gema(rubis,peito(0,.473),(.023,.043,.022),8)
# Gola alta e dobras de tecido por cima da borda do gorjal.
for i in range(4):
    def gola(a,t):
        r=.182-i*.012+.012*sin(t*pi)+.005*sin(a*14+i*2)
        return (r*sin(a),.521+.019*i+.044*t+.023*sin(2*a+i*.4)-.016*cos(a),r*.87*cos(a))
    p.grade(veludo,60,7,lambda u,v:gola(u*tau,v),True)
    if i==1:
        p.fio(ouro,[gola(tau*j/64,.26) for j in range(65)],.002)
salvar("peitoral",p.concluir())

# O vão inferior aloja o braço. As escamas se sobrepõem na direção do pulso.
p=Peca("Ombreira")
p.perfil(veludo,[(-.307,.055),(-.26,.069),(-.085,.087),(.031,.088)],24)
p.perfil(azul,[(-.262,.064),(-.247,.077),(-.141,.082),(-.122,.07)],32)
p.anel(ouro,-.248,.076,.0035)
for i in range(4):
    def lamina(a,t):
        r=(.171-.0135*i)*(1-.17*t*t)
        return (r*sin(a),.008-i*.056+.094*t-.026*cos(a*2)-.018*abs(cos(a))**10,r*cos(a))
    p.grade(aco if i!=1 else azul,56,7,lambda u,v:lamina(tau*u,v),True)
    p.fio(ouro,[lamina(j*tau/64,0) for j in range(65)],.004,6)
    p.fio(azul if i!=1 else luz,[lamina(j*tau/64,.091) for j in range(65)],.0023,5)
    for j in range(12):
        p.gema(ouro,lamina(j*tau/12,.235),(.0048,.0048,.0048),7,4)
p.perfil(aco,[(.024,.154),(.067,.162),(.101,.151),(.13,.127),(.151,.083),(.162,.018),(.163,.001)],48)
p.anel(ouro,.104,.152,.005)
for i in range(10):
    a=i*tau/10
    p.fio(ouro,[(sin(a)*r,h,cos(a)*r) for h,r in [(.16,.019),(.152,.083),(.131,.127),(.105,.15)]],.0025)
p.gema(ouro,(0,.159,0),(.036,.012,.036),12)
salvar("ombreira",p.concluir())
