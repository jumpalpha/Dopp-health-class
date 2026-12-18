# Renders Sprite Brawl's glossy 3D pieces (walls, crates, bushes, gems, gloves, shoes) with Blender.
import bpy, math, random, sys, os
from mathutils import Vector, Euler, noise
OUT=sys.argv[1]; ONLY=sys.argv[2].split(',') if len(sys.argv)>2 else None
EL=math.radians(55); DS=1/math.sin(EL)
def hexc(h):
    h=h.lstrip('#'); v=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return [(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for c in v]+[1]
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=56; s.cycles.use_denoising=True
    s.render.film_transparent=True; s.view_settings.view_transform='Standard'; s.cycles.max_bounces=6
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; n=w.node_tree.nodes; bg=n.get('Background') or n.new('ShaderNodeBackground'); bg.inputs[0].default_value=(.8,.8,.92,1); bg.inputs[1].default_value=.62
    def area(loc,sz,e,col=(1,1,1)):
        l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=sz; l.color=col; o=bpy.data.objects.new('a',l); s.collection.objects.link(o); o.location=loc; o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area((-3,-2.5,6),2.2,330,(1,.96,.88)); area((4,-3,2.5),2,80,(.75,.85,1)); area((1,5,3),3,120,(1,.85,.95))
def mat(col,rough=.28,coat=.6,metal=0,emit=0,noise_s=0,noise_a=.25,bump=0,trans=0):
    m=bpy.data.materials.new('m'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=hexc(col); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08
    if emit: b.inputs['Emission Color'].default_value=hexc(col); b.inputs['Emission Strength'].default_value=emit
    if trans: b.inputs['Transmission Weight'].default_value=trans
    if noise_s:
        t=nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=noise_s; t.inputs['Detail'].default_value=6
        tc=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'],t.inputs['Vector'])
        r=nt.nodes.new('ShaderNodeValToRGB'); c=hexc(col); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.7
        r.color_ramp.elements[0].color=[x*(1-noise_a) for x in c[:3]]+[1]; r.color_ramp.elements[1].color=[min(1,x*(1+noise_a)) for x in c[:3]]+[1]
        nt.links.new(t.outputs['Fac'] if 'Fac' in t.outputs else t.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Base Color'])
        if bump:
            bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.05; nt.links.new(t.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
    return m
def fin(o,m,bev=0,sub=0,smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if bev: x=o.modifiers.new('b','BEVEL'); x.width=bev; x.segments=5; x.limit_method='ANGLE'
    if sub: x=o.modifiers.new('s','SUBSURF'); x.levels=x.render_levels=sub
    if smooth: o.data.shade_smooth()
    return o
def box(x,y,z,sx,sy,sz,m,bev=.05,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.rotation_euler=rot; return fin(o,m,bev)
def ball(x,y,z,sx,sy,sz,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1,segments=48,ring_count=24,location=(x,y,z)); o=bpy.context.object; o.scale=(sx,sy,sz); o.rotation_euler=rot; return fin(o,m)
def cyl(x,y,z,r,h,m,bev=.03,rot=(0,0,0),v=48,r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,vertices=v,location=(x,y,z))
    else: bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r2,depth=h,vertices=v,location=(x,y,z))
    o=bpy.context.object; o.rotation_euler=rot; return fin(o,m,bev)
def torus(x,y,z,R,r,m,rot=(0,0,0),sc=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=64,minor_segments=20,location=(x,y,z)); o=bpy.context.object; o.rotation_euler=rot; o.scale=sc; return fin(o,m)
def extrude(pts,z,h,m,bev=.03,rot=(0,0,0),loc=(0,0,0)):
    n=len(pts); me=bpy.data.meshes.new('e'); V=[(x,y,-h/2) for x,y in pts]+[(x,y,h/2) for x,y in pts]
    me.from_pydata(V,[],[list(range(n))[::-1],list(range(n,2*n))]+[[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)]); o=bpy.data.objects.new('e',me); bpy.context.scene.collection.objects.link(o); o.location=(loc[0],loc[1],loc[2]+z); o.rotation_euler=rot; bpy.context.view_layer.objects.active=o
    fin(o,m,bev); return o
def shoot(name,w,h,span,target=(0,0,0),el=EL,az=0):
    s=bpy.context.scene; cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=span; o=bpy.data.objects.new('c',cam); s.collection.objects.link(o); s.camera=o
    d=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); o.location=Vector(target)+d*20; o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    cam.sensor_fit='HORIZONTAL'; s.render.resolution_x=w; s.render.resolution_y=h; s.render.filepath=os.path.join(OUT,name+'.png'); bpy.ops.render.render(write_still=True); print('done',name,flush=True)
P=160 # pixels per tile
# wall sprite: one tile wide, rise RZ above the ground. Framed 1.1 x 1.5 tiles, tile centre at the middle of the lower part.
RZ=.62
def wall_shot(name): shoot(name,int(P*1.1),int(P*1.5),1.1,target=(0,0,RZ*.5-.02))
def choco(v):
    c=mat('#5e2a12',.4,.3); c2=mat('#74381a',.34,.4); f=mat('#e9a755',.45,.2,noise_s=8,noise_a=.2); pk=mat('#ff7fb2',.2,.9)
    box(0,0,RZ/2-.04,.99,.99*DS,RZ-.08,c,.07)
    if v==0:
        for i in (-1,1):
            for j in (-1,1): box(i*.235,j*.235*DS,RZ-.06,.40,.40*DS,.14,c2,.055)
    elif v==1:
        box(0,0,RZ-.05,.96,.96*DS,.06,f,.03)
        for i in range(4): box(-.36+i*.24,0,RZ,.075,.95*DS,.1,f,.03); box(0,(-.36+i*.24)*DS,RZ-.008,.95,.075*DS,.1,f,.03)
    else:
        box(0,0,RZ-.03,.97,.97*DS,.14,pk,.065)
        for i,x in enumerate((-.36,-.12,.14,.36)): ball(x,-.5*DS+.01,RZ-.13-.07*(i%2),.1,.07,.17,pk)
        cs=['#ffd23f','#38bfff','#7dff6a','#ffffff','#a76bff']
        random.seed(4)
        for i in range(11): o=cyl(random.uniform(-.38,.38),random.uniform(-.38,.38)*DS,RZ+.05,.022,.11,mat(cs[i%5],.25,.8),.015,(math.pi/2,0,random.uniform(0,3)))
def stone(v):
    random.seed(v+3); g=mat('#8f86c9',.6,.1,noise_s=5,noise_a=.28,bump=.35); g2=mat('#a69de0',.55,.15,noise_s=6,noise_a=.25,bump=.35); ms=mat('#4fb848',.7,0,noise_s=14,noise_a=.45,bump=.8)
    box(0,0,RZ/2-.05,.95,.95*DS,RZ-.1,mat('#4d4580',.8,0),.03)
    cells=[(-.25,-.25,.5,.5),(.25,-.25,.5,.5),(0,.25,1,.5)] if v==0 else [(0,-.25,1,.5),(-.18,.25,.64,.5),(.32,.25,.36,.5)]
    for x,y,w,d in cells: box(x,y*DS,RZ/2+random.uniform(-.01,.03),w-.02,(d-.02)*DS,RZ,random.choice((g,g2)),.075)
    if v==1:
        for i in range(16): a=random.uniform(0,6.28); ball(-.25+math.cos(a)*random.uniform(0,.24),(.28+math.sin(a)*random.uniform(0,.18))*DS,RZ+.01,.11,.11,.05,ms)
    for i in range(5): ball(random.uniform(-.45,.45),-.5*DS,random.uniform(.02,.1),.09,.05,.07,ms)
def pool(v):
    w=mat('#dceaf2',.2,.6); b=mat('#19b5d8',.12,1); y=mat('#ffd23f',.2,1)
    box(0,0,RZ/2-.05,.99,.99*DS,RZ-.1,b if v else mat('#0f93c4',.12,1),.06); box(0,0,RZ-.04,.99,.99*DS,.14,w,.06)
    if v: torus(0,0,RZ+.07,.25,.085,mat('#ff5c6e',.2,1),sc=(1,DS,1)); [torus(0,0,RZ+.07,.25,.088,w,sc=(1,DS,1)) for _ in ()]
    else: box(0,0,RZ+.03,.72,.72*DS,.05,mat('#7fdcf0',.1,1),.03)
    for i in (-.25,.25): box(i,-.5*DS,.2,.4,.04,.2,w if v==0 else y,.02)
def wood(v):
    a=mat('#b9733a',.5,.25,noise_s=7,noise_a=.3,bump=.2); b=mat('#8a4f24',.5,.25,noise_s=7,noise_a=.3,bump=.2); me=mat('#ffd23f',.25,.5,.6)
    if v==0:
        box(0,0,RZ/2-.04,.93,.93*DS,RZ-.08,b,.03)
        for i in range(4): box(-.345+i*.23,0,RZ-.06,.21,.9*DS,.1,a,.025)
        for s in (-1,1): box(s*.43,0,RZ-.02,.13,.99*DS,.13,b,.03); box(0,s*.43*DS,RZ-.03,.985,.13*DS,.13,b,.03); box(s*.43,-.485*DS,RZ/2-.04,.13,.05,RZ-.1,a,.02)
        box(0,-.485*DS,.1,.8,.04,.14,a,.02)
        for i in (-1,1):
            for j in (-1,1): ball(i*.43,j*.43*DS,RZ+.05,.035,.035,.025,me)
    else:
        h=mat('#e8b73c',.7,0,noise_s=22,noise_a=.45,bump=1); r=mat('#c43c3c',.5,.3)
        box(0,0,RZ/2,.97,.97*DS,RZ,h,.11)
        for s in (-.24,.24): box(s,0,RZ/2,.07,1.0*DS,RZ+.035,r,.11)
        random.seed(2)
        for i in range(70): o=cyl(random.uniform(-.46,.46),random.uniform(-.46,.46)*DS,RZ+random.uniform(-.01,.02),.008,random.uniform(.12,.26),h,0,(math.pi/2+random.uniform(-.25,.25),0,random.uniform(0,3.14)),8)
BOLT=[(.06,.42),(-.26,-.06),(-.03,-.06),(-.1,-.42),(.26,.1),(.02,.1)]
def crate():
    a=mat('#23965a',.3,.7); b=mat('#e8f0f8',.25,.6,.55); g=mat('#ffe14a',.2,.8,emit=.7)
    box(0,0,.36,.84,.84*DS,.7,a,.05)
    for i in (-1,1):
        box(i*.39,0,.71,.14,.9*DS,.09,b,.03); box(0,i*.39*DS,.705,.9,.14*DS,.09,b,.03)
        box(i*.39,-.42*DS,.36,.14,.07,.74,b,.03)
    box(0,-.415*DS,.06,.9,.07,.12,b,.03)
    extrude([(x*.75,y*.75*DS) for x,y in BOLT],.76,.1,g,.02)
def bush(v):
    random.seed(11+v); cols=[mat(c,.38,.45) for c in ('#2f9e3f','#46bf4d','#227a35','#63d45a')]
    blobs=[(0,0,.34,.42),(-.3,.1,.2,.3),(.3,.08,.22,.31),(-.16,-.28,.17,.28),(.19,-.27,.17,.28),(0,.32,.24,.3)]
    me=bpy.data.meshes.new('leaf'); vs=[];fs=[]; N=7
    for i in range(N+1):
        t=i/N; w=math.sin(math.pi*t**.75)*.36; 
        for j,s in enumerate((-1,-.5,0,.5,1)): vs.append((s*w,t-.3,.16*abs(s)*w*2-.28*t*t+.1))
    for i in range(N):
        for j in range(4): k=i*5+j; fs.append((k,k+1,k+6,k+5))
    me.from_pydata(vs,[],fs); me.shade_smooth(); ms=[]
    for m in cols: q=me.copy(); q.materials.append(m); ms.append(q)
    dk=mat('#14532a',.9,0)
    for x,y,z,r in blobs: ball(x,y*DS,z,r*.82,r*.82*DS,r*.82,dk)
    for x,y,z,r in blobs:
        for i in range(int(330*r)):
            n=Vector((random.gauss(0,1),random.gauss(0,1),random.gauss(.35,1))).normalized()
            if n.z<-.25: continue
            p=Vector((x,y*DS,z))+Vector((n.x,n.y*DS,n.z))*r*.88
            up=n.z*.6+random.uniform(-.2,.4); o=bpy.data.objects.new('l',ms[3 if up>.62 else 1 if up>.3 else 0 if up>-.05 else 2]); bpy.context.scene.collection.objects.link(o); o.location=p
            q=n.to_track_quat('Z','Y'); o.rotation_euler=(q @ Euler((random.uniform(-.2,.5),random.uniform(-.3,.3),random.uniform(0,6.28))).to_quaternion()).to_euler(); sc=random.uniform(.17,.25); o.scale=(sc,sc,sc)
    if v==1:
        b=mat('#ff3f6e',.15,1)
        for i in range(9): a=i*2.4; r=.12+.05*i; ball(math.cos(a)*r,math.sin(a)*r*DS-.05,.72-.6*r,.058,.058,.058,b)
    if v==2:
        w=mat('#ffffff',.4,.3); y=mat('#ffc933',.3,.5)
        for i in range(4):
            a=i*1.7+.4; r=.16+.08*i; X,Y,Z=math.cos(a)*r,math.sin(a)*r*DS-.06,.79-.62*r
            for k in range(6): ball(X+math.cos(k*1.047)*.062,Y+math.sin(k*1.047)*.062,Z,.042,.042,.02,w)
            ball(X,Y,Z+.015,.036,.036,.028,y)
def gem(col):
    m=mat(col,.08,1,emit=.5); s=8; V=[];F=[]
    for r,y in ((.30,.30),(.46,.10)): V+= [(math.cos(i/s*6.2832+.39*(r>.4))*r,math.sin(i/s*6.2832+.39*(r>.4))*r*.62,y) for i in range(s)]
    V+=[(0,0,-.5)]; F.append(list(range(s)))
    for i in range(s): a,b=i,(i+1)%s; F+= [[a,s+a,b],[b,s+a,s+b],[s+a,16,s+b]]
    me=bpy.data.meshes.new('g'); me.from_pydata(V,[],F); me.update(); o=bpy.data.objects.new('g',me); bpy.context.scene.collection.objects.link(o); fin(o,m,.012,0,False)
def cube():
    m=mat('#22d877',.1,1,emit=.35); box(0,0,0,.66,.66,.66,m,.12,(0,0,.5)); extrude([(x*.62,y*.62) for x,y in BOLT],.34,.06,mat('#ffffff',.2,1,emit=1),.015,(0,0,.1))
def glove(col,dk):
    m=mat(col,.2,1); w=mat('#ffffff',.3,.6); d=mat(dk,.3,.6); g=mat('#ffd23f',.2,.9)
    mb=bpy.data.metaballs.new('mb'); mb.resolution=.035; mb.render_resolution=.03; o=bpy.data.objects.new('mb',mb); bpy.context.scene.collection.objects.link(o)
    for x,y,z,r in ((.2,0,.1,.62),(.36,0,-.02,.56),(.02,0,.04,.56),(.3,0,.2,.5),(-.2,0,0,.42)): e=mb.elements.new(); e.co=(x,y,z); e.radius=r
    mb.threshold=.5; mb.materials.append(m)
    mb2=bpy.data.metaballs.new('th'); mb2.resolution=.03; mb2.render_resolution=.025; o2=bpy.data.objects.new('th',mb2); bpy.context.scene.collection.objects.link(o2)
    for x,y,z,r in ((-.04,-.36,.2,.26),(.1,-.4,.24,.26),(.23,-.42,.22,.24)): e=mb2.elements.new(); e.co=(x,y,z); e.radius=r
    mb2.threshold=.4; mb2.materials.append(m)
    cyl(-.46,0,0,.3,.3,w,.07,(0,math.pi/2,0)); torus(-.46,0,0,.3,.035,d,(0,math.pi/2,0)); torus(-.6,0,0,.27,.05,g,(0,math.pi/2,0))
def shoe(col):
    m=mat(col,.22,.9); w=mat('#ffffff',.3,.6); 
    ball(.1,0,.16,.36,.24,.2,m); ball(-.13,0,.22,.22,.21,.22,m); box(.04,0,.02,.82,.48,.13,w,.065); cyl(-.16,0,.4,.16,.1,w,.04); ball(.34,0,.12,.15,.2,.13,w)
    for i in range(3): box(.08+i*.09,0,.345-.03*i,.035,.24,.03,w,.012,(0,.25,0))
def mine():
    s=[mat(c,.5,.2,noise_s=6,noise_a=.25,bump=.3) for c in ('#8a6a4a','#a98560','#73553a')]; g=mat('#ffd23f',.2,.8,.5); gl=mat('#5a1fb8',.2,.6,emit=.7)
    random.seed(5); 
    for i in range(14): a=i/14*6.2832; box(math.cos(a)*.76,math.sin(a)*.76*DS,.11,.3,.33,.3+random.uniform(-.04,.05),s[i%3],.07,(0,0,a+1.57))
    torus(0,0,.2,.58,.05,g,sc=(1,DS,1)); cyl(0,0,.02,.58,.06,gl,0).scale=(1,DS,1)
    for i in range(6):
        a=i*1.05+.3; r=.3+.12*(i%2); x=cyl(math.cos(a)*r,math.sin(a)*r*DS,.14,.1,.36+.1*(i%3),mat(('#a24dff','#cf8bff')[i%2],.08,1,emit=.35),.01,(math.sin(a)*-.4,math.cos(a)*.4,0),6,.0)
def cap():
    m=mat('#4a2fa8',.45,.3); w=mat('#ffffff',.7,.1,noise_s=20,noise_a=.1,bump=.6); st=mat('#ffd23f',.2,.8,emit=.2)
    pts=[(-.0,0,.0,.5),(.0,0,.12,.47),(.02,0,.26,.4),(.07,0,.4,.32),(.16,0,.52,.25),(.28,0,.6,.19),(.4,0,.62,.14),(.5,0,.57,.1)]
    for (a,b) in zip(pts,pts[1:]):
        for k in range(8): t=k/8; ball(*[a[i]+(b[i]-a[i])*t for i in range(3)],*( [a[3]+(b[3]-a[3])*t]*3 if a[3]<.45 else [a[3]+(b[3]-a[3])*t]*2+[.12]),m)
    torus(0,0,-.03,.47,.095,w); ball(.56,0,.48,.14,.14,.14,w)
    def starp(R): return [(math.cos(math.pi/2+i*math.pi/5)*(R if i%2==0 else R*.45),math.sin(math.pi/2+i*math.pi/5)*(R if i%2==0 else R*.45)) for i in range(10)]
    extrude(starp(.1),0,.03,st,.006,(1.3,0,-.35),(-.16,-.42,.2)); extrude(starp(.075),0,.03,st,.006,(1.2,0,.3),(.16,-.36,.29))
def band():
    w=mat('#ffffff',.6,.1); r=mat('#2f7bff',.5,.2); torus(0,0,0,.8,.1,w,sc=(1,.6,1.0)); torus(0,0,0,.8,.104,r,sc=(1,.6,.42))
def wrap(f,x,y,pad=.4):
    for dx in (-4,0,4):
        for dy in (-4,0,4):
            if -2-pad<x+dx<2+pad and -2-pad<y+dy<2+pad: f(x+dx,y+dy)
def floor(kind):
    random.seed(9); R=random.uniform
    A={'sand':('#f3c67e','#ecb96c'),'grass':('#6fc043','#63b23a'),'tile':('#8fe3e4','#74d3d8'),'ranch':('#dca566','#d29a5a')}[kind]; ms=[mat(a,.75 if kind!='tile' else .3,.0 if kind!='tile' else .4) for a in A]
    for i in range(-3,3):
        for j in range(-3,3):
            if kind=='tile':
                for a in (0,1):
                    for b in (0,1): box(i+.25+a*.5,j+.25+b*.5,-.05,.485,.485,.1,ms[(i+j+(a+b if (i*3+j)%4==0 else 0))%2],.025)
            else: box(i+.5,j+.5,-.05,1.0,1.0,.1,ms[(i+j)%2],.0)
    if kind=='tile': box(0,0,-.08,8,8,.08,mat('#e9fbfb',.6,0),0)
    if kind in('sand','ranch'):
        pm=[mat(c,.6,.1) for c in (('#d89a52','#c98743','#f7dba6') if kind=='sand' else ('#b57d45','#a36c38','#e8c08a'))]
        for k in range(120 if kind=='sand' else 170):
            x,y,r,q,z=R(-2,2),R(-2,2),R(.012,.05),R(0,3),R(.7,1.3); m=random.choice(pm); wrap(lambda X,Y:ball(X,Y,0,r*z,r,r*.6,m,(0,0,q)),x,y)
        if kind=='sand':
            cs=[mat(c,.25,.7) for c in ('#ff7fb2','#7fd8ff','#a8f08a','#ffffff')]
            for k in range(12): x,y,q=R(-2,2),R(-2,2),R(0,3); m=random.choice(cs); wrap(lambda X,Y:cyl(X,Y,.015,.016,.09,m,.008,(math.pi/2,0,q),16),x,y)
        else:
            h=mat('#efc95a',.7,0)
            for k in range(60): x,y,q,l=R(-2,2),R(-2,2),R(0,3),R(.1,.26); wrap(lambda X,Y:cyl(X,Y,.012,.009,l,h,0,(math.pi/2,0,q),8),x,y)
    if kind=='grass':
        me=bpy.data.meshes.new('b'); me.from_pydata([(-.018,0,0),(.018,0,0),(-.012,.03,.07),(.012,.03,.07),(0,.09,.12)],[],[(0,1,3,2),(2,3,4)]); G=[]
        for c in ('#7fd04c','#5aa834','#92dd5c','#4d9a30'): q=me.copy(); q.materials.append(mat(c,.6,.1)); G.append(q)
        for k in range(1900):
            x,y=R(-2,2),R(-2,2)
            if noise.noise(Vector((math.cos(x*1.5708)*1.3,math.sin(x*1.5708)*1.3,math.cos(y*1.5708)+math.sin(y*1.5708)*2)))<-.02: continue
            q,sc,g=R(0,6.28),R(.7,1.35),random.choice(G)
            def put(X,Y): o=bpy.data.objects.new('b',g); bpy.context.scene.collection.objects.link(o); o.location=(X,Y,0); o.rotation_euler=(0,0,q); o.scale=(sc,)*3
            wrap(put,x,y,.2)
        w=[mat(c,.4,.2) for c in ('#ffffff','#ffd84a','#ff9ec7')]; ye=mat('#ffb31a',.4,.3)
        for k in range(11):
            x,y,m=R(-2,2),R(-2,2),random.choice(w)
            def fl(X,Y):
                for t in range(5): ball(X+math.cos(t*1.257)*.045,Y+math.sin(t*1.257)*.045,.1,.032,.032,.012,m)
                ball(X,Y,.108,.024,.024,.018,ye)
            wrap(fl,x,y,.2)
J={}
for th in ('sand','grass','tile','ranch'): J['f_'+th]=(lambda th=th:floor(th),lambda n:shoot(n,640,640,4,(0,0,0),math.pi/2-1e-4))
for th,f,n in (('sand',choco,3),('grass',stone,2),('tile',pool,2),('ranch',wood,2)):
    for v in range(n): J['w_%s%d'%(th,v)]=(lambda f=f,v=v:f(v),wall_shot)
J['box']=(crate,wall_shot)
for v in range(3): J['bush%d'%v]=(lambda v=v:bush(v),lambda n:shoot(n,260,260,1.62,(0,0,.28)))
for i,c in enumerate(('#ff9f1c','#ffd23f','#ff4f86','#2fa8ff','#12d68a','#9a5cff')): J['gem%d'%i]=(lambda c=c:gem(c),lambda n:shoot(n,128,128,1.08,(0,0,-.06),math.radians(22),.2))
J['cube']=(cube,lambda n:shoot(n,128,128,1.15,(0,0,0),math.radians(45)))
J['glove_r']=(lambda:glove('#ff2f45','#a80f2a'),lambda n:shoot(n,512,512,1.75,(-.02,0,.06),math.radians(22),-.1)); J['glove_b']=(lambda:glove('#1f9dff','#0b4fa8'),J['glove_r'][1]); J['glove_g']=(lambda:glove('#35d04a','#14702a'),J['glove_r'][1])
J['shoe_b']=(lambda:shoe('#1f86ff'),lambda n:shoot(n,160,128,1.05,(0,0,.17),math.radians(30),.35)); J['shoe_r']=(lambda:shoe('#ff3b4f'),J['shoe_b'][1])
J['mine']=(mine,lambda n:shoot(n,360,360,2.2,(0,0,.1)))
J['cap']=(cap,lambda n:shoot(n,512,400,1.45,(.07,0,.25),math.radians(12),0)); J['band']=(band,lambda n:shoot(n,512,256,2.0,(0,0,0),math.radians(14),0))
for k,(f,sh) in J.items():
    if ONLY and k not in ONLY: continue
    reset(); f(); sh(k)
