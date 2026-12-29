// Zeichenlast je Bild zählen, unabhängig vom Gerät: bemalte Bildpunkte (zielMP, in Millionen), Zahl der Zeichenbefehle,
// Hochladen zur Grafikkarte, größte Flächen (big) und Ausreißer der Zeichenzeit (spitzen). Zum Vergleich zweier Spiele:
//   node scripts/zeichenlast.mjs duell     node scripts/zeichenlast.mjs heg|pirates|xenon|khaak (Überleben)
// Richtwert: der Welleneinsatz liegt bei 3 bis 4 Millionen Bildpunkten je Bild. Vorher `npx vite build`.
import { chromium } from 'playwright'; import { launchOpts } from './browser.mjs'; import { distUrl } from './serve.mjs'; import { playSim } from './simNav.mjs';
const kind=process.argv[2]; const b=await chromium.launch(launchOpts()); const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true}); await p.addInitScript(() => { try { localStorage.setItem('x4-sektorbau-duell-film', 'aus'); } catch { /* ohne Speicher */ } });
await p.addInitScript(()=>{ localStorage.setItem('x4-sektorbau-steuerung','zwei'); localStorage.setItem('x4-sektorbau-ausruestung', JSON.stringify({ship:'dragon',weapon:'plasma',turret:'puls',shield:'leicht',missile:'lenk'}));
 const C=window.__c={}; const add=(k,n=1)=>{C[k]=(C[k]??0)+n;};
 const P=CanvasRenderingContext2D.prototype;
 for(const k of ['fill','stroke','fillRect','createRadialGradient','createLinearGradient','getImageData','clearRect','fillText','clip']){const o=P[k];P[k]=function(...a){add(k);if(this.shadowBlur>0&&(k==='fill'||k==='stroke'))add('schatten');return o.apply(this,a)};}
 const di=P.drawImage; P.drawImage=function(...a){const s=a[0],w=s.naturalWidth||s.width,h=s.naturalHeight||s.height;const m=this.getTransform(),k=Math.hypot(m.a,m.b),dw=(a.length>5?a[7]:a.length>3?a[3]:w)*k,dh=(a.length>5?a[8]:a.length>3?a[4]:h)*k;add('drawImage');add('quellMP',w*h/1e6);add('zielMP',dw*dh/1e6);const key=(s.src?s.src.split('/').pop():'canvas'+w+'x'+h)+' → '+Math.round(dw)+' auf '+this.canvas.width;(C.list??={})[key]=(C.list[key]??0)+1;(C.big??={})[key]=(C.big[key]??0)+dw*dh/1e6;return di.apply(this,a)};
 const G=WebGL2RenderingContext.prototype; for(const k of ['texImage2D','texSubImage2D','drawArrays','drawArraysInstanced','drawElements','bufferData','generateMipmap','readPixels','finish']){const o=G[k];G[k]=function(...a){add('gl.'+k);if(k.startsWith('tex')){const s=a[a.length-1],w=s?.width??a[3],h=s?.height??a[4];if(typeof w==='number'){add('uploadMP',w*h/1e6);(C.up??={})[w+'x'+h+' '+(s?.tagName??typeof s)]=((C.up??={})[w+'x'+h+' '+(s?.tagName??typeof s)]??0)+1;}}return o.apply(this,a)};}
 const ce=document.createElement.bind(document); document.createElement=(t,...r)=>{if(t==='canvas')add('neueCanvas');return ce(t,...r)};
 for(const k of ['width','height']){const d=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,k);Object.defineProperty(HTMLCanvasElement.prototype,k,{...d,set(v){add('canvasGroesse');d.set.call(this,v)}});}
});
await p.goto(await distUrl()); await p.waitForTimeout(700); await p.click('.start-card[data-kind="mining"]'); await p.evaluate(()=>{const g=window.__game;g.state.help={coachOff:true};g.ui.modal={type:'minigames'};g.refresh();}); await p.waitForTimeout(200);
await playSim(p,kind,kind==='duell'?{level:3}:{mission:'ueberleben',level:3}); await p.waitForSelector('#minigame [data-mg="start"]'); await p.waitForTimeout(800); await p.click('#minigame [data-mg="start"]');
const r=await p.evaluate(async(kind)=>{const g=window.__mg.game,up=g.update.bind(g),dr=g.draw.bind(g);g.update=()=>{};
 const s=g.sim; const step=()=>{ if(s){ g.auto=(q)=>{const a=Math.atan2(q.e.y-q.p.y,q.e.x-q.p.x);return{mx:Math.cos(a+1.4),my:Math.sin(a+1.4),aim:a,charge:q.charge<1}}; } else g.autopilot(); up(1/30); };
 for(let i=0;i<(s?900:300);i++)step();
 await new Promise(r=>setTimeout(r,1500)); const ctx=document.querySelector('#minigame canvas.mg-canvas');
 const T={};for(const n of ['drawShip','drawShields','drawWarning','drawHud','bolts','lights','drawTorps','drawAim','drawSticks']){const o=g[n];if(!o)continue;g[n]=function(...a){const q=performance.now(),z=o.apply(this,a);T[n]=(T[n]??0)+performance.now()-q;return z}}
 g.draw=()=>{}; for(const k in window.__c)delete window.__c[k]; const cv=[...document.querySelectorAll('#minigame canvas.mg-canvas')].find(c=>!c.dataset.gl)??ctx, c=cv.getContext('2d'); const N=45,t=[]; let peak=[];
 for(let i=0;i<N;i++){step();const k=cv.width/g.w;c.setTransform(k,0,0,k,0,0);const a=performance.now();dr(c,performance.now());t.push(performance.now()-a);await new Promise(r=>requestAnimationFrame(r));}
 const C=window.__c,o={}; for(const k in C)if(typeof C[k]==='number')o[k]=+(C[k]/N).toFixed(2); t.sort((a,b)=>a-b);
 for(const k in T)T[k]=+(T[k]/N).toFixed(2); return {kind,T,zeichnenMs:[t[22].toFixed(1),t[42].toFixed(1)],o,big:Object.entries(C.big??{}).sort((a,b)=>b[1]-a[1]).slice(0,14).map(([k,v])=>[k,Math.round(v)]),wracks:s&&s.cover.map(w=>[w.x|0,w.y|0,w.size|0,g.toScreen(w.x,w.y).map(Math.round)].flat()),spitzen:t.slice(-6).map(v=>+v.toFixed(0)),up:Object.entries(C.up??{}).slice(0,12)};},kind);
console.log(JSON.stringify(r,null,1).replace(/\n\s+(?=[\d"\]])/g,' ')); await b.close();
