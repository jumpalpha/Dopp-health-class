# Renders the 3D pieces for Lunch Line Legends (new foods, machines, plots, props, floors) with Blender.
# Uses the helpers at the top of assets.py. Run: python3 lunch_assets.py out [names]
import os,sys
_src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'assets.py')).read().split('P=160 #')[0]
exec(_src)
R=random.uniform; PI=math.pi
FR=math.radians(16)
def front(span,z,px=440,az=.28,el=FR,h=None): return lambda n:shoot(n,px,h or px,span,(0,0,z),el,az)
def glass(col='#dff6ff'): return mat(col,.05,1,trans=.85)
def toast():
    c=mat('#b8651f',.5,.3,noise_s=9,noise_a=.2,bump=.15); f=mat('#f3c478',.55,.2,noise_s=12,noise_a=.14,bump=.25)
    def sh(k): 
        p=[(-.5,-.55),(.5,-.55),(.5,.12)]
        p+=[(.36+.24*math.cos(a),.33+.24*math.sin(a)) for a in [(-.6+i*.27) for i in range(9)]]
        p+=[(-.36-.24*math.cos(a),.33+.24*math.sin(a)) for a in [(-.6+i*.27) for i in range(9)][::-1]]
        p+=[(-.5,.12)]; return [(x*k,y*k) for x,y in p]
    extrude(sh(1),0,.3,c,.07,(PI/2,0,0),(0,0,.6)); extrude(sh(.86),0,.06,f,.03,(PI/2,0,0),(0,-.16,.6))
def popcorn():
    w=mat('#fff3cf',.5,.3,noise_s=5,noise_a=.1); y=mat('#ffc93c',.4,.5); random.seed(3)
    pts=[(0,0,.55,.44),(-.36,0,.5,.3),(.36,.02,.52,.31),(-.2,0,.86,.3),(.22,0,.88,.28),(0,0,.2,.3),(.0,.05,1.0,.24),(-.3,.1,.24,.2),(.3,.1,.24,.2)]
    for x,yy,z,r in pts: ball(x,yy,z,r,r*.85,r,w)
    for i in range(9): a=i*.7; ball(math.cos(a)*.5,-.1,.58+math.sin(a)*.46,.07,.06,.07,y)
def egg():
    m=mat('#fff0dc',.3,.8); o=ball(0,0,.62,.5,.5,.62,m)
    for v in o.data.vertices: 
        k=1-.2*max(0,v.co.z); v.co.x*=k; v.co.y*=k
    r=random.Random(2); s=mat('#d9a877',.5,.2)
    for i in range(16):
        a=r.uniform(0,6.28); z=r.uniform(-.8,.8); q=math.sqrt(1-z*z)*(1-.2*max(0,z)); ball(math.cos(a)*q*.497,math.sin(a)*q*.497,.62+z*.617,.026,.026,.026,s)
def bean():
    m=mat('#a3262f',.18,1); 
    for i in range(15):
        a=-1.15+i*.164; rr=.34+.05*math.cos(a*1.3); ball(.34-math.cos(a)*.46+.1,0,.6+math.sin(a)*.5,rr*.82,rr*.8,rr*.82,m)
    ball(.33,-.1,.6,.07,.2,.14,mat('#f3d3b0',.4,.4))
def salmon():
    b=mat('#ff7a5c',.2,1); be=mat('#ffd2bd',.3,.8); f=mat('#e34e3a',.3,.7); sc=mat('#ff9478',.25,.8)
    ball(0,0,.6,.74,.3,.42,b); ball(-.02,-.05,.47,.64,.28,.3,be)
    extrude([(0,0),(.4,.36),(.3,0),(.4,-.36)],0,.1,f,.04,(PI/2,0,0),(.62,0,.6)); extrude([(-.28,0),(.06,.32),(.28,.04)],0,.09,f,.04,(PI/2,0,0),(.06,0,.94))
    extrude([(-.12,.06),(.26,-.05),(.14,-.24)],0,.07,f,.03,(PI/2,0,-.3),(.14,-.32,.5))
def milk():
    w=mat('#f7fbff',.25,.8); b=mat('#2f8cff',.2,1); c=mat('#1c5fc0',.3,.7)
    box(0,0,.46,.78,.6,.92,w,.06); box(0,-.0,.1,.8,.62,.2,b,.05)
    extrude([(-.39,0),(.39,0),(0,.0+.36)],0,.6,w,.03,(PI/2,0,PI/2),(0,0,.9)); extrude([(-.3,0),(.3,0),(0,.36)],0,.78,b,.03,(PI/2,0,PI/2),(0,0,.925)); box(0,0,1.31,.8,.08,.18,w,.03)
    ball(.2,-.31,.17,.07,.02,.09,w)
def cheese():
    y=mat('#ffc22e',.3,.7); d=mat('#e89410',.5,.2); r=mat('#e2452f',.25,.9)
    extrude([(-.62,0),(.62,0),(.62,.34),(-.62,.86)],0,.6,y,.05,(PI/2,0,0),(0,0,.1))
    for x,z,q in ((-.44,.32,.09),(.46,.2,.08),(-.4,.74,.07),(.05,.2,.06),(.42,.39,.05)): ball(x,-.3,z,q,.012,q,d)
def blender_(col='#23c274'):
    b=mat('#f4f7fb',.2,.9); g=mat(col,.15,1); k=mat('#26323f',.4,.4); gl=glass(); y=mat('#ffd23f',.2,.9)
    cyl(0,0,.2,.5,.4,b,.1,r2=.4); cyl(0,0,.03,.53,.08,k,.03); ball(0,-.45,.22,.12,.05,.12,y); [ball(s*.24,-.4,.2,.05,.05,.05,g) for s in(-1,1)]
    cyl(0,0,.45,.33,.1,k,.03); cyl(0,0,.9,.37,.84,g,.04,r2=.48); ball(0,0,1.17,.42,.42,.09,mat('#7dffb8' if col=='#23c274' else '#ffd9e6',.3,.8))
    [cyl(0,-.0,z,.4+.11*(z-.6),.05,mat('#ffffff',.2,.9),.02) for z in(.56,1.3)]; torus(.5,0,.95,.2,.055,b,(PI/2,0,0),(1,1,1.3)); cyl(0,0,1.4,.53,.1,k,.04); cyl(0,0,1.5,.2,.12,y,.04)
    ball(-.12,-.2,1.25,.13,.13,.13,mat('#ff3f5e',.15,1)); ball(.15,-.22,1.23,.11,.11,.11,mat('#8d4dff',.15,1))
def gumball():
    r=mat('#e8203f',.15,1); s=mat('#d8dde8',.15,.8,.85); gl=glass('#ffffff'); k=mat('#3a0d1c',.4,.4)
    cyl(0,0,.06,.5,.12,r,.04); cyl(0,0,.34,.4,.5,r,.06,r2=.3); cyl(0,0,.6,.42,.1,s,.04); box(0,-.36,.32,.3,.12,.26,s,.04); cyl(0,-.45,.38,.07,.08,k,.02,(PI/2,0,0)); box(0,-.4,.12,.2,.1,.12,k,.03)
    cs=[mat(c,.12,1) for c in('#ff4f86','#ffd23f','#38bfff','#7dff6a','#ff9f1c','#b46bff')]; random.seed(6)
    for i in range(95):
        while 1:
            x,y,z=R(-.4,.4),R(-.4,.4),R(-.4,.22)
            if x*x+y*y+z*z<.15: break
        ball(x,y,1.02+z,.092,.092,.092,cs[i%6])
    ball(0,0,1.04,.52,.52,.52,gl); cyl(0,0,1.54,.3,.12,r,.04); ball(0,0,1.64,.1,.1,.1,s)
def fridge():
    w=mat('#35cfa0',.18,1); d=mat('#4fe6b6',.16,1); s=mat('#e8eef5',.15,.8,.7); k=mat('#173a34',.5,.2); y=mat('#ffd23f',.2,.9)
    box(0,0,.92,1.1,.74,1.76,w,.16); box(0,-.38,1.36,1.0,.1,.66,d,.1); box(0,-.38,.58,1.0,.1,.84,d,.1)
    box(.36,-.49,1.28,.08,.1,.34,s,.04); box(.36,-.49,.74,.08,.1,.4,s,.04); [cyl(x,0,.04,.1,.12,k,.02) for x in(-.4,.4)]
    h=mat('#ff3f5e',.15,1); ball(-.2,-.46,1.42,.13,.06,.13,h); ball(-.03,-.46,1.42,.13,.06,.13,h); o=cyl(-.115,-.46,1.28,.0,.26,h,.02,(0,0,0),32,r2=.19); o.scale=(1,.35,1)
    ball(0,0,1.86,.42,.3,.14,mat('#4fb848',.6,.2,noise_s=12,noise_a=.4,bump=.5)); [ball(x,-.18,1.96,.11,.11,.11,mat(c,.15,1)) for x,c in((-.24,'#ff3f5e'),(.02,'#ff9f1c'),(.26,'#ffd23f'))]
def vending():
    p=mat('#7a2be0',.18,1); dk=mat('#2b0d4d',.3,.6); s=mat('#d8dde8',.15,.8,.8); r=mat('#ff2f5c',.2,1,emit=.5); gl=mat('#4a2a86',.05,1)
    box(0,0,.95,1.16,.76,1.8,p,.12); box(-.14,-.37,1.0,.74,.06,1.12,dk,.04); box(-.14,-.39,1.0,.68,.04,1.06,gl,.02)
    cs=[mat(c,.15,1,emit=.25) for c in('#ff4f86','#ffd23f','#38bfff','#7dff6a','#ff9f1c','#ff5c5c')]
    for j in range(4):
        box(-.14,-.42,.5+j*.27,.66,.06,.025,s,.008)
        for i in range(4): (ball if (i+j)%2 else lambda x,y,z,a,b,c,m:box(x,y,z,a*1.7,b*1.7,c*2.1,m,.03))(-.38+i*.16,-.44,.6+j*.27,.06,.05,.075,cs[(i*2+j)%6])
    box(.42,-.39,1.24,.2,.06,.34,s,.03); [ball(.37+.1*(i%2),-.43,1.14+.09*(i//2),.028,.02,.028,r) for i in range(6)]; box(.42,-.39,.86,.16,.06,.06,dk,.02)
    box(-.02,-.39,.24,.8,.08,.22,dk,.04); box(0,-.05,1.92,1.0,.5,.2,r,.07)
    for x in(-.34,0,.34): extrude([(-.13,0),(.13,0),(0,.26)],0,.1,mat('#ffd23f',.15,1,.4),.02,(PI/2,0,0),(x,-.1,2.0))
def plot():
    w=mat('#a9692f',.5,.3,noise_s=6,noise_a=.3,bump=.2); d=mat('#4a2b17',.9,0,noise_s=14,noise_a=.4,bump=1); 
    for a in range(16): t=a/16*2*PI; box(math.cos(t)*.8,math.sin(t)*.8,.11,.12,.33,.24,w,.04,(0,0,t))
    cyl(0,0,.08,.78,.16,d,.02); g=mat('#59c83f',.35,.5); random.seed(8)
    for i in range(16):
        a=i*2.4; q=.17*math.sqrt(i); 
        for s in(-1,1): ball(math.cos(a)*q+s*.06,math.sin(a)*q,.24,.08,.04,.035,g,(0,s*-.5,a*0))
def bomb():
    ball(0,0,0,.5,.5,.5,mat('#1fa8ff',.08,1)); torus(0,0,.52,.1,.05,mat('#0d6fc0',.2,1))
def lolly():
    s=mat('#ffffff',.2,.8); cyl(0,0,.5,.05,1.0,s,.01); random.seed(1); a=mat('#ff4f9a',.12,1); b=mat('#ffe3ef',.12,1)
    cyl(0,0,1.25,.42,.18,a,.07,(PI/2,0,0)); pts=[]
    for i in range(60): t=i*.22; q=.03+t*.028; ball(math.cos(t)*q,-.09,1.25+math.sin(t)*q,.045,.03,.045,b)
def table():
    t=mat('#3aa0e8',.2,.9); s=mat('#d8dde8',.2,.7,.8); e=mat('#ffffff',.3,.5); r=mat('#ffb52e',.2,.9)
    box(0,0,.62,1.5,.62,.1,t,.04); box(0,0,.58,1.54,.66,.05,e,.02); [box(x,0,.3,.08,.5,.56,s,.02) for x in(-.5,.5)]
    for x in(-.45,0,.45): cyl(x,-.52,.34,.15,.07,r,.03); cyl(x,-.52,.17,.03,.32,s,0)
def weights():
    k=mat('#2b3350',.35,.5); r=mat('#ff4f5e',.2,.9); s=mat('#d8dde8',.15,.8,.85); cyl(0,0,.3,.045,1.5,s,.01,(0,PI/2,0))
    for x,q,m in((-.62,.22,k),(-.5,.3,r),(.5,.3,r),(.62,.22,k)): cyl(x,0,.3,q,.11,m,.03,(0,PI/2,0))
def hedge(): 
    g=[mat(c,.6,.2,noise_s=10,noise_a=.35,bump=.5) for c in('#2f9e3f','#46bf4d','#227a35')]; random.seed(5)
    for i in range(34): ball(R(-.6,.6),R(-.16,.16),R(.15,.5),.2,.2,.2,g[i%3])
    for i in range(9): 
        x,z=R(-.62,.62),R(.25,.62); [ball(x+math.cos(k*1.257)*.05,-.34,z+math.sin(k*1.257)*.05,.035,.02,.035,mat(('#fff','#ffd2e6')[i%2] if 0 else ('#ffffff','#ffb3d6')[i%2],.4,.3)) for k in range(5)]; ball(x,-.36,z,.028,.02,.028,mat('#ffc933',.3,.5))
def fl(kind):
    random.seed(4)
    def grid(a,b,n,bev,rough=.4,co=.3):
        ms=[mat(a,rough,co),mat(b,rough,co)]; s=4/n
        for i in range(-1,n+1):
            for j in range(-1,n+1): box(-2+(i+.5)*s,-2+(j+.5)*s,-.05,s*.985,s*.985,.1,ms[(i+j)%2],bev)
        box(0,0,-.1,9,9,.06,mat('#555566',.8,0),0)
    if kind=='cafe': grid('#f4f0e4','#b5dfda',4,.02,1,0)
    if kind=='night': grid('#5646a6','#48398f',4,.02,1,0)
    if kind=='gym':
        ms=[mat(c,.9,0,noise_s=3,noise_a=.12) for c in('#e0a45c','#d6964c','#e8b06c')]
        for i in range(12): 
            for j in(-1,0,1): box(-2+(i+.5)/3+0,j*2+(i*.7)%2-.5,-.05,.328,1.985,.1,ms[(i*2+j)%3],.008)
        for i in range(12):
            for j in(-2,2): box(-2+(i+.5)/3,j*2+(i*.7)%2-.5,-.05,.328,1.985,.1,ms[(i*2+(j//2)*-1)%3],.008)
    if kind=='path':
        ms=[mat(c,.6,.15,noise_s=5,noise_a=.14,bump=.2) for c in('#e9c98d','#dfba79','#f0d6a2')]
        box(0,0,-.1,9,9,.06,mat('#a97f48',.9,0),0)
        for i in range(-1,5):
            for j in range(-1,9): box(-2+i+.5+(j%2)*.5,-2+j*.5+.25,-.05,.96,.46,.1,ms[((i%4)*2+(j%8)*5)%3],.05)
for_={'toast':(toast,front(1.5,.58)),'popcorn':(popcorn,front(1.55,.6)),'egg':(egg,front(1.45,.62)),'bean':(bean,front(1.65,.6)),'salmon':(salmon,front(2.2,.62,az=-.15)),'milk':(milk,front(1.65,.7)),'cheese':(cheese,front(1.6,.55)),
 'blender':(blender_,front(1.9,.78,360,.35,math.radians(28))),'gumball':(gumball,front(1.9,.82,360,-.35,math.radians(28))),'fridge':(fridge,front(2.5,1.0,420,.4,math.radians(26))),'vending':(vending,front(2.6,1.08,420,-.4,math.radians(26))),
 'plot':(plot,front(2.0,.05,300,0,math.radians(50))),'lolly':(lolly,front(1.9,.82,260)),'table':(table,front(2.0,.4,360,.3,math.radians(35))),'weights':(weights,front(1.8,.3,300,.5,math.radians(35))),'hedge':(hedge,front(1.9,.35,340,0,math.radians(28))),'bomb':(bomb,front(1.2,.03,150))}
for k in('cafe','night','gym','path'): for_['f_'+k]=(lambda k=k:fl(k),lambda n:shoot(n,512,512,4,(0,0,0),PI/2-1e-4))
for k,(f,sh) in for_.items():
    if ONLY and k not in ONLY: continue
    reset(); bpy.context.scene.cycles.samples=40; f(); sh(k)
