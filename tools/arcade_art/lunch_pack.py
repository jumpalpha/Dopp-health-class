# Packs Lunch Line Legends art into sprites/lunch-atlas.webp and sprites/lunch-floors.webp (run in the scratch folder).
import cv2,numpy as np,json,os
REPO=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','')
rd=lambda f:cv2.imread(f,-1)
def trim(im):
    a=im[...,3]>24; ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]; return im[ys[0]:ys[-1]+1,xs[0]:xs[-1]+1]
def pre(im,w,h):
    f=im.astype('f4'); f[...,:3]*=f[...,3:]/255; f=cv2.resize(f,(w,h),interpolation=cv2.INTER_AREA); al=np.maximum(f[...,3:],1)/255; f[...,:3]=np.clip(f[...,:3]/al,0,255); return f.round().astype('u1')
def fit(im,m): k=m/max(im.shape[:2]); return pre(im,max(1,round(im.shape[1]*k)),max(1,round(im.shape[0]*k)))
C=200
FOOD='apple banana carrot grapes orange strawberry broc melon toast popcorn egg bean salmon milk cheese squirt'.split()
cells=[(n,'out/l_%s.png'%n) for n in FOOD]+[(n,REPO+'sprites/%s.png'%f) for n,f in dict(burger='junk-burger',candy='junk-candy',chips='junk-chips',cookie='junk-cookie',donut='junk-donut',fries='junk-fries',soda='junk-soda',king='king-junk',cloud='stress-cloud').items()]
W=1400; A=np.zeros((2200,W,4),'u1'); pos={}
for i,(n,f) in enumerate(cells):   # 200 px squares, feet on the bottom edge
    s=fit(trim(rd(f)),C-6); h,w=s.shape[:2]; X=i%7*C+(C-w)//2; Y=i//7*C+C-3-h; A[Y:Y+h,X:X+w]=s; pos[n]=[i%7*C,i//7*C,C,C]
y0=-(-len(cells)//7)*C+4; br=cv2.imread(REPO+'sprites/brawl-atlas.webp',-1); I={}
for n,m in dict(blender=250,gumball=250,fridge=320,vending=320,plot=230,lolly=230,table=250,weights=200,hedge=230,bomb=90).items(): I[n]=fit(trim(rd('g/%s.png'%n)),m)
I['shoe_r']=br[850:903,218:288]; I['shoe_b']=br[850:903,291:361]
x=0;y=y0;rh=0
for k,im in sorted(I.items(),key=lambda t:-t[1].shape[0]):
    h,w=im.shape[:2]
    if x+w+3>W: x=0;y+=rh+3;rh=0
    pos[k]=[x,y,w,h]; A[y:y+h,x:x+w]=im; x+=w+3; rh=max(rh,h)
A=A[:y+rh]; cv2.imwrite(REPO+'sprites/lunch-atlas.webp',A,[cv2.IMWRITE_WEBP_QUALITY,90])
grass=cv2.imread(REPO+'sprites/brawl-floors.webp')[:448,448:896]
F=[cv2.resize(grass,(384,384),interpolation=3)]+[cv2.resize(rd('g/f_%s.png'%n)[...,:3],(384,384),interpolation=3) for n in('cafe','gym','night','path')]
cv2.imwrite(REPO+'sprites/lunch-floors.webp',np.concatenate(F,1),[cv2.IMWRITE_WEBP_QUALITY,86]); print(A.shape); print(json.dumps(pos,separators=(',',':')))
