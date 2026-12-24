# Palette check: CIEDE2000 distance between every pair of essence colours, for normal
# vision and simulated colour blindness (Machado 2009 matrices). Reads src/theme.js.
# Run: python3 tools/palette-check.py
import math, itertools
import re as _re
P=_re.findall(r"name: '([^']+)', hex: '(#[0-9a-f]{6})'", open(__file__.replace('tools/palette-check.py','src/theme.js')).read())
def lin(c): c/=255; return c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
def unlin(c): c=max(0,min(1,c)); return 12.92*c if c<=0.0031308 else 1.055*c**(1/2.4)-0.055
def rgb(h): return [int(h[i:i+2],16) for i in (1,3,5)]
M={'deutan':[[0.367322,0.860646,-0.227968],[0.280085,0.672501,0.047413],[-0.011820,0.042940,0.968881]],
   'protan':[[0.152286,1.052583,-0.204868],[0.114503,0.786281,0.099216],[-0.003882,-0.048116,1.051998]],
   'tritan':[[1.255528,-0.076749,-0.178779],[-0.078411,0.930809,0.147602],[0.004733,0.691367,0.303900]]}
def sim(h,k):
    l=[lin(c) for c in rgb(h)]
    if k: l=[sum(M[k][i][j]*l[j] for j in range(3)) for i in range(3)]
    return l
def lab(l):
    l=[max(0,min(1,x)) for x in l]
    X=0.4124*l[0]+0.3576*l[1]+0.1805*l[2];Y=0.2126*l[0]+0.7152*l[1]+0.0722*l[2];Z=0.0193*l[0]+0.1192*l[1]+0.9505*l[2]
    f=lambda t: t**(1/3) if t>0.008856 else 7.787*t+16/116
    fx,fy,fz=f(X/0.95047),f(Y),f(Z/1.08883)
    return (116*fy-16,500*(fx-fy),200*(fy-fz))
def de(a,b):  # CIEDE2000
    L1,a1,b1=a;L2,a2,b2=b
    C1=math.hypot(a1,b1);C2=math.hypot(a2,b2);Cb=(C1+C2)/2
    G=0.5*(1-math.sqrt(Cb**7/(Cb**7+25**7)))
    a1p,a2p=a1*(1+G),a2*(1+G);C1p,C2p=math.hypot(a1p,b1),math.hypot(a2p,b2)
    h1=math.degrees(math.atan2(b1,a1p))%360;h2=math.degrees(math.atan2(b2,a2p))%360
    dL=L2-L1;dC=C2p-C1p
    dh=0 if C1p*C2p==0 else (h2-h1 if abs(h2-h1)<=180 else h2-h1-360 if h2>h1 else h2-h1+360)
    dH=2*math.sqrt(C1p*C2p)*math.sin(math.radians(dh/2))
    Lb=(L1+L2)/2;Cbp=(C1p+C2p)/2
    hb=(h1+h2)/2 if abs(h1-h2)<=180 else (h1+h2+360)/2 if h1+h2<360 else (h1+h2-360)/2
    if C1p*C2p==0: hb=h1+h2
    T=1-0.17*math.cos(math.radians(hb-30))+0.24*math.cos(math.radians(2*hb))+0.32*math.cos(math.radians(3*hb+6))-0.2*math.cos(math.radians(4*hb-63))
    SL=1+0.015*(Lb-50)**2/math.sqrt(20+(Lb-50)**2);SC=1+0.045*Cbp;SH=1+0.015*Cbp*T
    RT=-2*math.sqrt(Cbp**7/(Cbp**7+25**7))*math.sin(math.radians(60*math.exp(-((hb-275)/25)**2)))
    return math.sqrt((dL/SL)**2+(dC/SC)**2+(dH/SH)**2+RT*(dC/SC)*(dH/SH))
import sys
CLASH=[]
if sys.argv[1:]==['recipes']: # the ingredients of the Signature Recipes, without the pairs that never share a board
    import re,pathlib
    src=(pathlib.Path(__file__).parent.parent/'src/recipes.js').read_text()
    P=re.findall(r"(\w+): '(#\w{6})'",src.split('export const LIQUID = {')[1].split('};')[0])
    CLASH=[set(x) for x in re.findall(r"\['(\w+)', '(\w+)'\]",src.split('export const CLASH = ')[1].split(';')[0])]
n=int(sys.argv[1]) if sys.argv[1:] and sys.argv[1].isdigit() else len(P) if CLASH else 12
for k in [None,'deutan','protan','tritan']:
    L=[(nm,lab(sim(h,k))) for nm,h in P[:n]]
    pairs=sorted(((de(a[1],b[1]),a[0],b[0]) for a,b in itertools.combinations(L,2) if {a[0],b[0]} not in CLASH))
    print(k or 'normal', ' '.join(f'{d:.1f}:{x}/{y}' for d,x,y in pairs[:5]))
