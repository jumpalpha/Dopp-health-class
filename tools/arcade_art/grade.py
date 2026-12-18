import glob,os,cv2,numpy as np
os.makedirs('g',exist_ok=True)
for f in glob.glob('out/*.png'):
    n=os.path.basename(f)[:-4]
    if n=='card' : continue
    im=cv2.imread(f,-1); a=im[...,3:].astype('f4'); c=im[...,:3].astype('f4')/255
    if n[0]=='f':
        bl=cv2.GaussianBlur(np.tile(c,(3,3,1)),(0,0),150)[640:1280,640:1280]; c=c/bl*c.mean((0,1)); g,s=1.0,1.08
    elif n[:2]=='h_': g,s=1,1
    elif n[:4] in('glov','shoe'): g,s=1.75,1.35
    elif n[:3] in('gem',): g,s=1.25,1.3
    elif n=='cap': g,s=1.4,1.2
    else: g,s=1.25,1.2
    hi=c.max(2,keepdims=True); c=np.clip(c,0,1); 
    if g!=1 or s!=1:
        c=c**g; l=c@np.array([.114,.587,.299],'f4'); c=l[...,None]+(c-l[...,None])*s
    a[a<10]=0
    cv2.imwrite('g/%s.png'%n,np.concatenate([np.clip(c*255,0,255),a],2).astype('u1'))
