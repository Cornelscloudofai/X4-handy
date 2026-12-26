/** „Stille Fahrt“: Shader der Szene (WebGL 2). Bild-Koordinaten: x rechts, y unten; Farben vormultipliziert, Helligkeit über 1 erlaubt. */

const NOISE = `
float h1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p,int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ s+=a*vn(p); p=p*2.03+vec3(17.1,3.7,9.2); a*=.5; } return s; }
float ridge(vec3 p,int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ s+=a*(1.-abs(vn(p)*2.-1.)); p=p*2.07+vec3(5.3,11.7,2.9); a*=.5; } return s; }`;

export const FULL_VS = `#version 300 es
in vec2 aP; out vec2 vU; void main(){ vU=aP*.5+.5; gl_Position=vec4(aP,0.,1.); }`;

/**
 * Zusätze für jeden Fragment-Shader: volle Genauigkeit auch beim Lesen heller Flächen (Vorgabe wäre auf Handys die niedrigste) und
 * eine eigene Rampe, die auch mit vertauschten Grenzen rechnet (die eingebaute ist dafür nicht festgelegt)
 */
export const FS_HEAD = `precision highp float; precision highp sampler2D;
float sqr(float x){ return x*x; }
float sst(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
vec3 sst(float a,float b,vec3 x){ vec3 t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
`;
/** kachelbares Rauschen in vier Kanälen: weich, Kanten, fein, Zellen */
export const NOISE_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; ${NOISE}
float pv(vec2 p,float n,float s){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); 
 #define H(a) h1(vec3(mod(i+a,n),s))
 return mix(mix(H(vec2(0,0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1,1)),f.x),f.y); }
float pf(vec2 u,float n,float s,int k,bool r){ float v=0.,a=.5; for(int i=0;i<k;i++){ float q=pv(u*n,n,s+float(i)); v+=a*(r?1.-abs(q*2.-1.):q); n*=2.; a*=.5; } return v; }
float cell(vec2 u,float n){ vec2 p=u*n,i=floor(p); float d=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y); vec3 r=h3(vec3(mod(i+g,n),4.)); d=min(d,length(g+r.xy-fract(p))); } return d; }
void main(){ o=vec4(pf(vU,4.,1.,7,false),pf(vU,5.,30.,6,true),pf(vU,16.,60.,5,false),clamp(cell(vU,14.),0.,1.)); }`;

/** Himmel: gefaltete Nebel in drei Farben, dunkle Staubbahnen, Sterne in natürlicher Verteilung */
export const SKY_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform vec2 uRes; uniform float uSeed,uDens; uniform vec3 uA,uB,uC,uBase; uniform vec2 uBand; ${NOISE}
float star(vec2 px,float n,float th,float r,out vec3 col){ vec2 g=px/n,i=floor(g),f=fract(g); vec3 h=h3(vec3(i,uSeed+n)); col=vec3(1); if(h.z<th) return 0.; vec2 c=.2+.6*h.xy; float m=pow(h1(vec3(i,uSeed+3.)),6.); float d=length((f-c)*n); float t=h1(vec3(i,uSeed+8.));
 col=mix(vec3(.62,.76,1.),mix(vec3(1.,.97,.9),vec3(1.,.72,.45),smoothstep(.55,1.,t)),smoothstep(.2,.7,t)); return exp(-d*d/(r*r*(.45+m)))*(.25+2.6*m); }
void main(){
 vec2 p=(vU-.5)*vec2(uRes.x/uRes.y,1.); float z=uSeed*.37;
 vec2 dir=normalize(uBand); float along=dot(p,dir), across=dot(p,vec2(-dir.y,dir.x));
 vec3 q=vec3(p*2.1,z); vec2 w=vec2(fbm(q+3.1,5),fbm(q+vec3(9.7,1.3,4.),5))-.5; vec2 w2=vec2(fbm(vec3(p*3.4+w*1.7,z+2.),5),fbm(vec3(p*3.4+w*1.7+5.2,z+6.),5))-.5;
 float band=exp(-sqr((across+w.x*.55)*2.1));
 float n1=fbm(vec3(p*2.6+w*2.2+w2*.9,z),7), n2=fbm(vec3(p*3.7-w*1.8+w2*1.3,z+20.),7), n3=ridge(vec3(p*4.6+w2*2.4,z+40.),6);
 float d1=smoothstep(.42,.86,n1+band*.24), d2=smoothstep(.46,.9,n2+band*.2), dust=smoothstep(.56,.86,n3)*band;
 vec3 c=uBase*(.55+.9*fbm(vec3(p*1.3+w,z+60.),4));
 c+=uA*d1*d1*(.2+.85*n3)*uDens; c+=uB*d2*d2*(.18+.75*n1)*uDens; c+=uC*pow(d1*d2,1.7)*1.25*uDens; c+=uC*sqr(max(0.,n3-.62)*2.2)*d1*.55*uDens;
 c*=1.-.82*dust; float haze=max(d1,d2)*uDens;
 vec2 px=vU*uRes; vec3 s,t=vec3(0); float a;
 a=star(px,19.,.72-.25*band,.62,s); t+=a*s*.42; a=star(px+7.,37.,.56-.3*band,.78,s); t+=a*s*.7; a=star(px+13.,97.,.55,1.05,s); t+=a*s*1.1; a=star(px+31.,263.,.5,1.7,s); t+=a*s*2.;
 float milky=pow(band,1.5)*(.35+.65*fbm(vec3(p*9.,z+80.),5)); c+=vec3(.55,.6,.7)*milky*.045; t*=1.-.6*dust-.2*haze; t*=1.25;
 c+=t; o=vec4(max(c,0.),1.); }`;

/** Höhe eines Himmelskörpers: Krater in vier Größen auf rauem Grund, Risse oder Wolkenbänder */
export const BODY_H_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform float uSeed; uniform int uKind; uniform mat3 uRot; ${NOISE}
float crater(vec3 p,float n,float dens){ vec3 g=p*n,i=floor(g); float h=0.; for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec3 c=i+vec3(x,y,z),r=h3(c+uSeed); if(r.z>dens) continue; float R=.16+.34*h1(c+uSeed+7.); float d=length(g-c-.2-.6*r)/R; if(d<1.7){ float bowl=d<.86?-1.+pow(d/.86,2.4):0.; float rim=exp(-sqr((d-1.)*5.))*.55; h+=(bowl*.62+rim)*R; } } return h/n; }
void main(){ vec2 u=(vU*2.-1.)*1.0; float q=dot(u,u); if(q>1.02){ o=vec4(0); return; } vec3 s=vec3(u,sqrt(max(0.,1.-q))); vec3 p=uRot*s; float h=0.,m=0.,e=0.;
 if(uKind==0){ h=fbm(p*3.+uSeed,8)*.11+ridge(p*7.+uSeed,5)*.022; h+=crater(p,2.1,.42)*.5+crater(p,4.7,.55)*.5+crater(p,10.,.62)*.52+crater(p,23.,.66)*.5+crater(p,52.,.6)*.45+fbm(p*34.+uSeed,4)*.007; m=smoothstep(.42,.62,fbm(p*1.7+uSeed+4.,5)); }
 else if(uKind==1){ float w=fbm(p*2.2+uSeed,6); h=fbm(p*3.2+uSeed+w,9)*.1; float r=ridge(p*4.2+w*1.9+uSeed,8); h-=smoothstep(.66,.86,r)*.012; m=smoothstep(.6,.84,r); vec3 cq=p*vec3(2.2,3.4,2.2)+uSeed*1.3; vec3 cw=vec3(fbm(cq,5),fbm(cq+4.,5),fbm(cq+8.,5))-.5; e=smoothstep(.5,.78,fbm(cq*1.5+cw*2.6,8)); h+=crater(p,15.,.3)*.25; }
 else if(uKind==2){ float w=fbm(p*vec3(2.,2.,2.)+uSeed,6)-.5; float lat=p.y+w*.13; float b=fbm(vec3(lat*8.5,uSeed,0.),5); float t=fbm(vec3(p.x*3.+w*2.,lat*19.,p.z*3.)+uSeed,7); h=b; m=t; vec3 sp=normalize(vec3(.35,-.3,.8)); float d=length((p-sp)*vec3(1.,2.1,1.)); e=smoothstep(.34,.1,d)*(.6+.4*sin(d*60.+t*9.)); }
 else { h=fbm(p*2.6+uSeed,8)*.12+ridge(p*5.+uSeed,6)*.05; m=smoothstep(.71,.86,ridge(p*3.4+fbm(p*3.,5)*1.4+uSeed,8)); e=m*(.4+.6*fbm(p*9.,4)); h-=m*.03; }
 o=vec4(h,m,e,1.); }`;
/** Himmelskörper beleuchten: Relief aus der Höhe, weiche Tag-Nacht-Grenze, Lufthülle */
export const BODY_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uH; uniform vec3 uL,uC1,uC2,uC3,uAir,uSun; uniform int uKind; uniform float uTx,uAirK; uniform vec2 uRingN; uniform float uRing;
void main(){ vec2 u=(vU*2.-1.)*1.12; float q=length(u); vec2 t=u*.5+.5; vec3 L=normalize(uL); vec3 c=vec3(0); float a=smoothstep(1.,.994,q);
 if(q<1.){ float z=sqrt(1.-q*q); vec3 s=vec3(u,z); vec4 h=texture(uH,t); float e=uTx*2.; vec2 g=vec2(texture(uH,t+vec2(e,0)).r-texture(uH,t-vec2(e,0)).r,texture(uH,t+vec2(0,e)).r-texture(uH,t-vec2(0,e)).r)/(4.*e);
  float k=uKind==2?0.:uKind==0?1.9:uKind==1?1.05:1.5; vec3 N=normalize(s-vec3(g*k,0.)*z); float nl=dot(N,L), wide=dot(s,L); float lit=max(0.,nl)*smoothstep(-.1,.16,wide);
  vec3 alb; if(uKind==2){ alb=mix(uC1,uC2,smoothstep(.3,.68,h.r)); alb=mix(alb,uC3,smoothstep(.48,.78,h.g)*.62); alb*=.72+.55*h.g; alb=mix(alb,uC3*1.25,h.b*.75); lit=max(0.,wide)*(.55+.45*smoothstep(0.,.4,wide)); }
  else { alb=mix(uC1,uC2,smoothstep(.02,.1,h.r)); alb=mix(alb,uC3,h.g*(uKind==0?.55:.85)); alb*=.62+5.2*max(0.,h.r+.01)*(uKind==0?1.:.7); if(uKind==1){ float sh=texture(uH,t-L.xy*.012).b; alb*=1.-.45*sh; alb=mix(alb,vec3(.92,.95,1.),h.b*.9); lit=mix(lit,max(0.,wide)*1.05,h.b*.85); } }
  if(uRing>.5){ float dn=dot(L.xy,uRingN); vec3 rn=normalize(vec3(uRingN*.96,.28)); float tt=-dot(s,rn)/dot(L,rn); if(tt>0.){ float rr=length(s+L*tt); lit*=1.-.62*smoothstep(1.34,1.42,rr)*smoothstep(2.3,2.2,rr)*(.55+.45*sin(rr*46.)); } dn*=1.; }
  c=alb*uSun*lit*1.3+alb*.02; if(uKind==3) c+=vec3(1.9,.52,.1)*h.b*h.b*2.2; if(uKind==1) c+=pow(max(0.,dot(reflect(-L,N),vec3(0,0,1))),22.)*uSun*.45*(1.-h.g);
  float fr=pow(1.-z,2.6); c+=uAir*fr*uAirK*smoothstep(-.35,.5,wide)*uSun; c=mix(c,uAir*uSun*.9*smoothstep(-.2,.6,wide),fr*.55*min(1.,uAirK)); }
 // Lufthülle über den Rand hinaus
 float d=max(0.,q-1.), wide2=dot(normalize(vec3(u,.12)),L), halo=exp(-d*34.)*uAirK*smoothstep(-.35,.6,wide2)*(1.-a); vec3 hc=uAir*uSun*halo*.85; o=vec4(c*a+hc,a+halo*.25); }`;

/** Weltkoordinaten in den Bildraum: uCam Mitte (m), uZ Bildpunkte je Meter, uMid Bildmitte (Bildpunkte, y unten), uRes Größe */
const CAM = `uniform vec2 uCam,uMid,uRes; uniform float uZ;
vec4 scr(vec2 px){ return vec4(px.x/uRes.x*2.-1.,1.-px.y/uRes.y*2.,0.,1.); }`;

/** einfaches Bild in Bildpunkten: Himmel, Planeten (fertig gerechnet) */
export const PIC_VS = `#version 300 es
in vec2 aP; out vec2 vU; uniform vec2 uC,uS,uRes; uniform vec4 uUV; void main(){ vec2 p=uC+aP*uS; vU=mix(uUV.xy,uUV.zw,aP*.5+.5); gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;
export const PIC_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uTex; uniform vec4 uTint; void main(){ o=texture(uTex,vU)*uTint; }`;
/** Planetenring: tausende feine Bahnen, Schatten des Planeten darauf; uHalf −1 hinterer, 1 vorderer Teil */
export const RING_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uNoise; uniform vec2 uN; uniform vec3 uL,uC1,uC2,uSun; uniform float uHalf;
void main(){ vec2 u=(vU*2.-1.)*2.4; float ax=dot(u,vec2(-uN.y,uN.x)), ay=dot(u,uN); if(ay*uHalf<0.) discard; vec2 r2=vec2(ax,ay/.27); float r=length(r2); if(r<1.24||r>2.36) discard;
 float a=texture(uNoise,vec2(r*1.9,.13)).r, b=texture(uNoise,vec2(r*9.,.37)).b, c=texture(uNoise,vec2(r*31.,.71)).b; float d=smoothstep(.28,.62,a)*(.45+.75*b)*(.55+.7*c); d*=smoothstep(1.24,1.34,r)*smoothstep(2.36,2.2,r); d*=1.-.93*smoothstep(.028,.012,abs(r-1.93)); d*=1.-.7*smoothstep(.012,.004,abs(r-1.62));
 vec2 lx=vec2(dot(uL.xy,vec2(-uN.y,uN.x)),dot(uL.xy,uN)/.27); vec2 ld=normalize(lx); float al=dot(r2,ld), ac=abs(dot(r2,vec2(-ld.y,ld.x))); float sh=al<0.?smoothstep(.93,1.05,ac):1.; float g=.82+.25*texture(uNoise,r2*.9).b;
 vec3 col=mix(uC1,uC2,smoothstep(.3,.7,a+b*.2))*uSun*(.1+.95*sh)*g; o=vec4(col*d,d*.94); }`;

/** Sonne mit Hof und feinen Strahlen */
export const SUN_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform vec3 uCol; uniform float uT; uniform sampler2D uNoise;
void main(){ vec2 u=vU*2.-1.; float r=length(u), a=atan(u.y,u.x); float ray=texture(uNoise,vec2(a*.159*2.+uT*.0016,.31)).r*texture(uNoise,vec2(a*.159*5.-uT*.0021,.77)).g; float core=smoothstep(.052,.04,r)*9., h=.05/(r*r*9.+.035)+.12*exp(-r*5.)+ray*.5*exp(-r*4.2); float f=smoothstep(1.,.5,r); float st=exp(-abs(u.y)*170.)*exp(-abs(u.x)*3.2)*.5+exp(-abs(u.x)*210.)*exp(-abs(u.y)*7.)*.25; vec3 c=mix(uCol,vec3(1.),smoothstep(.2,.03,r))*(core+h*f+st*f); o=vec4(c,0.); }`;

/** Felsen: tausende Bilder aus einem Atlas, jedes mit eigener Tiefe, Drehung und Beleuchtung nach seiner Oberfläche */
export const ROCK_VS = `#version 300 es
in vec2 aP; in vec4 aA; in vec4 aB; ${CAM} uniform vec2 uZone; uniform float uT,uFade; out vec2 vU; out vec4 vI; flat out vec2 vCell; flat out float vPx; out float vR;
void main(){ float dp=aA.z, par=1.+dp*.17, rot=aB.x+uT*aB.y, c=cos(rot),s=sin(rot); vec2 w=uZone+aA.xy; vec2 px=(w-uCam)*uZ*par+uMid; float S=max(aA.w*uZ*par,.9); vec2 q=mat2(c,s,-s,c)*aP; gl_Position=scr(px+q*S); vCell=vec2(mod(aB.z,4.),floor(aB.z/4.)); vU=aP*.5+.5; vI=vec4(c,s,aB.w,dp); vPx=S*2.; vR=min(1.,aA.w*uZ*par/.9)*uFade; }`;
const RELIEF = `
float lu(vec4 q){ return dot(q.rgb,vec3(.3,.55,.15)); }`;
export const ROCK_FS = `#version 300 es
precision highp float; in vec2 vU; in vec4 vI; flat in vec2 vCell; flat in float vPx; in float vR; out vec4 o; uniform sampler2D uTex; uniform vec3 uL,uSun,uAmb,uHaze; uniform float uBright; ${RELIEF}
vec4 T(vec2 p,float l){ p=clamp(p,.0,1.); return textureLod(uTex,(vCell+.02+p*.96)*.25,l); }
void main(){ float base=max(0.,log2(512./vPx)); vec4 c=T(vU,base); if(c.a<.01) discard; float l1=max(base+.4,1.6),e=exp2(l1)/512.; float l2=max(base,4.2),f=exp2(l2)/512.;
 vec2 g=vec2(lu(T(vU+vec2(e,0),l1))-lu(T(vU-vec2(e,0),l1)),lu(T(vU+vec2(0,e),l1))-lu(T(vU-vec2(0,e),l1))); vec2 a=vec2(T(vU+vec2(f,0),l2).a-T(vU-vec2(f,0),l2).a,T(vU+vec2(0,f),l2).a-T(vU-vec2(0,f),l2).a);
 vec3 N=normalize(vec3(-(g*2.3+a*1.25),.62)); vec2 d=vec2(uL.x*vI.x+uL.y*vI.y,-uL.x*vI.y+uL.y*vI.x); vec3 L=normalize(vec3(d,uL.z)); float nl=max(0.,dot(N,L)); vec3 alb=c.rgb/c.a; alb=mix(vec3(lu(vec4(alb,1.))),alb,.72);
 vec3 col=alb*(uSun*pow(nl,1.25)*2.3+uAmb)*vI.z*uBright; float dp=clamp(-vI.w*.62,0.,.86); col=mix(col*(1.-.45*dp),uHaze,dp*.7); o=vec4(col*c.a,c.a)*vR; }`;

/** Ionenwolke: gefaltetes Rauschen, von innen leuchtend, mit Blitzen */
export const CLOUD_VS = `#version 300 es
in vec2 aP; ${CAM} uniform vec2 uC; uniform float uR,uPar; out vec2 vP; void main(){ vP=aP*1.45; gl_Position=scr((uC-uCam)*uZ*uPar+uMid+aP*uR*1.45*uZ*uPar); }`;
export const CLOUD_FS = `#version 300 es
precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uNoise; uniform float uT,uSeed,uA,uFlash; uniform vec3 uC1,uC2,uL; uniform vec2 uFlashAt;
float D(vec2 p,out float fil){ vec2 q=p*.15+uSeed; float t=uT*.003; vec2 w=vec2(texture(uNoise,q*.7+t).r,texture(uNoise,q*.8+.4-t).r)-.5; vec2 v=vec2(texture(uNoise,q*1.9+w*.6-t).r,texture(uNoise,q*1.9+w*.6+.37+t).r)-.5; float n=texture(uNoise,q*.9+w*.42).r*.6+texture(uNoise,q*2.3+v*.32).r*.3+texture(uNoise,q*6.+v*.5).b*.1; fil=pow(texture(uNoise,q*1.35+w*.5+v*.22).g,3.4); float r=length(p*(1.+w*.5)+w*.55); return smoothstep(.3,.86,n+.5*(1.05-r))*smoothstep(1.38,.35,r); }
void main(){ float f,f2; float d=D(vP,f); if(d<.003) discard; float l=D(vP+uL.xy*.12,f2); float lit=clamp(.4+(d-l)*3.2,0.,1.5); vec3 c=mix(uC1,uC2*.55,smoothstep(.1,.9,d*.7+f*.8))*(.2+lit*.8); c+=uC2*f*(.35+d*1.3)*.95; float fl=uFlash*exp(-dot(vP-uFlashAt,vP-uFlashAt)*5.); c+=vec3(.75,.88,1.)*fl*(.6+3.4*f)*d*1.9; float a=d*uA; o=vec4(c*a,a*.6); }`;

/** Schiffe, Türme, Stationen: Bild mit Relieflicht, Schäden, eigener Beleuchtung, Blitzlichtern; auch als Funkbild und als Bruchstück */
export const SHIP_VS = `#version 300 es
in vec2 aP; ${CAM} uniform vec2 uC,uH,uPiv; uniform float uA; out vec2 vU,vW; void main(){ vec2 q=aP*uH*1.0-uPiv; float c=cos(uA),s=sin(uA); vec2 w=uC+vec2(-s*q.x-c*q.y,c*q.x-s*q.y); vU=aP*.5+.5; vW=w; gl_Position=scr((w-uCam)*uZ+uMid); }`;
export const SHIP_FS = `#version 300 es
precision highp float; in vec2 vU,vW; out vec4 o; uniform sampler2D uTex,uDmg,uNoise; uniform vec3 uL,uSun,uAmb,uRim; uniform float uTs,uBase,uDark,uHolo,uT,uHasD,uAlpha,uBurn,uGrey,uChar; uniform vec3 uTint; uniform vec4 uCut; uniform vec4 uP[4]; uniform vec3 uPc[4]; uniform vec2 uAx; ${RELIEF}
vec4 T(vec2 p,float l){ return textureLod(uTex,p,l); }
void main(){ float l0=uBase; vec4 c=T(vU,l0); vec3 dm=uHasD>.5?texture(uDmg,vU).rgb:vec3(0);
 if(uHolo>.01){ float a1=T(vU,l0+1.).a, e=exp2(l0+1.)/uTs; float ed=clamp(abs(T(vU+vec2(e,0),l0+1.).a-T(vU-vec2(e,0),l0+1.).a)+abs(T(vU+vec2(0,e),l0+1.).a-T(vU-vec2(0,e),l0+1.).a),0.,1.); float ln=.55+.45*sin(gl_FragCoord.y*1.1-uT*5.); vec3 h=uTint*(ed*1.5+a1*(.16+.5*lu(c))*ln); float al=(ed*.8+a1*.3)*uAlpha; if(uHolo>.99){ o=vec4(h*uAlpha,al*.55); return; } }
 if(c.a<.004) discard; float cut=1., glow=0.; if(uCut.w>.5){ float n=texture(uNoise,vec2(vU.x*1.7,uCut.z)).r*.16+texture(uNoise,vec2(vU.x*6.,uCut.z+.3)).b*.05-.1; float a=vU.y+n; float lo=smoothstep(uCut.x-.003,uCut.x+.003,a), hi=smoothstep(uCut.y+.003,uCut.y-.003,a); cut=lo*hi; if(cut<.02) discard; if(uCut.x>.01) glow+=exp(-abs(a-uCut.x)*46.); if(uCut.y<.99) glow+=exp(-abs(a-uCut.y)*46.); }
 vec3 alb=c.rgb/c.a*mix(.3,1.,smoothstep(.6,.97,T(vU,l0+1.7).a)); float ld=max(l0+.6,log2(uTs/300.)),e=exp2(ld)/uTs, lf=max(l0,log2(uTs/34.)),f=exp2(lf)/uTs;
 vec2 g=vec2(lu(T(vU+vec2(e,0),ld))-lu(T(vU-vec2(e,0),ld)),lu(T(vU+vec2(0,e),ld))-lu(T(vU-vec2(0,e),ld))), a=vec2(T(vU+vec2(f,0),lf).a-T(vU-vec2(f,0),lf).a,T(vU+vec2(0,f),lf).a-T(vU-vec2(0,f),lf).a);
 if(uHasD>.5){ float k=1./512.; g+=vec2(texture(uDmg,vU-vec2(k,0)).r-texture(uDmg,vU+vec2(k,0)).r,texture(uDmg,vU-vec2(0,k)).r-texture(uDmg,vU+vec2(0,k)).r)*.9; }
 vec3 N=normalize(vec3(-(g*1.55+a*1.15),.8)); float l1=lu(vec4(alb,1.)); vec4 bl=T(vU,max(l0,lf-1.6)); float blur=lu(bl)/max(.05,bl.a), em=smoothstep(.12,.34,l1-blur)*smoothstep(.42,.78,l1);
 alb=mix(alb,vec3(l1)*vec3(.92,1.,1.12),uGrey); alb=mix(alb,alb*.2,clamp(dm.g+uChar,0.,.92)); alb=mix(alb,vec3(.012,.011,.012),smoothstep(.25,.75,dm.r)); em*=(1.-dm.g)*(1.-dm.r)*(1.-uChar);
 float ed=smoothstep(.45,.98,c.a); vec3 L=normalize(uL); float nl=mix(.32,max(0.,dot(N,L)),ed); vec3 H=normalize(L+vec3(0,0,1)); float sp=pow(max(0.,dot(N,H)),26.)*.5*smoothstep(.1,.5,l1)*(1.-dm.g)*ed;
 vec3 col=alb*(uSun*pow(nl,1.15)*1.75+uAmb)+sp*uSun; col+=alb*uRim*pow(max(0.,1.-N.z),1.3)*1.6;
 for(int i=0;i<4;i++){ if(uP[i].w<=0.) continue; vec2 d=uP[i].xy-vW; float R=uP[i].z, r=length(d)/R; vec2 q=vec2(dot(d,uAx),dot(d,vec2(-uAx.y,uAx.x)))/R; vec3 pl=normalize(vec3(q.x,q.y,.28)); col+=(alb+.05)*uPc[i]*uP[i].w*max(0.,dot(N,pl))/(1.+r*r*6.)*smoothstep(1.8,.4,r); }
 col+=alb*em*(1.6*(1.-uDark)); col*=1.-.3*uDark; col=mix(col,col*vec3(.72,.86,1.12),uDark);
 float fl=.7+.6*texture(uNoise,vU*3.+uT*.05).r; col+=vec3(2.6,.62,.1)*dm.b*dm.b*fl*1.5; col+=vec3(3.4,1.1,.25)*glow*uBurn*fl;
 if(uHolo>.01) col=mix(col,uTint*(.2+l1),uHolo); o=vec4(col,1.)*c.a*cut*uAlpha; }`;
/** Schild: Hülle dicht um den Umriss, je Seite so hell wie ihr Rest, Treffer laufen als Wellen darüber */
export const SHIELD_FS = `#version 300 es
precision highp float; in vec2 vU,vW; out vec4 o; uniform sampler2D uTex,uNoise; uniform float uTs,uT,uOn,uPx; uniform vec3 uCol; uniform vec4 uSec; uniform vec4 uHit[8]; uniform float uAsp;
float A(vec2 p,float l){ vec2 q=clamp(p,.002,.998); float d=length(p-q); return textureLod(uTex,q,l).a*exp(-d*22.); }
void main(){ vec2 p=(vU-.5)*1.3+.5; float lm=log2(uTs/36.); float b=.5*A(p,lm)+.3*A(p,lm-1.)+.2*A(p,lm+.8); float edge=smoothstep(.02,.14,b)*(1.-smoothstep(.2,.52,b)), body=smoothstep(.05,.3,b); if(edge+body<.004) discard; vec2 c=p-.5; float a=atan(c.x,-c.y);
 float f=max(0.,cos(a)), r=max(0.,cos(a-1.5708)), h=max(0.,cos(a-3.14159)), l=max(0.,cos(a+1.5708)); vec4 w=pow(vec4(f,r,h,l),vec4(1.6)); float s=dot(w,uSec)/max(.001,dot(w,vec4(1.)));
 float hx=texture(uNoise,p*2.6+vec2(0.,uT*.012)).a, grid=smoothstep(.42,.56,hx); float line=smoothstep(.02,.09,b)*(1.-smoothstep(.09,.2,b)); float v=(line*.5+edge*.12*(.4+grid))*s*uOn*(.42+.1*sin(uT*1.7+a*3.)); vec3 col=uCol*v;
 for(int i=0;i<8;i++){ float t=uHit[i].z; if(t<0.||t>1.1) continue; vec2 d=p-uHit[i].xy; float r=length(d); float k=uHit[i].w; float ring=exp(-sqr((r-t*.34)*34.))*exp(-t*3.2), blot=exp(-r*r*130.)*exp(-t*6.)*2.6; float m=(edge*1.7+body*.3)*k; col+=(uCol*(ring*(1.1+grid*1.3)+blot*.9)+vec3(1.)*blot*.7)*m; }
 o=vec4(col*1.5,0.); }`;
/** Schadensbild: Krater, Ruß und Glut, in eine Fläche je Schiff gestempelt */
export const STAMP_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uNoise; uniform vec4 uS4;
void main(){ vec2 u=vU*2.-1.; float n=texture(uNoise,u*.21+uS4.x).r-.5, m=texture(uNoise,u*.55+uS4.x+.4).r-.5; float r=length(u)*(1.+n*1.1+m*.5); float hole=smoothstep(.3,.17,r)*uS4.y; float soot=smoothstep(1.,.12,r)*(.5+n)*uS4.z; float ray=sqr(max(0.,texture(uNoise,vec2(atan(u.y,u.x)*.159*3.+uS4.x,.2)).g-.45))*2.2*smoothstep(1.,.3,length(u)); soot+=ray*uS4.z; float cr=pow(texture(uNoise,u*.8+uS4.x+.2).g,3.); float heat=(smoothstep(.4,.24,r)*smoothstep(.08,.22,r)*(.55+m)+cr*smoothstep(.75,.2,r)*.9)*uS4.w; o=vec4(hole,clamp(soot,0.,.9),heat,1.)*1.; }`;

/** Teilchen: Glühen 0, Feuer 1, Rauch 2, Funke 3, Ring 4, Düse 5, Geschoss 6, Splitter 7, Blitzstern 8, Welle 9 */
/** beleuchteter Bereich unserer Empfänger: Dreiecke in Metern, v = Helligkeit */
export const MASK_VS = `#version 300 es
in vec2 aP; in float aA; ${CAM} out float vA;
void main(){ gl_Position=scr((aP-uCam)*uZ+uMid); vA=aA; }`;
export const MASK_FS = `#version 300 es
precision highp float; in float vA; out vec4 o; void main(){ o=vec4(vA*vA*(3.-2.*vA)); }`;
export const FX_VS = `#version 300 es
in vec2 aP; in vec4 aA; in vec4 aB; in vec4 aC; ${CAM} uniform float uMin; out vec2 vP; flat out vec4 vC; flat out vec4 vK; flat out float vS;
void main(){ float c=cos(aB.x),s=sin(aB.x); vec2 S=max(aA.zw*uZ,vec2(aB.y<.5||aB.y>2.5&&aB.y<3.5||aB.y>5.5&&aB.y<6.5?uMin:.5)); vec2 q=aP*S; vec2 r=vec2(c*q.x-s*q.y,s*q.x+c*q.y); gl_Position=scr((aA.xy-uCam)*uZ+uMid+r); vP=aP; vC=aC; vK=aB; vS=S.x; }`;
export const FX_FS = `#version 300 es
precision highp float; in vec2 vP; flat in vec4 vC; flat in vec4 vK; flat in float vS; out vec4 o; uniform sampler2D uNoise; uniform float uT; uniform vec3 uL;
void main(){ int k=int(vK.y+.5); float r=length(vP),age=vK.z,sd=vK.w; vec3 c=vC.rgb; float a=vC.a;
 if(k==0){ float g=exp(-r*r*5.)*smoothstep(1.,.6,r); float co=exp(-r*r*38.)*smoothstep(110.,24.,vS); o=vec4((c*g+vec3(1.)*co*.8*g)*a,0.); return; }
 if(k==1){ if(r>1.) discard; vec2 q=vP*.34+sd*7.; float n=texture(uNoise,q+age*.05).r, m=texture(uNoise,q*2.3-age*.09).g; float d=smoothstep(1.,.12,r+(.56-n)*2.1+(.5-m)*(.35+.6*age)); if(d<.01) discard; float heat=clamp((1.-age*1.05)*(.45+n*.85+m*.35)*(1.25-r*.7),0.,1.5); vec3 f=mix(vec3(.05,.03,.03),vec3(.9,.18,.03),smoothstep(.08,.38,heat)); f=mix(f,vec3(2.3,.95,.22),smoothstep(.35,.72,heat)); f=mix(f,vec3(2.7,2.,1.15),smoothstep(.8,1.2,heat)); f=mix(f,f.brg*vec3(1.1,1.,1.6)*.9,step(1.5,c.r)); d*=smoothstep(1.,.72,age); o=vec4(f*d*a,d*a*mix(.25,.85,smoothstep(.2,.8,age))); return; }
 if(k==2){ if(r>1.) discard; vec2 q=vP*.17+sd*5.; float n=texture(uNoise,q+age*.04).r, l=texture(uNoise,q+uL.xy*.03+age*.04).r; float d=smoothstep(1.,.05,r+(.55-n)*1.6)*smoothstep(1.,.35,age)*smoothstep(0.,.08,age); float lit=clamp(.5+(n-l)*7.,0.,1.4); vec3 s=c*(.35+lit); s+=vec3(1.6,.5,.1)*sqr(max(0.,1.-age*3.))*n; o=vec4(s*d*a,d*a); return; }
 if(k==3){ float y=abs(vP.y), x=vP.x; float g=exp(-y*y*7.)*smoothstep(-1.,.75,x)*smoothstep(1.,.9,x); o=vec4(mix(c,vec3(1.6),smoothstep(.55,1.,x)*exp(-y*y*30.))*g*a*(1.-age),0.); return; }
 if(k==4){ float n=texture(uNoise,vec2(atan(vP.y,vP.x)*.159*2.+sd,.4)).r; float w=mix(.2,.022,sqrt(age)), e=r-(1.-w); float g=(exp(-sqr(e/w*2.4))+.12*smoothstep(.55,1.,r))*(.35+.9*n)*smoothstep(1.,.985,r)*pow(1.-age,2.2); o=vec4(c*g*a,0.); return; }
 if(k==5){ float x=vP.x*.5+.5, y=vP.y; float n=texture(uNoise,vec2(x*.4+uT*1.6+sd,y*.12+sd)).r, w=mix(.62,.16,x)*(1.-.25*n); float g=exp(-sqr(y/w)*3.2)*pow(1.-x,1.35)*(.75+.5*n), co=exp(-sqr(y/(w*.36))*3.)*pow(max(0.,1.-x*1.7),1.2), dia=.5+.5*sin(x*42.-uT*3.); o=vec4((c*g*1.25+vec3(1.4)*co*(.85+.35*dia*(1.-x)))*a*smoothstep(0.,.02,x),0.); return; }
 if(k==6){ float x=vP.x, y=abs(vP.y); float t=smoothstep(-1.,.8,x), tip=smoothstep(1.,.86,x); float g=exp(-y*y*5.)*t*t*tip, co=exp(-y*y*60.)*smoothstep(-.35,.7,x)*tip; o=vec4((c*g*1.1+vec3(2.6)*co)*a,0.); return; }
 if(k==7){ vec2 q=vP*vec2(1.,1.25+1.5*fract(sd*7.3)); float r2=length(q), an=atan(q.y,q.x)+sd*20.; float st=floor(an*1.6+sd*5.)/1.6; float e=.42+.5*fract(sin(st*12.7+sd*91.)*437.6); float f=fract(an*1.6+sd*5.); e*=.82+.18*abs(f-.5)*2.; if(r2>e) discard; float pl=fract(sin(floor(an*1.1+sd*3.)*7.1+sd*53.)*91.3); float l=.2+.95*pl; vec3 s=c*l*(.6+.8*texture(uNoise,q*.6+sd).b); float ho=sqr(max(0.,1.-age*1.6)); s+=vec3(2.6,.7,.12)*ho*(.25+.75*texture(uNoise,q*.35+sd*3.).g)*pl; o=vec4(s*a,a)*smoothstep(1.,.8,age); return; }
 if(k==8){ float g=exp(-r*r*9.), s=exp(-abs(vP.y)*42.)*exp(-abs(vP.x)*3.4)+exp(-abs(vP.x)*42.)*exp(-abs(vP.y)*3.4)*.6; o=vec4((c*g*1.3+mix(c,vec3(1.),.5)*s+vec3(2.)*exp(-r*r*70.))*a*smoothstep(1.,.5,r),0.); return; }
 float an=atan(vP.y,vP.x); float n=texture(uNoise,vec2(an*.159*6.,.6)).r; float d=(1.-r)*vS, g=exp(-d*d*.02)*1.1+exp(-max(0.,d)/70.)*.3*(.6+.8*n); g*=smoothstep(1.,1.-1.5/vS,r); o=vec4(c*g*a,0.); }`;

/** Leuchten: helle Stellen weichzeichnen (Verkleinern mit 13 Proben, Vergrößern mit weichem Dreieck) */
export const DOWN_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst;
vec3 S(vec2 d){ return texture(uTex,vU+d*uPx).rgb; }
void main(){ vec3 c=S(vec2(0))*.125+(S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1)))*.125+(S(vec2(-2,0))+S(vec2(2,0))+S(vec2(0,-2))+S(vec2(0,2)))*.0625+(S(vec2(-2,-2))+S(vec2(2,-2))+S(vec2(-2,2))+S(vec2(2,2)))*.03125; if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); if(!(l>=0.)) { c=vec3(0); l=0.; } c*=smoothstep(.62,1.35,l); c=min(c,vec3(9.)); } o=vec4(c,1.); }`;
export const UP_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uK;
void main(){ vec3 c=texture(uTex,vU).rgb*4.; for(int i=0;i<4;i++){ vec2 d=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1); c+=texture(uTex,vU+d*uPx).rgb*2.; vec2 e=i==0?vec2(1,1):i==1?vec2(-1,1):i==2?vec2(1,-1):vec2(-1,-1); c+=texture(uTex,vU+e*uPx).rgb; } o=vec4(c/16.*uK,1.); }`;
/** fertiges Bild: Leuchten, Tonwerte, Randabdunklung, Korn; uScope: Fernrohrbild mit Rauschen nach Wissensstand */
export const FINAL_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uTex,uBloom,uNoise; uniform vec2 uRes; uniform float uT,uGlow,uVig,uScope,uBad,uHurt,uHit,uSeeK,uStorm; uniform vec2 uHatch; uniform sampler2D uSee; uniform vec3 uLift,uGain;
vec3 tone(vec3 x){ x=max(x,0.); return (x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); }
void main(){ vec2 u=vU; float b=uBad; if(uScope>.5){ float ln=floor(u.y*uRes.y/3.); float j=texture(uNoise,vec2(ln*.013,uT*.7)).r-.5; u.x+=j*b*.09+step(.985,fract(sin(floor(uT*6.)*12.9+ln*.02)*43.7))*b*.05; float px=mix(1.,18.,smoothstep(.3,1.,b)); if(b>.32) u=(floor(u*uRes/px)+.5)*px/uRes; }
 vec2 ca=(u-.5)*(uHit*.012+(uScope>.5?b*.012:.0008)); vec3 c=vec3(texture(uTex,u+ca).r,texture(uTex,u).g,texture(uTex,u-ca).b)+texture(uBloom,u).rgb*uGlow; vec2 d=vU-.5;
 // Sonnensturm: Teilchen ziehen in Bahnen durchs Bild, alles flimmert warm
 if(uStorm>.01){ vec2 w=vU*vec2(uRes.x/uRes.y,1.); vec2 s=vec2(w.x*.8+w.y*.6,w.y*.8-w.x*.6); float a=texture(uNoise,vec2(s.x*.22-uT*.55,s.y*5.)).r, e=texture(uNoise,vec2(s.x*.05-uT*.12,s.y*.35)).g; float k=pow(max(0.,a*1.35-.42),3.)*2.6*(.35+e)+max(0.,e-.35)*.22; c+=vec3(1.,.58,.24)*k*uStorm*.55; c*=1.+.05*uStorm*sin(uT*31.)*e; }
 // wohin unsere Empfänger nicht reichen, liegt die Karte im Dunkeln: hinter Monden, Feldern und Wolken fällt ein Schatten
 // (rot: erreicht, grün: ohne Hindernis erreichbar; der Unterschied ist der Schatten und bekommt eine feine Schraffur)
 if(uSeeK>0.){ vec2 q=texture(uSee,vU).rg; float m=q.r, w=clamp(q.g-q.r,0.,1.); float l=dot(c,vec3(.3,.55,.15)); vec3 dk=mix(c,vec3(l)*vec3(.72,.92,1.2),.6)*.36; float h=abs(fract((gl_FragCoord.x-gl_FragCoord.y+uHatch.x)/uHatch.y)-.5)*uHatch.y; dk=mix(dk,dk*.42+vec3(.012,.028,.04)+vec3(.05,.1,.13)*(1.-smoothstep(.4,1.5,h)),w); c=mix(c,mix(dk,c*1.14+vec3(.004,.008,.01),m),uSeeK); } c*=1.-uVig*smoothstep(.2,1.,dot(d,d)*2.1); c=tone(c*.86)*uGain+uLift*(1.-smoothstep(0.,.5,c));
 float n=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)*.016; c+=vec3(.5,.02,.03)*uHurt*smoothstep(.12,.62,dot(d,d));
 if(uScope>.5){ float l=dot(c,vec3(.3,.55,.15)); c=mix(c,vec3(.45,.95,1.)*(l*1.25+.02),.25+.55*b); c+=(n-.5)*(.05+b*.42); c*=.93+.07*sin(gl_FragCoord.y*1.6); c*=1.-.5*smoothstep(.16,.5,dot(d,d)); } o=vec4(c,1.); }`;
