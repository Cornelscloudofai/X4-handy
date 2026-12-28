# Rechnet Spielbilder für die Filmkulisse hoch (Farbe mit RealESRGAN, Umriss weich dazu): MODELL=<ordner mit den .pth> python3 hoch.py <ziel> <name> …
import sys, os, time, numpy as np, torch
from PIL import Image
from spandrel import ModelLoader
torch.set_num_threads(4); M={}
def model(k):
    if k not in M: M[k]=ModelLoader(device='cpu').load_from_file(f"{os.environ['MODELL']}/RealESRGAN_x{k}plus.pth").model.eval()
    return M[k]
def up(a,k,tile=256,pad=16):
    h,w,_=a.shape; o=np.zeros((h*k,w*k,3),np.float32); m=model(k)
    for y in range(0,h,tile):
        for x in range(0,w,tile):
            y0,x0=max(0,y-pad),max(0,x-pad); y1,x1=min(h,y+tile+pad),min(w,x+tile+pad); t=a[y0:y1,x0:x1]
            if t.max()<=0.001: continue
            H,W=t.shape[:2]; q=np.pad(t,((0,H%2),(0,W%2),(0,0)),mode='edge')
            with torch.inference_mode(): r=m(torch.from_numpy(q).permute(2,0,1)[None])[0].permute(1,2,0).clamp(0,1).numpy()
            e1,e2=min(h,y+tile),min(w,x+tile); o[y*k:e1*k,x*k:e2*k]=r[(y-y0)*k:(e1-y0)*k,(x-x0)*k:(e2-x0)*k]
    return o
def fuelle(rgb,al):  # Farbe über den Rand hinausziehen, damit keine dunklen Säume entstehen
    from scipy import ndimage as nd
    i=nd.distance_transform_edt(al<0.5,return_distances=False,return_indices=True); d=nd.distance_transform_edt(al<0.5); f=rgb[tuple(i)]; f[d>24]=0; return f
if __name__=='__main__':
    ziel=sys.argv[1]; src=os.environ.get('SRC',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../src/assets/sprites'))
    for n in sys.argv[2:]:
        out=f'{ziel}/{n}.png'
        if os.path.exists(out): continue
        t=time.time(); im=Image.open(f'{src}/{n}.webp').convert('RGBA'); a=np.asarray(im,np.float32)/255; al=a[...,3]; w=im.width; k=4 if w<1500 and w*4<=5200 else 2
        if w>2048: im=im.resize((2048,2048),Image.LANCZOS); a=np.asarray(im,np.float32)/255; al=a[...,3]; w=2048
        rgb=fuelle(a[...,:3].copy(),al) if al.min()<0.5 else a[...,:3]
        r=up(rgb,k); A=Image.fromarray((al*255).astype(np.uint8)).resize((w*k,im.height*k),Image.LANCZOS); o=np.dstack([(r*255+0.5).astype(np.uint8),np.asarray(A)]); q=Image.fromarray(o)
        if q.width>4096: q=q.resize((4096,round(4096*q.height/q.width)),Image.LANCZOS)
        q.save(out+'.tmp','PNG',compress_level=3); os.replace(out+'.tmp',out); print(n,w,'→',q.width,f'{time.time()-t:.0f} s',flush=True)
