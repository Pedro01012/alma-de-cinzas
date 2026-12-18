"""Ampulheta de A Morte. Vidro, areia e estrutura já saem em escala de jogo."""
from math import sin, cos, pi, tau
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from oficina import Peca,limpar,material,salvar

limpar()
ouro=material('Latão antigo','dd9644',.79,.26)
borda=material('Filigrana','ffd480',.7,.22)
ferro=material('Pátina','453544',.65,.36)
esmalte=material('Esmalte','151733',.36,.22)
areia=material('Areia','ffb23c',.06,.61,2.2)
lume=material('Grão de luz','ffed93',.07,.45,4.2)
gema=material('Ametista','754a96',.24,.21,.19)
vidro=material('Cristal','b8deef',.22,.1,0,.16)
p=Peca("Ampulheta")
for s in [-1,1]:
    secoes=[(.173,.092),(.178,.113),(.184,.125),(.189,.139),(.194,.137),(.197,.121),
            (.211,.121),(.213,.137),(.218,.137),(.223,.112),(.226,.102),(.226,.001)]
    if s<0:secoes.reverse()
    p.perfil(ferro,[(s*y,r) for y,r in secoes])
    for y,r,f in [(.175,.092,.005),(.191,.138,.005),(.216,.137,.004),(.225,.091,.002)]:
        p.anel(ouro,s*y,r,f)
    p.anel(borda,s*.202,.123,.0028)
    for i in range(20):
        a=i*tau/20
        p.gema(ouro,(.124*sin(a),s*.203,.124*cos(a)),(.006,.009,.006),6,4)
    for i in range(6):
        a=i*tau/6
        p.gema(gema,(.047*sin(a),s*.226,.047*cos(a)),(.006,.003,.006),7,4)

# Colunas torsas e arcos vazados em vez de barras cilíndricas.
for i in range(3):
    a=i*tau/3+.68
    x,z=.119*sin(a),.119*cos(a)
    p.perfil(esmalte,[(-.17,.013),(-.141,.009),(0,.007),(.141,.009),(.17,.013)],14,(x,0,z))
    for j in range(2):
        p.fio(borda,[(x+.009*cos(t*4*tau+j*pi),-.148+t*.296,z+.009*sin(t*4*tau+j*pi))
                      for t in (k/56 for k in range(57))],.0024,5)
    for s in [-1,1]:
        p.gema(ouro,(x,s*.169,z),(.018,.031,.018),12,7)
        p.gema(ouro,(x,s*.136,z),(.014,.012,.014),10,5)
        for d in [-1,1]:
            p.fio(ouro,[(.119*sin(a+d*t**1.62*.98),s*(.111+.073*(1-(1-t)**2)),.119*cos(a+d*t**1.62*.98))
                for t in (k/15 for k in range(16))],lambda t:.0045-.002*t,6)
    p.gema(ouro,(x,0,z),(.016,.032,.016),10)
    p.gema(gema,(x*1.086,0,z*1.086),(.011,.021,.011),10)
for y in [-.011,.011]:
    p.anel(ouro,y,.019,.003,24)
p.perfil(vidro,[(-.179,.053),(-.17,.079),(-.148,.092),(-.127,.096),(-.099,.091),(-.062,.065),
    (-.028,.028),(-.012,.014),(.012,.014),(.028,.028),(.062,.065),(.099,.091),(.127,.096),
    (.148,.092),(.17,.079),(.179,.053)],48)
p.perfil(areia,[(.008,.005),(.033,.024),(.089,.076),(.108,.086),(.108,.001)],36)
p.perfil(areia,[(-.174,.072),(-.153,.082),(-.142,.084),(-.099,.008)],36)
p.fio(lume,[(0,-.113,0),(0,.042,0)],.0017)
for i in range(23):
    p.gema(lume,(.004*sin(i*7),-.007*i+.013,.005*cos(i*11)),(.0014,.002,.0014),6,3)
p.concluir()
salvar("ampulheta")
