# python tools/bake-ulti.py <linh thú...> : nướng tranh linh thú nền đen (art/beast-<id>-rise|strike.webp) thành tranh nền trong (art/ulti-<id>-rise|strike.webp) cho js/view/beast2d.js.
# Mực nằm trong hình giữ đặc và đen, chỉ nền thật và khe rộng bị cắt; lửa, tia nhỏ trong dần theo độ sáng. Không đụng tới dấu ✦ của máy vẽ. Cần numpy, scipy, Pillow.
import sys,os,numpy as np
from PIL import Image
from scipy import ndimage as nd
A=O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art',''); ids=sys.argv[1:]
S=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
for i in ids:
    for k in ('rise','strike'):
        a=np.asarray(Image.open(f'{A}beast-{i}-{k}.webp').convert('RGB')).astype(float); l=a.max(2); n=a.shape[1]/1024
        b=l>40; lb,c=nd.label(b,np.ones((3,3))); sz=np.bincount(lb.ravel()); sz[0]=0; big=sz[lb]>1500*n*n    # chỉ thân hình; tàn lửa rời không kéo mực theo
        R=6.5*n; core=nd.distance_transform_edt(~big)>R                                                   # nền thật: cách thân hình hơn R
        d=nd.distance_transform_edt(~core); ink=S(R-1.5*n,R+2.5*n,d)                                       # đóng bằng hình tròn, mép mềm
        soft=np.clip((l-10)/80,0,1); al=np.maximum(soft,ink)
        un=np.where(ink>=soft,1,np.maximum(soft,.2)); un=1+(un-1)*(1-ink); rgb=np.clip(a/un[...,None],0,255)
        f=f'{O}ulti-{i}-{k}.webp'; Image.fromarray(np.dstack([rgb,al*255]).astype(np.uint8),'RGBA').save(f,quality=86,alpha_quality=90,method=6); print(i,k,l.shape,os.path.getsize(f)//1024,'KB phu',round(al.mean(),2))
