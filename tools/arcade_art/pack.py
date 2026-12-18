import cv2,numpy as np,json,os
REPO=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','')
SP=D=REPO+'sprites/'
def rd(f): return cv2.imread(f,-1)
def trim(im):
    a=im[...,3]>24; ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]; return im[ys[0]:ys[-1]+1,xs[0]:xs[-1]+1]
def pre(im,w,h):
    f=im.astype('f4'); f[...,:3]*=f[...,3:]/255; f=cv2.resize(f,(w,h),interpolation=cv2.INTER_AREA); al=np.maximum(f[...,3:],1)/255; f[...,:3]=np.clip(f[...,:3]/al,0,255); return f.round().astype('u1')
def fit(im,m): k=m/max(im.shape[:2]); return pre(im,max(1,round(im.shape[1]*k)),max(1,round(im.shape[0]*k)))
I={}
for h in('squirt','broc','pulse','melon','zen'): I['b_'+h]=fit(trim(rd('out/h_%s.png'%h)),230)
for h,j in dict(squirt='soda',broc='burger',pulse='candy',melon='donut',zen='fries').items(): I['j_'+h]=fit(trim(rd(SP+'junk-%s.png'%j)),230)
for n,f,s in(('melon','good-watermelon',110),('cookie','junk-cookie',110),('heart','heart',56),('candy','junk-candy',64),('floret','good-broccoli',56),('star','star',72),('chips','junk-chips',60)): I['p_'+n]=fit(trim(rd(SP+f+'.png')),s)
for n in 'w_sand0 w_sand1 w_sand2 w_grass0 w_grass1 w_tile0 w_tile1 w_ranch0 w_ranch1 box'.split(): I[n]=pre(rd('g/%s.png'%n),124,168)
for n in 'bush0 bush1 bush2'.split(): I[n]=pre(rd('g/%s.png'%n),190,190)
for i in range(6): I['gem%d'%i]=pre(rd('g/gem%d.png'%i),72,72)
I['cube']=pre(rd('g/cube.png'),84,84); I['mine']=pre(rd('g/mine.png'),250,250)
for k in 'rbg': I['glove_'+k]=fit(trim(rd('g/glove_%s.png'%k)),100)
for k in 'rb': I['shoe_'+k]=fit(trim(rd('g/shoe_%s.png'%k)),70)
W=1400; x=y=rh=0; pos={}; P=3
for k,im in sorted(I.items(),key=lambda t:-t[1].shape[0]):
    h,w=im.shape[:2]
    if x+w+P>W: x=0;y+=rh+P;rh=0
    pos[k]=[x,y,w,h]; x+=w+P; rh=max(rh,h)
A=np.zeros((y+rh,W,4),'u1')
for k,(X,Y,w,h) in pos.items(): A[Y:Y+h,X:X+w]=I[k]
cv2.imwrite(D+'brawl-atlas.webp',A,[cv2.IMWRITE_WEBP_QUALITY,88])
# floors + seamless water, 448 px each (4x4 tiles)
F=[cv2.resize(rd('g/f_%s.png'%n)[...,:3],(448,448),interpolation=cv2.INTER_AREA) for n in('sand','grass','tile','ranch')]
F[1]=np.clip(F[1]*.84+F[1].mean(2,keepdims=True)*.14,0,255).astype('u1')
rng=np.random.default_rng(3); N=448; yy,xx=np.mgrid[0:N,0:N].astype('f4'); pts=rng.random((46,2))*N; d=np.full((2,N,N),1e9,'f4')
wx=xx+9*np.sin(yy*2*np.pi/N*3)+5*np.sin(yy*2*np.pi/N*7+1); wy=yy+9*np.sin(xx*2*np.pi/N*3+2)
for px,py in pts:
    dx=np.abs(wx-px)%N; dx=np.minimum(dx,N-dx); dy=np.abs(wy-py)%N; dy=np.minimum(dy,N-dy); q=np.hypot(dx,dy); m=q<d[0]; d[1]=np.where(m,d[0],np.minimum(d[1],q)); d[0]=np.where(m,q,d[0])
e=np.clip(1-(d[1]-d[0])/11,0,1)**1.6; e=cv2.GaussianBlur(np.tile(e,(3,3)),(0,0),1.3)[N:2*N,N:2*N]; dep=np.clip(d[0]/60,0,1)
base=np.array([232,150,30],'f4')*(1-dep[...,None]*.25)+np.array([20,30,10],'f4')*dep[...,None]
F.append(np.clip(base+e[...,None]*np.array([40,90,140],'f4'),0,255).astype('u1'))
cv2.imwrite(D+'brawl-floors.webp',np.concatenate(F,1),[cv2.IMWRITE_WEBP_QUALITY,86])
open('map.json','w').write(json.dumps(pos,separators=(',',':'))); print(A.shape,open('map.json').read())
c=rd('out/card.png'); R=REPO; cv2.imwrite(R+'art/sprite_brawl.png',c)
for n in(180,192,512):
    bg=np.zeros((n,n,3),'f4'); t=np.linspace(0,1,n)[:,None,None]; bg[:]=np.array([122,31,58],'f4')*(1-t)+np.array([46,12,20],'f4')*t
    m=round(n*.86); s=pre(c,m,m).astype('f4'); o=(n-m)//2; al=s[...,3:]/255; bg[o:o+m,o:o+m]=bg[o:o+m,o:o+m]*(1-al)+s[...,:3]*al; cv2.imwrite(R+'app/sprite_brawl-%d.png'%n,bg.astype('u1'))
