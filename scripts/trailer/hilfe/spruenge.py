# Prüft einen fertigen Film: TRAILER=welle python3 spruenge.py <film.mp4> – Helligkeit und Bewegung je Einstellung, Sprünge innerhalb einer Einstellung, schwarze und weiße Bilder
import subprocess,numpy as np,json,sys,os; from pathlib import Path
F=sys.argv[1]; W,H=192,108; b=subprocess.run(['ffmpeg','-v','error','-i',F,'-vf',f'scale={W}:{H}:flags=area,format=gray','-f','rawvideo','-'],capture_output=True).stdout; A=np.frombuffer(b,np.uint8).reshape(-1,H,W).astype(float)
P=json.loads(subprocess.run(['node','--input-type=module','-e',f"import {{PLAN}} from '{(Path(__file__).resolve().parents[1]/os.environ.get('TRAILER','stille')/'plan.mjs').as_uri()}';console.log(JSON.stringify(PLAN))"],capture_output=True,text=True).stdout)
D=np.r_[0,np.abs(np.diff(A,axis=0)).mean((1,2))]; m=A.mean((1,2)); print(len(A),'Bilder'); cuts={p['a'] for p in P}
for p in P:
    a,e=p['a'],p['b']; d=D[a+1:e]; med=np.median(d); L=[(a+1+i,round(v,1)) for i,v in enumerate(d) if v>max(6,med*5)]; print(p['name'].ljust(9),f"hell {m[a:e].min():.0f}-{m[a:e].max():.0f} Bewegung {med:.1f}",'Sprünge',[(i-a,v) for i,v in L][:8])
z=[i for i in range(len(m)) if m[i]<1.5]; print('schwarz',len(z),z[:3],z[-3:]); w=[i for i in range(len(m)) if m[i]>200]; print('weiß',w)
