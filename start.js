/* Startbild: Der Tokeh läuft beim Öffnen von unten nach oben durchs Bild, hält kurz an und verschwindet oben. Dahinter lädt die App.
   Er besteht aus einem Foto in Teilen (laeufer.webp: Körper gerade gebogen, Beine, Füße, Zunge). Jedes Bild hängt nur von der Zeit ab.
   Maße in Fotopunkten: 1480 lang, Blick im Foto nach unten. K rechnet in Punkte auf dem Schirm um. */
{
'use strict';
// Wo jedes Teil auf dem Bogen liegt: x, y, w, h auf dem Bogen, x0, y0 im Foto, d: gedreht, J: Gelenke. k: Körper, h: Hinterbeine, v: Vorderbein, f und p: Füße, z: Zunge
const TEILE={q:1.2,B:[512,2048],k:{x:2,y:2,w:308,h:1803,L:1492.21,v0:5,vm:128},hl:{x:314,y:2,w:269,h:190,x0:266.03,y0:516,d:1,J:[[313,602],[450,607],[452,545]]},vl:{x:314,y:275,w:246,h:150,x0:247.6,y0:989.5,d:1,J:[[284,1052],[386,1020],[409,1077]]},hr:{x:314,y:525,w:284,h:180,x0:56,y0:526,d:1,J:[[245,605],[139,610],[137,545]]},fl:{x:314,y:813,w:189,h:190,x0:395,y0:426,d:0,J:[[452,545],[463,520]]},fr:{x:314,y:1007,w:185,h:200,x0:31,y0:432,d:0,J:[[137,545],[126,512]]},pl:{x:314,y:1211,w:215,h:179,x0:334.5,y0:1036,d:1,J:[[409,1077],[418,1100]]},z:{x:314,y:1430,w:26,h:84},breite:{s:[0,24,48,72,96,120,144,168,192,216,240,264,288,312,336,360,384.1,408.1,432.1,456.1,480.1,504.1,528.1,552.1,576.1,600.1,624.1,648.1,672.1,696.1,720.1,744.1,768.1,792.1,816.1,840.1,864.1,888.1,912.1,936.1,960.1,984.1,1008.1,1032.1,1056.1,1080.1,1104.2,1128.2,1152.2,1176.2,1200.2,1224.2,1248.2,1272.2,1296.2,1320.2,1344.2,1368.2,1392.2,1416.2,1440.2,1464.2,1488.2],r:[2.3,25.4,39,47.6,67.7,75.9,87.6,96.9,100.5,97.7,94.5,86.5,74.4,73,77,82.5,87.3,95.6,102.1,104.5,106.7,108.9,111.7,110.4,107.8,105.4,99.7,94.8,87,75.1,64.8,58.6,52.8,48.9,48,47.7,47,50.1,52.8,54.6,55.3,53.6,52.4,51.1,48.3,45.5,42.4,39.3,36.8,34.2,31.6,29.6,27.8,24.7,22.1,20.1,18.1,16,12.8,11.8,11.3,12.4,11.4],l:[2.1,29.4,50.3,64.9,77.5,88.6,97.8,105.5,107.6,106.6,101.6,86.8,68.8,70.3,75,82.6,91.6,101.3,103.5,102.6,103.7,105.2,105.8,106.9,109.5,108.9,107.3,102.5,94.8,77,61,54.7,49.6,45.4,41.5,42.6,48.9,51.3,54.8,55.7,55,52.9,49.9,47.6,46.1,44.6,42.9,41.3,38.8,36.2,32.1,28.5,25.7,23.3,21.3,20.3,19,17.8,17,15.1,11.9,8.1,4.4]}};
const startbild=(el,bild,A,W,H,D)=>{
  const c=el.querySelector('canvas');c.width=Math.round(W*D);c.height=Math.round(H*D);
  const g=c.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false});if(!g)return null;
  const PI=Math.PI,TAU=PI*2,kl=(x,a=0,b=1)=>x<a?a:x>b?b:x,wei=x=>(x=kl(x))*x*(3-2*x),mi=(a,b,t)=>a+(b-a)*t,um=a=>Math.atan2(Math.sin(a),Math.cos(a)),{sin,cos,hypot,atan2,max,min,sqrt,exp,floor}=Math;
  const K=min(H*.66,W*1.5)/1480,LANG=A.k.L,VORN=318,HINTEN=768,KOPF=236,SCHRITT=620,STAND=.55,AUS=.33; // SCHRITT: Weg je Takt, STAND: Anteil, den ein Fuß am Boden bleibt, AUS: wie weit sich Schulter und Hüfte drehen
  // ---- Weg des Mauls ----
  const weg=(()=>{const P=[[.02,1.25],[.24,1.03],[.60,.70],[.505,.27],[.45,.0],[.51,-.38],[.50,-1]],n=P.length,pt=i=>P[kl(i,0,n-1)],X=[],Y=[],S=[0];
    for(let i=0;i<n-1;i++)for(let j=0;j<60;j++){const t=j/60,[a,b,e,d]=[pt(i-1),pt(i),pt(i+1),pt(i+2)],f=k=>.5*(2*b[k]+(e[k]-a[k])*t+(2*a[k]-5*b[k]+4*e[k]-d[k])*t*t+(3*b[k]-a[k]-3*e[k]+d[k])*t*t*t);X.push(f(0)*W);Y.push(f(1)*H)}
    for(let i=1;i<X.length;i++)S.push(S[i-1]+hypot(X[i]-X[i-1],Y[i]-Y[i-1]));const E=S.length-1;
    return{bei(s){let a=0,b=E;while(b-a>1){const m=a+b>>1;S[m]<=s?a=m:b=m}const l=S[b]-S[a]||1,t=(s-S[a])/l,u=max(0,min(E-1,a)),v=max(0,u-1),z=min(E,u+2),f=kl(t),r=(i,j)=>atan2(Y[j]-Y[i],X[j]-X[i]),w0=r(v,u+1),w1=r(u,z);return{x:mi(X[a],X[b],t),y:mi(Y[a],Y[b],t),w:w0+um(w1-w0)*f}},
      laengeBei(y){let i=0;while(i<E&&Y[i]>y)i++;return S[i]}}})();
  // ---- Zeit und Strecke ----
  const T0=.10,T1=.84,T2=.68,T3=.84,ENDE=T0+T1+T2+T3,SK=SCHRITT*K,P=1.5,Q=1.75;
  const s0=weg.laengeBei(H*1.03),halt=weg.laengeBei(H*.27),s1=(Math.round((halt/SK-.03)*2)/2+.03)*SK,s2=weg.laengeBei(0)+LANG*K*1.05;
  const strecke=t=>t<T0?s0+(t-T0)*(s1-s0)*P/T1:t<T0+T1?s0+(s1-s0)*(1-(1-(t-T0)/T1)**P):t<T0+T1+T2?s1:s1+(s2-s1)*kl((t-T0-T1-T2)/T3)**Q;
  // Pause: 0 beim Laufen, 1 im Stand
  const ruhe=t=>wei((t-T0-T1+.04)/.26)*(1-wei((t-T0-T1-T2-.02)/.16));
  const dreh=t=>AUS*(1-.42*ruhe(t))*cos(TAU*strecke(t)/SK);
  // ---- Beine ----  s: Seite (rechts 1), d: Stelle am Körper, o: Gelenk seitlich, r: Fuß seitlich, v: Versatz im Takt, z: Richtung der Zehen, m: Fuß eher vor oder hinter dem Gelenk
  const ecke=(T,x,y)=>{const q=A.q,u=(x-T.x0)*q,v=(y-T.y0)*q;return T.d?[(T.x+T.h-v)/A.B[0],(T.y+u)/A.B[1]]:[(T.x+u)/A.B[0],(T.y+v)/A.B[1]]};
  const netz=(T,nx,ny)=>{const p=[],e=[];for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const x=T.x0+(T.w-1)/A.q*i/nx,y=T.y0+(T.h-1)/A.q*j/ny;p.push([x,y,...ecke(T,x,y)]);if(i&&j){const k=j*(nx+1)+i;e.push(k,k-1,k-nx-1,k-1,k-nx-2,k-nx-1)}}return{p,e}};
  const bein=(o,TB,TF,achse,spiegel)=>{const sp=x=>spiegel?-x:x,J=TB.J.map(q=>[sp(q[0]),q[1]]),F=[sp(TF.J[1][0]),TF.J[1][1]],nb=netz(TB,12,9),nf=netz(TF,10,10);for(const n of[nb,nf])for(const q of n.p)q[0]=sp(q[0]);
    const[a,b,e]=J,r=(p,q)=>{const x=q[0]-p[0],y=q[1]-p[1],l=hypot(x,y);return{x:x/l,y:y/l,l,w:atan2(y,x)}},k1=r(a,b),k2=r(b,e),bx=k1.x+k2.x,by=k1.y+k2.y,bl=hypot(bx,by);
    for(const q of nb.p){const x=q[0]-b[0],y=q[1]-b[1],w=wei((x*bx/bl+y*by/bl)/60+.5);q.push(w,mi((-x*k1.y+y*k1.x)/o.dick[0],(-x*k2.y+y*k2.x)/o.dick[1],w),x*k1.x+y*k1.y+k1.l)}
    return{...o,J,k1,k2,nb,nf,F,achse:spiegel?PI-achse:achse,seite:k1.x*k2.y-k1.y*k2.x>0?1:-1,q:[F[0]-e[0],F[1]-e[1]]}};
  const G=PI/180,B=[
    bein({s:-1,d:HINTEN,o:24,r:168,v:.5,z:62*G,m:-18,g:1.12,f:1.05,hinten:1,dick:[52,30]},A.hl,A.fl,303*G,0),
    bein({s:1,d:HINTEN,o:24,r:168,v:0,z:62*G,m:-18,g:1.24,f:1.05,hinten:1,dick:[52,30]},A.hr,A.fr,203*G,0),
    bein({s:-1,d:VORN,o:46,r:150,v:0,z:24*G,m:10,g:1.14,f:1,hinten:0,dick:[36,28]},A.vl,A.pl,80*G,0),
    bein({s:1,d:VORN,o:46,r:150,v:.5,z:24*G,m:10,g:1.14,f:1,hinten:0,dick:[36,28]},A.vl,A.pl,80*G,1)];
  const anker=(b,n)=>{const p=weg.bei((n+b.v)*SK+STAND*SK/2-b.d*K+b.m*K);return{x:p.x-sin(p.w)*b.s*b.r*K,y:p.y+cos(p.w)*b.s*b.r*K,w:p.w+b.s*b.z}};
  const fuss=(b,s)=>{const u=s/SK-b.v,n=floor(u),f=u-n,a=anker(b,n);if(f<STAND)return{...a,hoch:0,roll:0};
    const e=anker(b,n+1),p=(f-STAND)/(1-STAND),t=wei(p),h=sin(PI*p),w=a.w+um(e.w-a.w)*t,bo=(b.hinten?30:20)*K*h,q=w-b.s*b.z;return{x:mi(a.x,e.x,t)-sin(q)*b.s*bo,y:mi(a.y,e.y,t)+cos(q)*b.s*bo,w:w+b.s*(b.hinten?.75:.5)*sin(PI*min(1,p*1.25)),hoch:h,roll:wei(p/.16)*(1-wei((p-.42)/.42))}};
  // ---- Rückenlinie ----
  const N=124,V0=A.k.v0,DS=(LANG+2*V0)/N,iS=Math.round((VORN+V0)/DS),br=(a,s)=>{const x=kl(s/(A.breite.s[1]-A.breite.s[0]),0,a.length-1.001),i=floor(x);return mi(a[i],a[i+1],x-i)};
  const rue=(t,s,kopf,schub)=>{const w=[],R=[],y=dreh(t),ru=ruhe(t);
    for(let i=0;i<=N;i++){const d=-V0+i*DS,p=weg.bei(s+schub-d*K);let q;
      if(d<VORN)q=y*mi(.22,1,wei((d-KOPF)/(VORN-KOPF)))+kopf*(1-wei((d-KOPF+6)/90));
      else if(d<HINTEN)q=y*cos(PI*(d-VORN)/(HINTEN-VORN));
      else{const u=(d-HINTEN)/(LANG-HINTEN);q=-mi(1,1.75,u)*dreh(t-.20*u)+ru*(.55*u*u+.16*u*u*sin(TAU*1.1*(t-T0-T1)))}
      w.push(p.w+q);R.push(null)}
    const p=weg.bei(s+schub-(iS*DS-V0)*K);R[iS]=[p.x,p.y];for(let i=iS-1;i>=0;i--){const a=(w[i]+w[i+1])/2;R[i]=[R[i+1][0]+cos(a)*DS*K,R[i+1][1]+sin(a)*DS*K]}for(let i=iS+1;i<=N;i++){const a=(w[i]+w[i-1])/2;R[i]=[R[i-1][0]-cos(a)*DS*K,R[i-1][1]-sin(a)*DS*K]}
    return{R,w,bei(d){const x=(d+V0)/DS,i=floor(x),f=x-i;return{x:mi(R[i][0],R[i+1][0],f),y:mi(R[i][1],R[i+1][1],f),w:mi(w[i],w[i+1],f)}}}};
  // ---- Licht: von rechts oben, dazu blauer Schein vom Hintergrund ----
  const LX=.46,LY=-.48,LZ=.747,hell=(nx,ny,nz,k=1)=>{const l=max(0,nx*LX+ny*LY+nz*LZ);return[(.27+1.0*l)*k,(.33+.93*l)*k,(.46+.80*l)*k]};
  const rund=(u,rx,ry,flach)=>{u=kl(u,-1,1);const a=u*flach,b=sqrt(max(0,1-u*u))+.12,l=hypot(a,b);return[rx*a/l,ry*a/l,b/l]};
  // ---- Zeichnen ----
  const V=new Float32Array(60000);let nv=0;const I=[];const punkt=(x,y,u,v,f,h)=>{V.set([x,y,u,v,f[0],f[1],f[2],h],nv*8);return nv++};
  const formen=(t,s)=>{nv=0;I.length=0;const zt=t-T0-T1,schub=(zt>0?exp(-zt/.11)*sin(zt*22)*7*K*2.2:0)-(wei((zt-T2+.13)/.12)*(1-wei((zt-T2)/.10)))*13*K,
      kopf=zt>0?(wei((zt-.10)/.15)*.24-wei((zt-.36)/.17)*.40+wei((zt-T2+.05)/.14)*.16)*(zt<T2+.4?1:0):0,L=rue(t,s,kopf,schub);
    for(const b of B){const F=fuss(b,s),p=L.bei(b.d),S=[p.x-sin(p.w)*b.s*b.o*K,p.y+cos(p.w)*b.s*b.o*K],gf=b.f*K*(1+.05*F.hoch),rf=F.w-b.achse,cf=cos(rf),sf=sin(rf),k=b.g*K;
      const Z=[F.x-(b.q[0]*cf-b.q[1]*sf)*gf,F.y-(b.q[0]*sf+b.q[1]*cf)*gf];let l1=b.k1.l*k,l2=b.k2.l*k,dx=Z[0]-S[0],dy=Z[1]-S[1],e=hypot(dx,dy),dehn=1;if(e>(l1+l2)*.985){dehn=min(e/((l1+l2)*.985),1.25);l1*=dehn;l2*=dehn}
      const w0=atan2(dy,dx),q=kl(e,Math.abs(l1-l2)*1.05+1,(l1+l2)*.985),x=(l1*l1-l2*l2+q*q)/(2*q),h=sqrt(max(0,l1*l1-x*x))*-b.seite,E=[S[0]+cos(w0)*x-sin(w0)*h,S[1]+sin(w0)*x+cos(w0)*h],Y=[S[0]+cos(w0)*q,S[1]+sin(w0)*q];
      const w1=atan2(E[1]-S[1],E[0]-S[0])-b.k1.w,w2=um(atan2(Y[1]-E[1],Y[0]-E[0])-b.k2.w-w1),kd=k*dehn;let o=nv;
      // Fuß: die Zehen ziehen sich beim Abheben ein. Er hängt am Bein, auch wenn es einmal nicht ganz reicht
      const fx=F.x+Y[0]-Z[0],fy=F.y+Y[1]-Z[1],lf=hell(0,0,1,.98);
      for(const n of b.nf.p){let x=n[0]-b.F[0],y=n[1]-b.F[1];const r=hypot(x,y),r2=r>30?30+(r-30)*(1-.36*F.roll):r,m=r?r2/r:1;x*=m*gf;y*=m*gf;punkt(fx+x*cf-y*sf,fy+x*sf+y*cf,n[2],n[3],lf,5+26*F.hoch)}
      for(const i of b.nf.e)I.push(o+i);o=nv;
      for(const n of b.nb.p){const a=w1+w2*n[4],ca=cos(a),sa=sin(a),x=(n[0]-b.J[1][0])*kd,y=(n[1]-b.J[1][1])*kd,ax=mi(b.k1.w,b.k2.w,n[4]),nx=-sin(ax),ny=cos(ax);
        const r=rund(n[5],nx*ca-ny*sa,nx*sa+ny*ca,.8),nah=.40+.60*wei((n[6]-14)/78);punkt(E[0]+x*ca-y*sa,E[1]+x*sa+y*ca,n[2],n[3],hell(r[0],r[1],r[2],nah),mi(24,12,n[4])+8*F.hoch)}
      for(const i of b.nb.e)I.push(o+i)}
    const zu=zt>0?wei((zt-.24)/.09)*(1-wei((zt-.44)/.10)):0;if(zu>.02){const o=nv,n=10,z=A.z,w0=L.w[2],p0=L.bei(14),l=(18+40*zu)*K,bg=-(.15+1.15*wei((zt-.27)/.16));let x=p0.x,y=p0.y,w=w0;for(let i=0;i<=n;i++){const u=i/n,b=14.5*K,f=hell(sin(w)*.25,-cos(w)*.25,.95,mi(.55,1.08,wei(u*2.2)));for(const s of[-1,1])punkt(x-sin(w)*s*b,y+cos(w)*s*b,(z.x+(s>0?z.w-1:1))/A.B[0],(z.y+1+(z.h-2)*(1-u))/A.B[1],f,10);if(i){const k=o+i*2;I.push(k,k+1,k-2,k+1,k-1,k-2)}w=w0+bg*(u+.5/n)*(u+.5/n)*1.5;x+=cos(w)*l/n;y+=sin(w)*l/n}}
    const ab=I.length,o=nv,SP=[-1.2,-.92,-.62,-.3,0,.3,.62,.92,1.2],nsp=SP.length,atem=1+.010*ruhe(t)*sin(TAU*2.1*zt);
    for(let i=0;i<=N;i++){const d=-V0+i*DS,[x,y]=L.R[i],w=L.w[i],rx=-sin(w),ry=cos(w),hr=br(A.breite.r,d),hl=br(A.breite.l,d),bauch=1+(atem-1)*wei((d-330)/120)*(1-wei((d-640)/120)),v=(A.k.y+i*DS*A.q)/A.B[1],hoehe=.62*(hr+hl)/2*mi(1,.8,wei((d-HINTEN)/300))+8;
      for(const u of SP){const hw=u<0?hl:hr,m=Math.abs(u)>1?Math.sign(u)*(hw+13):u*hw,r=rund(u,rx,ry,.78);punkt(x+rx*m*bauch*K,y+ry*m*bauch*K,(A.k.x+(m+A.k.vm)*A.q)/A.B[0],v,hell(r[0],r[1],r[2]),hoehe)}
      if(i)for(let j=1;j<nsp;j++){const k=o+i*nsp+j;I.push(k,k-1,k-nsp,k-1,k-nsp-1,k-nsp)}}
    return ab};
  const prog=(v,f)=>{const p=g.createProgram();for(const[a,q]of[[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const s=g.createShader(a);g.shaderSource(s,q);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(p,s)}g.bindAttribLocation(p,0,'p');g.bindAttribLocation(p,1,'t');g.bindAttribLocation(p,2,'c');g.linkProgram(p);return p};
  const VS='attribute vec2 p,t;attribute vec4 c;uniform vec2 g;uniform vec3 o;varying vec2 u;varying vec3 f;void main(){vec2 q=(p+o.xy*c.w)/g*2.-1.;gl_Position=vec4(q.x,-q.y,0,1);u=t;f=c.rgb;}';
  const haut=prog(VS,'precision mediump float;uniform sampler2D b;varying vec2 u;varying vec3 f;void main(){vec4 t=texture2D(b,u);vec3 q=pow(t.rgb/max(t.a,.004),vec3(2.2))*f;gl_FragColor=vec4(pow(min(q,1.),vec3(.4545)),1)*t.a;}'),
    dunkel=prog(VS,'precision mediump float;uniform sampler2D b;uniform float a;varying vec2 u;varying vec3 f;void main(){gl_FragColor=vec4(0,0,0,texture2D(b,u).a*a);}'),
    VQ='attribute vec2 p,t;varying vec2 u;void main(){gl_Position=vec4(p*2.-1.,0,1);u=p;}',
    weich=prog(VQ,'precision mediump float;uniform sampler2D b;uniform vec2 r;varying vec2 u;void main(){float s=texture2D(b,u).a*.204;s+=(texture2D(b,u+r*1.41).a+texture2D(b,u-r*1.41).a)*.304;s+=(texture2D(b,u+r*3.29).a+texture2D(b,u-r*3.29).a)*.094;gl_FragColor=vec4(0,0,0,s);}'),
    lege=prog(VQ,'precision mediump float;uniform sampler2D b;uniform float a;varying vec2 u;void main(){float s=texture2D(b,u).a*a;gl_FragColor=vec4(vec3(.004,.016,.055)*s,s);}');
  const tex=(w,h,q)=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);if(q){g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,q);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)}else{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)}
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);return t};
  const foto=tex(0,0,bild),sw=Math.ceil(W/2.6),sh=Math.ceil(H/2.6),puf=[0,1].map(()=>{const t=tex(sw,sh),f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);return{t,f}});
  const vb=g.createBuffer(),ib=g.createBuffer(),qb=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,qb);g.bufferData(g.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),g.STATIC_DRAW);const ort=(p,n)=>(p.o=p.o||{})[n]||(p.o[n]=g.getUniformLocation(p,n));
  const flaeche=p=>{g.useProgram(p);g.bindBuffer(g.ARRAY_BUFFER,qb);g.enableVertexAttribArray(0);g.disableVertexAttribArray(1);g.disableVertexAttribArray(2);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0)};
  const male=(t,s)=>{const ab=formen(t,s);g.bindBuffer(g.ARRAY_BUFFER,vb);g.bufferData(g.ARRAY_BUFFER,V.subarray(0,nv*8),g.DYNAMIC_DRAW);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),g.DYNAMIC_DRAW);g.enable(g.BLEND);
    const netzAn=()=>{g.bindBuffer(g.ARRAY_BUFFER,vb);for(const[i,n,o]of[[0,2,0],[1,2,8],[2,4,16]]){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,32,o)}};
    // Schatten klein zeichnen und weich machen: versetzt für das Licht, dazu dunkel direkt unter ihm
    g.bindFramebuffer(g.FRAMEBUFFER,puf[0].f);g.viewport(0,0,sw,sh);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);netzAn();g.useProgram(dunkel);g.bindTexture(g.TEXTURE_2D,foto);g.uniform2f(ort(dunkel,'g'),W,H);
    for(const[f,a]of[[1,.62],[.35,.5]]){g.uniform3f(ort(dunkel,'o'),-LX/LZ*K*f,-LY/LZ*K*f,0);g.uniform1f(ort(dunkel,'a'),a);g.drawElements(g.TRIANGLES,I.length,g.UNSIGNED_SHORT,0)}
    g.disable(g.BLEND);for(let i=0;i<4;i++){const z=puf[(i+1)%2];g.bindFramebuffer(g.FRAMEBUFFER,z.f);flaeche(weich);g.bindTexture(g.TEXTURE_2D,puf[i%2].t);const r=(i<2?.8:1.35)*K/.38;g.uniform2f(ort(weich,'r'),i%2?0:r/sw,i%2?r/sh:0);g.drawArrays(g.TRIANGLE_STRIP,0,4)}
    g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,c.width,c.height);g.enable(g.BLEND);flaeche(lege);g.bindTexture(g.TEXTURE_2D,puf[0].t);g.uniform1f(ort(lege,'a'),.78);g.drawArrays(g.TRIANGLE_STRIP,0,4);
    netzAn();g.useProgram(haut);g.bindTexture(g.TEXTURE_2D,foto);g.uniform2f(ort(haut,'g'),W,H);g.uniform3f(ort(haut,'o'),0,0,0);g.drawElements(g.TRIANGLES,I.length,g.UNSIGNED_SHORT,0)};
  return{ENDE,KOPF:ENDE+.03,zeiten:{T0,T1,T2,T3},zeichne(t){g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,c.width,c.height);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);if(t>=T0&&t<ENDE+.02)male(t,strecke(t));el.style.opacity=1-wei((t-(ENDE-.24))/.30)},
    frei(){const x=g.getExtension('WEBGL_lose_context');x&&x.loseContext()}}
};

/* ---------- Ablauf beim Öffnen ----------
   Das Startbild deckt die App zu, bis sie mit ihren Daten gezeichnet ist und der Tokeh durch ist. Es fällt weg, wenn es in den
   Einstellungen aus ist, wenn das Gerät Bewegung reduzieren soll, ohne WebGL, nach einem Tipp oder wenn etwas zu lange dauert:
   Dann ist einfach die App da. app.js ruft bereit() und hört auf „startweg“, das kommt, sobald die App zu sehen ist. */
const el=document.getElementById('start'),kl=document.body.classList,foto=new Image(),uhren=[];
let bild=null,t=0,vorher=0,puffer=600,weg=false,fotoDa=false,appDa=false,breit=0,hoch=0;
const lage=window.STARTBILD={an:true,oben:'#0e2246',bereit(){appDa=true;los()}}; // oben: Farbe für die Statusleiste
const zeigen=()=>{if(!lage.an)return;lage.an=false;lage.oben='';document.dispatchEvent(new Event('startweg'))};
// Erst wenn er oben hinaus ist, schaut der Kopf auf „Füttern“ von oben herein
const kopf=()=>{if(kl.contains('startet')){kl.remove('startet');kl.add('herein');setTimeout(()=>kl.remove('herein'),700)}};
// Den Speicher gibt er erst später frei, denn das kann kurz haken, und gerade kommt der Kopf herein
function ende(sanft){if(weg)return;weg=true;uhren.forEach(clearTimeout);zeigen();kopf();
  const fort=()=>{el.remove();if(bild)setTimeout(bild.frei,1500)};if(!sanft)return fort();el.style.transition='opacity .18s';el.style.opacity=0;setTimeout(fort,200)}
// Einmal vorab zeichnen, damit der erste Schritt nicht hakt
function aufbauen(){breit=el.clientWidth;hoch=el.clientHeight;try{bild=startbild(el,foto,TEILE,breit,hoch,Math.min(3,devicePixelRatio||1));if(bild)bild.zeichne(Math.max(t,bild.zeiten.T0))}catch{bild=null}if(!bild)ende(true)}
function los(){if(weg||bild||!fotoDa||!appDa)return;aufbauen();if(weg)return;kl.add('startet');uhren.push(setTimeout(ende,7000,true));requestAnimationFrame(schritt)}
// Ist das Gerät kurz beschäftigt, läuft er danach weiter, statt zu springen. Mehr als 600 ms länger dauert es dadurch nie
function schritt(z){if(weg)return;const d=vorher?z-vorher:0,k=Math.min(d,Math.max(50,d-puffer));puffer-=d-k;t+=k/1000;vorher=z;
  try{bild.zeichne(t)}catch{return ende()}
  if(t>bild.ENDE-.24)zeigen();if(t>=bild.KOPF)kopf();if(t>bild.ENDE+.07)return ende();requestAnimationFrame(schritt)}
let aus=matchMedia('(prefers-reduced-motion:reduce)').matches;try{aus=aus||localStorage.getItem('tokeh.start')==='0'}catch{}
if(aus)ende();else{
  foto.onload=()=>{fotoDa=true;los()};foto.onerror=()=>ende(true);foto.src='laeufer.webp';
  el.addEventListener('click',()=>ende(true));
  el.firstElementChild.addEventListener('webglcontextlost',()=>ende());
  document.addEventListener('visibilitychange',()=>{if(bild&&document.visibilityState!=='visible')ende()});
  // Gedreht: Schluss. Nur die Höhe anders, weil iOS die Seite beim Öffnen noch einrichtet: in der neuen Größe weiter
  addEventListener('resize',()=>{if(!bild||weg)return;if(el.clientWidth!==breit)ende();else if(el.clientHeight!==hoch)aufbauen()});
  // Daten noch nicht gelesen? Nach einer halben Sekunde läuft er trotzdem los. Bild noch nicht da? Dann geht es ohne ihn weiter
  document.addEventListener('DOMContentLoaded',()=>uhren.push(setTimeout(lage.bereit,500),setTimeout(()=>bild||ende(true),1500)));
}
}
