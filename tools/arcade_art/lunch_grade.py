import cv2,numpy as np,glob,os
for f in glob.glob('out/*.png'):
    n=os.path.basename(f)[:-4]; im=cv2.imread(f,-1)
    a=im[...,3:].astype('f4'); c=im[...,:3].astype('f4')/255
    if n[:2]=='f_':
        N=c.shape[0]; bl=cv2.GaussianBlur(np.tile(c,(3,3,1)),(0,0),120)[N:2*N,N:2*N]; c=c/bl*c.mean((0,1)); g,s=1.05,1.1
    else: g,s=1.25,1.22
    c=np.clip(c,0,1)**g; l=c@np.array([.114,.587,.299],'f4'); c=l[...,None]+(c-l[...,None])*s; a[a<10]=0
    cv2.imwrite('g/%s.png'%n,np.concatenate([np.clip(c*255,0,255),a],2).astype('u1'))
