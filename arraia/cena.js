// Maré de Luz — desenho em WebGL2, sem biblioteca.
// Quadro: objetos → céu → mar translúcido → luzes, tudo em HDR; depois brilho (bloom) e revelação da cor.
(raiz => {
'use strict';
const L = raiz.Logica, M = raiz.Modelos, { TAU, prende, mistura, suave } = L, { sin, cos, PI, max, min, abs, exp } = Math;
const cor = M.cor;

// ---------- as seis luzes da travessia ----------
const LUZES = {
  poente: { zen: '#1c1350', mid: '#a82a6c', hor: '#ff8a3a', sol: '#ff9a48', forca: 3.4, disco: .105, el: 5.5, az: 3, nuvem: '#ff8d7a', nub: .62, fundo: '#2b1650', raso: '#d0486e', espuma: '#ffd9c0', estrela: .25, boreal: 0, chuva: 0, bio: .25, ilha: 1, pedra: '#6a3d55', topo: '#8a4a5a' },
  noite: { zen: '#030a20', mid: '#0a2048', hor: '#22588a', sol: '#cfe4ff', forca: 1.5, disco: .06, el: 21, az: -5, nuvem: '#1c3c66', nub: .36, fundo: '#020d1e', raso: '#0b6f8e', espuma: '#8fd8ea', estrela: 1, boreal: 0, chuva: 0, bio: 1, ilha: 1, pedra: '#22374f', topo: '#2d5a66' },
  tempestade: { zen: '#0b1118', mid: '#17252d', hor: '#415a57', sol: '#c8e0c8', forca: .7, disco: .0, el: 12, az: 4, nuvem: '#28383d', nub: 1, fundo: '#06161a', raso: '#23706a', espuma: '#cfe3dc', estrela: 0, boreal: 0, chuva: 1, bio: .35, ilha: .3, pedra: '#2c3638', topo: '#3f5148' },
  boreal: { zen: '#050820', mid: '#0c264a', hor: '#2c7484', sol: '#d8fff2', forca: 1.6, disco: .045, el: 17, az: -9, nuvem: '#1d4f66', nub: .22, fundo: '#04122a', raso: '#129a92', espuma: '#c8fff0', estrela: 1, boreal: 1, chuva: 0, bio: .6, ilha: .6, pedra: '#7fb4cc', topo: '#e8fbff' },
  amanhecer: { zen: '#2c5aa6', mid: '#e07f92', hor: '#ffc27c', sol: '#ffd890', forca: 2.4, disco: .085, el: 7, az: -3, nuvem: '#ffd9c8', nub: .55, fundo: '#0f4a68', raso: '#3cc0ac', espuma: '#fff6ea', estrela: 0, boreal: 0, chuva: 0, bio: 0, ilha: 1, pedra: '#8a6a72', topo: '#7a9a5c' },
  tropico: { zen: '#0a55c8', mid: '#39a8ee', hor: '#cdf4f0', sol: '#fff6d8', forca: 1.9, disco: .07, el: 33, az: 7, nuvem: '#ffffff', nub: .6, fundo: '#03477c', raso: '#10d2bc', espuma: '#f2fffc', estrela: 0, boreal: 0, chuva: 0, bio: 0, ilha: 1, pedra: '#8d7f6c', topo: '#3f9a4a' },
};
const PAL = L.ETAPAS.map(e => { const o = {}; for (const [k, v] of Object.entries(LUZES[e.id])) o[k] = typeof v === 'string' ? cor(v) : v; return o; });
const misturaPal = (a, b, f) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((x, i) => mistura(x, b[k][i], f)) : mistura(a[k], b[k], f); return o; };

// ---------- shaders ----------
const CAB = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 uVP; uniform vec3 uCam; uniform float uT;
uniform vec3 uZen,uMid,uHor,uSol,uDir,uNuvem,uFundo,uRaso,uEspuma,uArr,uBrilho;
uniform vec4 uCeu; // disco, nuvens, estrelas, aurora
uniform vec4 uMais; // bio, ilhas, relâmpago, deriva
uniform sampler2D uR;
vec3 ceu(vec3 d){
  float y=max(d.y,0.);
  vec3 c=mix(uHor,uMid,smoothstep(0.,.26,y)); c=mix(c,uZen,smoothstep(.1,.72,y));
  float s=max(dot(d,uDir),0.);
  return c+uSol*(pow(s,7.)*.035*(1.-.8*uCeu.z)+pow(s,48.)*.085+pow(s,420.)*.16)+uMais.z*vec3(.55,.65,.8)*(.4+y);
}
vec3 nevoa(vec3 c,vec3 p){ vec3 v=p-uCam; float d=length(v); vec3 h=normalize(vec3(v.x,max(v.y,0.)*.4+d*.012,v.z)); return mix(c,ceu(h),1.-exp(-pow(d/330.,1.7))); }
`;
const MAR = `
uniform vec3 uF; uniform vec4 uOnda; uniform vec2 uMiudo;
const vec4 A0=vec4(${L.ONDAS.map(o => o[0].toFixed(3)).join(',')},0.),K0=vec4(${L.ONDAS.map(o => (TAU / o[1]).toFixed(6)).join(',')},0.),X0=vec4(${L.ONDAS.map(o => o[2].toFixed(4)).join(',')},0.);
vec3 mar(float x,float z){ // altura, d/dx, d/dz
  vec3 f=z*K0.xyz+x*X0.xyz+uF; float m=mix(uOnda.x,uOnda.y,smoothstep(uOnda.z,uOnda.w,z));
  float s=dot(A0.xyz,sin(f))*m; vec3 c=A0.xyz*cos(f)*m; float g=1.+${(2 * L.CRISTA).toFixed(3)}*s;
  vec3 r=vec3(s+${L.CRISTA.toFixed(3)}*s*s,dot(c,X0.xyz)*g,dot(c,K0.xyz)*g);
  float a=x*.31+z*.17+uT*1.5+uMiudo.x,b=x*-.23+z*.29+uT*1.1+uMiudo.y;
  r+=vec3(.17*sin(a)+.15*sin(b),.053*cos(a)-.035*cos(b),.029*cos(a)+.043*cos(b));
  return r; }
`;
const VS_MAR = CAB + MAR + `
layout(location=0) in vec2 aG; out vec3 vP; out vec3 vN; out float vH;
void main(){ float z=-26.+860.*pow(aG.y,2.6),x=aG.x*(34.+(z+26.)*.78);
  vec3 h=mar(x,z); vH=h.x; vP=vec3(x,h.x,-z); vN=normalize(vec3(-h.y,1.,h.z)); gl_Position=uVP*vec4(vP,1.); }`;
const FS_MAR = CAB + `
in vec3 vP; in vec3 vN; in float vH; out vec4 o; uniform vec4 uTx; uniform vec4 uSomb; uniform float uFebre;
void main(){
  vec3 v=vP-uCam; float d=length(v); v/=d; float zf=-vP.z;
  vec2 a=vec2(vP.x/23.,zf/23.+uTx.x),b=vec2(vP.x/8.1,zf/8.1+uTx.y),c=vec2(vP.x/61.,zf/61.+uTx.z);
  vec4 t1=texture(uR,a+vec2(uT*.012,uT*.02)),t2=texture(uR,b.yx*vec2(1.,-1.)+vec2(-uT*.03,uT*.021)),t3=texture(uR,c-uT*.004);
  vec2 r=((t1.zw-.5)*.85+(t2.zw-.5)*.6)*exp(-d*.006)+(t3.zw-.5)*.25;
  vec3 n=normalize(vN+vec3(r.x,0.,r.y));
  float f=.02+.98*pow(1.-max(dot(n,-v),0.),5.); f=min(f,.86);
  vec3 R=reflect(v,n); R.y=abs(R.y)+.02; R=normalize(R);
  float s=max(dot(R,uDir),0.);
  vec3 esp=ceu(R)+uSol*(pow(s,900.)*9.+pow(s,140.)*1.1);
  // luz atravessando a crista
  float cr=smoothstep(-5.,8.,vH),contra=pow(max(dot(v,normalize(vec3(uDir.x,.1,uDir.z))),0.),3.),face=smoothstep(-.1,.45,n.z);
  vec3 corpo=mix(uFundo,uRaso,cr*cr*.55+.06)+uRaso*uSol*contra*cr*face*.42;
  corpo+=uRaso*(t3.x-.5)*.12;
  vec3 col=mix(corpo,esp,f);
  // renda de espuma nas cristas
  vec4 t4=texture(uR,b*2.3+vec2(-uT*.02,uT*.015)); float renda=pow(1.-abs(t2.y*2.-1.),3.)*.55+pow(1.-abs(t4.x*2.-1.),3.)*.55; renda*=smoothstep(.30,.72,t1.x);
  float esm=smoothstep(3.6,9.5,vH+(t3.y-.5)*6.)*renda;
  float amb=dot(uMid+uHor,vec3(.33))*.5+.1;
  vec3 ec=uEspuma*(amb+uSol*.16+uMais.z*.5);
  col=mix(col,ec,clamp(esm,0.,.9)*exp(-d*.004));
  // plâncton: acende nas cristas e perto da arraia
  vec3 q=vP-uArr; float dd=dot(q,q);
  float gr=t4.y,pl=(smoothstep(.66,.95,gr)*1.5+pow(t2.x,4.)*.35)*t1.y*t1.y;
  col+=uMais.x*pl*(vec3(.05,.75,1.)*(smoothstep(1.,7.,vH)*.5)+uBrilho*2.6/(1.+dd*.045));
  col+=uBrilho*(.95/(1.+dd*.22)+.07/(1.+dd*.02))*(.2+renda*.9)*(.35+uMais.x*.65);
  // sombra: mostra onde a arraia vai cair
  vec2 k=(vP.xz-uSomb.xy)*vec2(1.,1.35); float sm=1.-smoothstep(.55,1.05,length(k)/uSomb.z); col*=1.-sm*uSomb.w;
  float aro=smoothstep(.16,0.,abs(length(k)/uSomb.z-1.15))*uSomb.w; col+=uBrilho*aro*.8;
  col=nevoa(col,vP);
  float alfa=(1.-.62*exp(-d*.045)*(1.-f))*(1.-.62*exp(-dd*.10));
  o=vec4(col,max(alfa,clamp(esm,0.,1.))); }`;

const VS_CHEIO = `#version 300 es
layout(location=0) in vec2 aP; out vec2 vU; void main(){ vU=aP*.5+.5; gl_Position=vec4(aP,1.,1.); }`;
const FS_CEU = CAB + `
in vec2 vU; out vec4 o; uniform vec3 uX,uY,uZ;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float pico(float a,float c,float w,float h,float e){ float x=abs(a-c)/w; return h*max(0.,1.-pow(x,e)); }
void main(){
  vec3 d=normalize(uZ+uX*(vU.x*2.-1.)+uY*(vU.y*2.-1.));
  if(d.y<-.02){ o=vec4(mix(uFundo,ceu(vec3(d.x,.01,d.z)),smoothstep(-.16,-.02,d.y)),1.); return; }
  vec3 c=ceu(d); float az=atan(d.x,-d.z),y=d.y;
  float s=dot(d,uDir),r=acos(clamp(s,-1.,1.));
  // estrelas
  if(uCeu.z>.01){ vec2 g=vec2(az*46.,y*52.),i=floor(g); float h=hash(i); vec2 q=fract(g)-.5-(vec2(hash(i+7.),hash(i+13.))-.5)*.7; float e=step(.80,h)*smoothstep(.09*(h-.7)*3.,0.,length(q)); c+=e*uCeu.z*(.5+.5*sin(uT*(1.+h*3.)+h*90.))*smoothstep(.05,.3,y)*vec3(1.3,1.5,1.9)*(h>.97?2.6:1.);
    float vl=texture(uR,vec2(az*.35+y*.3,y*.5-az*.2)).x*texture(uR,vec2(az*.9,y*1.1)).y; c+=uCeu.z*vl*exp(-pow((y-.55-az*.5)*3.2,2.))*vec3(.16,.2,.36); }
  // aurora boreal
  if(uCeu.w>.01){ vec3 au=vec3(0.); for(int i=0;i<3;i++){ float fi=float(i),w=texture(uR,vec2(az*.16+fi*.31+uT*.004,fi*.27+uT*.006)).x,b=.20+fi*.13+(w-.5)*.62+az*.12*(fi-1.),k=y-b; float raio=texture(uR,vec2(az*1.9+w*1.2+uT*.01,fi*.4+.02*y)).y; float f=smoothstep(-.012,.02,k)*exp(-k*(5.+fi*2.))*(.25+1.5*raio*raio); au+=f*mix(vec3(.1,1.25,.55),vec3(.55,.2,1.2),clamp(k*3.6,0.,1.)); } c+=au*uCeu.w*.8; }
  // disco do sol ou da lua
  if(uCeu.x>.005){ float q=smoothstep(uCeu.x,uCeu.x*.93,r); vec3 dc=uSol*(1.-.38*uCeu.z)*(1.25+.5*smoothstep(uDir.y-uCeu.x,uDir.y+uCeu.x,y)); dc*=mix(1.,.72+.5*texture(uR,(d.xy-uDir.xy)*3.6+.3).x,uCeu.z*step(.3,uDir.y)); c=mix(c,dc,q); }
  // nuvens altas, esticadas pela perspectiva
  float sol=max(s,0.);
  { vec2 u=vec2(d.x,-d.z)/(y+.16)*.17+vec2(uMais.w*.5,uT*.0016); float n=texture(uR,u).x*.62+texture(uR,u*2.7+.4).x*.3+texture(uR,u*6.1).y*.14,n2=texture(uR,u+uDir.xz*.035).x*.62+texture(uR,u*2.7+.4+uDir.xz*.05).x*.3;
    float m=smoothstep(.74-uCeu.y*.36,.96-uCeu.y*.30,n)*smoothstep(.06,.22,y); vec3 nc=mix(uNuvem*.55+uZen*.25,uNuvem+uSol*(.12+.5*pow(sol,8.)),clamp(.55+(n-n2)*5.,0.,1.)); nc+=uMais.z*vec3(.9,1.,1.2)*n; c=mix(c,nc,m*.86); }
  // cúmulos no horizonte
  { float z=az+uMais.w*.25,h=(texture(uR,vec2(z*.42,.21)).x-.34)*.36+(texture(uR,vec2(z*1.7,.63)).x-.5)*.10+(texture(uR,vec2(z*5.2,.37)).x-.5)*.035; h*=min(1.,uCeu.y*1.5);
    float m=smoothstep(h+.006,h-.006,y),k=clamp(y/max(h,.01),0.,1.); vec3 nc=mix(mix(uHor,uMid,.4),uNuvem+uSol*.14,k*k*.85+.1*texture(uR,vec2(z*3.,y*6.)).y); c=mix(c,nc,m*.8*step(.01,h)); }
  // serra ao longe: costões arredondados, como os da costa do Rio
  { float z=az*1.0+uMais.w,h=0.,h2=0.; float b=floor(z/1.3)*1.3,l=z-b;
    h=max(h,pico(l,.30,.050,.088,2.6)); h=max(h,pico(l,.385,.055,.036,2.)); h=max(h,pico(l,.62,.13,.05,1.6)); h=max(h,pico(l,.98,.035,.045,2.4)); h=max(h,pico(l,1.08,.09,.062,1.8));
    h+=(texture(uR,vec2(z*2.3,.8)).x-.5)*.012*step(.001,h);
    h2=(texture(uR,vec2(z*.33+.2,.5)).x-.40)*.17+(texture(uR,vec2(z*1.9,.9)).x-.5)*.03;
    vec3 base=ceu(vec3(d.x,.012,d.z)); c=mix(c,mix(base,uZen*.6+uMid*.25,.34),smoothstep(h2+.002,h2-.002,y)*uMais.y);
    c=mix(c,mix(base*.8,uZen*.45+uFundo*.3,.72*(.55+.45*smoothstep(0.,.05,y))),smoothstep(h+.0015,h-.0015,y)*uMais.y); }
  o=vec4(c,1.); }`;

const LUZ = `
vec3 ilumina(vec3 b,vec3 n,vec3 p,float e){
  vec3 v=normalize(p-uCam); float s=max(dot(n,uDir)*.6+.4,0.); s*=s;
  vec3 a=mix(uFundo*.9+uRaso*.18,uMid*.5+uZen*.5,n.y*.5+.5);
  float aro=pow(1.-max(dot(n,-v),0.),3.5);
  vec3 q=uArr-p; float dd=dot(q,q); float g=max(dot(n,q)/sqrt(dd+.01)*.6+.4,0.);
  vec3 c=b*(a*.95+uSol*s*.62+uBrilho*g*5./(1.+dd*.05)+uMais.z*vec3(.8,.95,1.1)*(.4+.6*n.y))+ceu(normalize(vec3(v.x,.12,v.z)))*aro*.38;
  return c+b*e; }`;
const VS_OBJ = CAB + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC;
uniform mat4 uM; uniform float uTipo,uV; out vec3 vP,vN; out vec4 vC; out float vY;
void main(){ vec3 p=aP,n=aN;
  if(uTipo==2.){ float k=clamp(-p.y*.42,0.,1.); p.x+=sin(uT*2.2+p.y*2.4+p.z*3.)*.28*k; p.z+=cos(uT*1.8+p.y*2.+p.x*3.)*.24*k; float b=sin(uT*3.)*.06; if(p.y>-.1){ p.xz*=1.+b*(1.-p.y); p.y*=1.-b; } }
  if(uTipo==3.){ float t=(p.z+10.)/19.; float b=uV*(t-.35)*(t-.35)*9.; p.y+=b; }
  vec4 w=uM*vec4(p,1.); vP=w.xyz; vN=mat3(uM)*n; vC=aC; vY=aP.y; gl_Position=uVP*w; }`;
const FS_OBJ = CAB + LUZ + `
in vec3 vP,vN; in vec4 vC; in float vY; out vec4 o; uniform float uTipo; uniform vec4 uAgua; uniform vec3 uTinta,uTopo; uniform float uApaga;
void main(){ vec3 n=normalize(vN),b=vC.rgb; float e=vC.a*2.6;
  if(uTipo==1.){ b=mix(b*uTinta,uTopo*(.8+.3*b),smoothstep(.45,.8,vC.a)*smoothstep(.1,.6,n.y+.25)); e=0.; }
  if(uTipo==2.||uTipo==4.) e*=1.+.3*sin(uT*3.+vP.z);
  float h=vP.y-(uAgua.x+uAgua.y*(vP.x-uAgua.w)); // altura sobre a água
  float ru=texture(uR,vec2(vP.x+vP.z-uAgua.w,vP.y+uT*.4)*.07).x;
  b*=mix(.42,1.,smoothstep(-.2,1.6+ru,h));
  vec3 c=ilumina(b,n,vP,e);
  if(uTipo<4.){ float es=smoothstep(1.1,.0,abs(h-.15+(ru-.5)*2.2)); c=mix(c,uEspuma*(dot(uMid+uHor,vec3(.33))*.6+.12+uSol*.2),es*.85*uAgua.z); }
  c=nevoa(c,vP); o=vec4(c*uApaga,uApaga); }`;

const VS_ARR = CAB + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC;
uniform mat4 uM; uniform vec4 uAsa; /* fase, amplitude, diedro, torção da cauda */ out vec3 vP,vN; out vec4 vC;
void main(){ vec3 p=aP,n=aN; float a=aC.r,s=sign(p.x);
  if(aC.a==.5){ float k=aC.g; p.x+=sin(uT*3.2-k*3.)*.22*k*k+uAsa.w*k*k*1.3; p.y+=sin(uT*2.3-k*4.)*.16*k-uAsa.y*sin(uAsa.x-2.)*.25*k; }
  else { float w=uAsa.x-a*1.5-p.z*.35; float y=(uAsa.y*sin(w)+uAsa.z)*a*a*1.45; float dy=(uAsa.y*(2.*a*sin(w)-1.5*a*a*cos(w))+uAsa.z*2.*a)*1.45/2.15;
    p.y+=y; p.x*=1.-.10*a*abs(uAsa.y*sin(w)+uAsa.z); p.z+=a*a*.22*uAsa.y*cos(w); n=normalize(vec3(n.x-dy*s*n.y,n.y,n.z)); }
  vec4 w=uM*vec4(p,1.); vP=w.xyz; vN=mat3(uM)*n; vC=vec4(aC.rg,aC.b,aC.a); gl_Position=uVP*w; }`;
const FS_ARR = CAB + LUZ + `
in vec3 vP,vN; in vec4 vC; out vec4 o; uniform vec3 uDorso,uVentre,uLuz; uniform vec4 uVida; /* energia, maré, febre, dano */
float traco(float x,float w){ return smoothstep(w,w*.35,abs(x)); }
void main(){ vec3 n=normalize(vN),v=normalize(vP-uCam); float a=vC.r,c=vC.g;
  vec3 b=mix(uDorso,uVentre,vC.b);
  // desenho das asas: veios que correm da cabeça para as pontas e pintas entre eles
  float g=0.;
  if(vC.b<.5&&vC.a<.4){
    float cv=c+a*a*.12; g=traco(fract(cv*4.2+.12)-.5,.085)*smoothstep(.07,.15,a)*smoothstep(1.,.86,c)*smoothstep(.04,.16,c);
    float nd=smoothstep(.36,.12,length(vec2(fract(a*15.)-.5,(fract(cv*4.2+.62)-.5)*1.7)))*step(.17,a)*smoothstep(.95,.8,c)*smoothstep(.1,.22,c); g=max(g*.95,nd*.75);
    g=max(g,traco(c-.03,.035)*1.1); g=max(g,smoothstep(.055,.03,length(vec2(a-.13,(c-.17)*.5)))*1.6);
    b=mix(b,uVentre,smoothstep(.10,.0,abs(a-.17-(c-.26)*.5))*smoothstep(.2,.26,c)*smoothstep(.5,.36,c)*.55);
  } else if(vC.a>=.4) g=vC.a>.9?.4:.35*(1.-c);
  else g=traco(c-.03,.03)*.6;
  float aceso=smoothstep(a-.05,a+.03,uVida.y*1.06),pulso=.8+.2*sin(uT*5.-a*7.);
  float forca=(.62+2.1*aceso*pulso)*mix(.12,1.,uVida.x)+uVida.z*1.5*(.75+.25*sin(uT*14.-a*10.));
  vec3 k=ilumina(b,n,vP+vec3(0.,60.,0.),0.)*mix(.6,1.25,dot(b,vec3(.33)));
  float aro=pow(1.-abs(dot(n,v)),4.); k+=uLuz*aro*(.15+.5*uVida.x+uVida.z*.7);
  k+=uLuz*g*forca*1.25+uLuz*uVida.z*.12;
  k=mix(k,vec3(2.,.25,.2),uVida.w*.6);
  o=vec4(k,1.); }`;

const VS_PTO = CAB + `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aS; layout(location=2) in vec4 aC; uniform float uAlt; out vec4 vC; out float vT,vF;
void main(){ float d=length(aP-uCam); gl_Position=uVP*vec4(aP,1.); vec4 q=uVP*vec4(aP+(uCam-aP)/max(d,.01)*min(1.6,d*.4),1.); gl_Position.z=q.z/q.w*gl_Position.w; gl_PointSize=min(500.,aS.x*uAlt/max(.6,gl_Position.w)); vC=aC; vT=aS.y; vF=exp(-pow(d/360.,1.7)); }`;
const FS_PTO = `#version 300 es
precision highp float; in vec4 vC; in float vT,vF; out vec4 o; uniform float uT;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q),k;
  if(r>1.) discard;
  if(vT<1.) { k=pow(1.-r,1.6); o=vec4(vC.rgb*k,vC.a*k)*vF; } // névoa e borrifo
  else { float a=(vT-1.)*6.283+uT*1.3; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); vec2 s=abs(m*q); float e=max(0.,1.-r)*(.018/(s.x*s.y+.014)); // luz viva
    float nu=smoothstep(.30,.16,r); k=nu*1.5+e*.55+pow(1.-r,3.)*.5; o=vec4(mix(vC.rgb,vec3(1.6),nu*.45)*k,nu*.5)*vF; } }`;
const VS_FITA = CAB + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; out vec4 vC; void main(){ gl_Position=uVP*vec4(aP,1.); vC=aC; }`;
const FS_FITA = `#version 300 es
precision highp float; in vec4 vC; out vec4 o; void main(){ o=vC; }`;
const VS_CHUVA = CAB + `layout(location=0) in vec2 aI; uniform vec4 uCh; out float vA;
float h(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){ float i=aI.x; vec3 b=vec3(h(i)*36.-18.,h(i+91.)*34.,h(i+37.)*60.); b.y=mod(b.y-uT*46.,34.)-9.; b.z=mod(b.z+uCh.x,60.)-6.; vec3 p=vec3(uCam.x+b.x,uCam.y+b.y,uCam.z-b.z); p+=aI.y*vec3(.10,1.5,-uCh.y*.022); vA=(1.-aI.y)*uCh.z*(.25+.35*h(i+5.)); gl_Position=uVP*vec4(p,1.); }`;
const FS_CHUVA = `#version 300 es
precision highp float; in float vA; out vec4 o; uniform vec3 uHor; void main(){ o=vec4((uHor+.25)*vA,vA*.3); }`;

const FS_BAIXA = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uCorte;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; vec3 s=min(texture(uA,vU+d*uPx).rgb,vec3(12.)); if(uCorte>0.){ float l=max(s.r,max(s.g,s.b)); s*=smoothstep(uCorte,uCorte+1.1,l); s/=1.+l*.12; } c+=s; } o=vec4(c*.25,1.); }`;
const FS_SOBE = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uK;
void main(){ vec3 c=texture(uA,vU).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; c+=texture(uA,vU+d*uPx).rgb*2.; vec2 e=i<2?vec2(d.x,0.):vec2(0.,d.x); c+=texture(uA,vU+(i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.))*uPx*1.4).rgb*2.; } o=vec4(c/20.*uK,1.); }`;
const FS_FIM = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uA,uB; uniform vec4 uP; /* velocidade, febre, clarão, apagar */ uniform vec2 uC; uniform float uT,uAsp; uniform vec3 uLuz;
float hash(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
void main(){ vec2 d=vU-uC; float r=length(d*vec2(uAsp,1.)); vec3 c;
  float b=uP.x*smoothstep(.12,.75,r)*.055;
  if(b>.0015){ c=vec3(0.); float j=hash(vU*917.+uT)*.8; for(int i=0;i<6;i++){ vec2 u=vU-d*b*(float(i)+j)/6.; c+=texture(uA,u).rgb; } c/=6.; } else c=texture(uA,vU).rgb;
  c+=texture(uB,vU).rgb*(.36+uP.y*.12);
  c+=uLuz*uP.y*smoothstep(.35,.95,r)*.16;
  c*=1.-smoothstep(.45,1.15,r)*.34;
  c=mix(c,c*vec3(.35,.4,.6),uP.w); c+=uP.z;
  // revelação: contraste suave e cor preservada nas altas luzes
  c*=1.12; float l=max(c.r,max(c.g,c.b)); vec3 a=c*(2.2*c+.10)/(c*(2.05*c+.72)+.12); float l2=l*(2.2*l+.10)/(l*(2.05*l+.72)+.12); c=mix(a,c*(l2/max(l,1e-4)),.35);
  c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(hash(vU*733.+fract(uT))-.5)*.018; o=vec4(c,1.); }`;

// ---------- apoio ----------
let gl, tela, prog = {}, malhas = {}, alvo = {}, ruido, vaoCheio, vaoMar, nMar, bPto, vPto, bFita, vFita, bChuva, W = 0, H = 0, pronto = false, meio = null;
function programa(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); p[t] = x; gl.attachShader(p, x); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('shader: ' + (gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) || '') + (gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]) || '') + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nome = a.name.replace('[0]', ''); u[nome] = [gl.getUniformLocation(p, a.name), a.type]; }
  return { p, u };
}
function poe(pr, vals) {
  for (const k in vals) {
    const x = pr.u[k]; if (!x) continue; const v = vals[k], l = x[0];
    switch (x[1]) { case gl.FLOAT: gl.uniform1f(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; default: gl.uniform1i(l, v); }
  }
}
function sobeMalha(m) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
  [[3, 0], [3, 12], [4, 24]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW);
  gl.bindVertexArray(null); return { vao, n: m.i.length };
}
const vxm = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
// posição, giro (y, depois x, depois z) e escala
function modelo(x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) {
  const cy = cos(ry), s1 = sin(ry), cx = cos(rx), s2 = sin(rx), cz = cos(rz), s3 = sin(rz);
  return new Float32Array([(cy * cz + s1 * s2 * s3) * sx, cx * s3 * sx, (-s1 * cz + cy * s2 * s3) * sx, 0, (-cy * s3 + s1 * s2 * cz) * sy, cx * cz * sy, (s1 * s3 + cy * s2 * cz) * sy, 0, s1 * cx * sz, -s2 * sz, cy * cx * sz, 0, x, y, z, 1]);
}
function fazRuido() { // R e G: nuvem de ruído; B e A: inclinação da água. Tudo ladrilhável.
  const N = 256, r = L.sorteio(42), g = new Float32Array(N * N), h = new Float32Array(N * N), a = new Float32Array(N * N);
  const camada = (d, per, amp) => { const c = Array.from({ length: per * per }, () => r()); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * per, v = y / N * per, i = u | 0, j = v | 0; let f = u - i, k = v - j; f = f * f * (3 - 2 * f); k = k * k * (3 - 2 * k); const q = (m, n) => c[(n % per) * per + m % per]; d[y * N + x] += amp * mistura(mistura(q(i, j), q(i + 1, j), f), mistura(q(i, j + 1), q(i + 1, j + 1), f), k); } };
  for (const [p, m] of [[4, .5], [8, .27], [16, .14], [32, .07], [64, .035]]) { camada(g, p, m); camada(h, p * 2, m); }
  for (const [p, m] of [[6, 1], [13, .6], [27, .32], [54, .15]]) camada(a, p, m);
  const nivela = d => { let lo = 9, hi = -9; for (const v of d) { lo = min(lo, v); hi = max(hi, v); } for (let i = 0; i < d.length; i++) d[i] = (d[i] - lo) / (hi - lo); }; nivela(g); nivela(h);
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, q = (m, n) => a[((n + N) % N) * N + (m + N) % N]; px.set([g[i] * 255, h[i] * 255, prende(.5 + (q(x - 1, y) - q(x + 1, y)) * 3.4, 0, 1) * 255, prende(.5 + (q(x, y - 1) - q(x, y + 1)) * 3.4, 0, 1) * 255], i * 4); }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}

function inicia(canvas) {
  tela = canvas;
  gl = tela.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  // telas P3 (todo iPhone recente) mostram as mesmas cores mais vivas
  try { if (matchMedia('(color-gamut: p3)').matches) gl.drawingBufferColorSpace = 'display-p3'; } catch { /* sem P3 */ }
  const flut = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  meio = flut ? [gl.RGBA16F, gl.HALF_FLOAT] : [gl.RGBA8, gl.UNSIGNED_BYTE];
  prog = { mar: programa(VS_MAR, FS_MAR), ceu: programa(VS_CHEIO, FS_CEU), obj: programa(VS_OBJ, FS_OBJ), arr: programa(VS_ARR, FS_ARR), pto: programa(VS_PTO, FS_PTO), fita: programa(VS_FITA, FS_FITA), chuva: programa(VS_CHUVA, FS_CHUVA), baixa: programa(VS_CHEIO, FS_BAIXA), sobe: programa(VS_CHEIO, FS_SOBE), fim: programa(VS_CHEIO, FS_FIM) };
  ruido = fazRuido();
  malhas = { arraia: M.arraia(), rocha0: M.rocha(3), rocha1: M.rocha(11), rocha2: M.rocha(27), boiaV: M.boia(true), boiaE: M.boia(false), medusa: M.medusa(), anel: M.anel(), baleia: M.baleia(), navio: M.navio(5), farol: M.farol() };
  for (const k in malhas) malhas[k] = sobeMalha(malhas[k]);
  const vetores = (dados, uso, layout, passo) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, dados, uso); layout.forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, passo, o); }); return [v, b]; };
  [vaoCheio] = vetores(new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW, [[2, 0]], 8);
  const C = 112, Rr = 230, gr = [], id = [];
  for (let j = 0; j <= Rr; j++) for (let i = 0; i <= C; i++) gr.push(i / C * 2 - 1, j / Rr);
  for (let j = Rr - 1; j >= 0; j--) for (let i = 0; i < C; i++) { const a = j * (C + 1) + i, b = a + C + 1; id.push(a, a + 1, b, a + 1, b + 1, b); }
  [vaoMar] = vetores(new Float32Array(gr), gl.STATIC_DRAW, [[2, 0]], 8);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(id), gl.STATIC_DRAW); nMar = id.length;
  [vPto, bPto] = vetores(ptos.byteLength, gl.DYNAMIC_DRAW, [[3, 0], [2, 12], [4, 20]], 36);
  [vFita, bFita] = vetores(fitas.byteLength, gl.DYNAMIC_DRAW, [[3, 0], [4, 12]], 28);
  const ch = []; for (let i = 0; i < 620; i++) ch.push(i, 0, i, 1);
  [bChuva] = vetores(new Float32Array(ch), gl.STATIC_DRAW, [[2, 0]], 8);
  gl.bindVertexArray(null);
  pronto = true; W = 0; alvo = {}; return true;
}

function alvos(w, h) {
  for (const k of ['msaa', 'cor', ...(alvo.nv || [])]) { const a = typeof k === 'string' ? alvo[k] : k; if (a) { gl.deleteFramebuffer(a.f); if (a.t) gl.deleteTexture(a.t); (a.rb || []).forEach(r => gl.deleteRenderbuffer(r)); } }
  const tex = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, meio[0], w, h, 0, gl.RGBA, meio[1], null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const am = min(4, gl.getParameter(gl.MAX_SAMPLES)), f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, am, meio[0], w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
  gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, am, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
  // aparelho que aceita o formato mas não o desenha: refaz em 8 bits
  if (meio[0] === gl.RGBA16F && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(f); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); alvo = {}; meio = [gl.RGBA8, gl.UNSIGNED_BYTE]; return alvos(w, h); }
  alvo = { msaa: { f, rb: [c, d] }, cor: tex(w, h), nv: [] };
  for (let i = 0, a = w >> 1, b = h >> 1; i < 6 && b > 12; i++, a >>= 1, b >>= 1) alvo.nv.push(tex(max(2, a), max(2, b)));
}
function tamanho(w, h, escala) {
  w = max(2, Math.round(w * escala)); h = max(2, Math.round(h * escala));
  if (w === W && h === H) return; W = w; H = h; tela.width = w; tela.height = h; alvos(w, h);
}

// ---------- partículas e rastros ----------
const NP = 900, part = [], ptos = new Float32Array((NP + 260) * 9), fitas = new Float32Array(7 * 2 * 400);
function particula(o) { if (part.length >= NP) part.shift(); part.push(Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 18, vida: 1, t: 0, tam: 1, c: [1, 1, 1], a: 0, cresce: 0 }, o)); }
const rastro = [];

// ---------- câmera ----------
const cam = { x: 0, y: 6, d: 14, rola: 0, treme: 0, fov: 1.2, olha: 0, mostra: 0 };
function reinicia() { part.length = 0; rastro.length = 0; cam.treme = 0; }

// e: { g: jogo, t, dt, arraia: {dorso, luz, ventre}, menu: 0..1, clarao, apaga, calmo }
let molha = 0, raio = 0, proxRaio = 3, derrete = 0, vida = 1, danoV = 0, febreV = 0, asaF = 0, asaA = .4, inclina = 0, nariz = 0, trovao = null;
function desenha(e) {
  if (!pronto || gl.isContextLost()) return;
  const g = e.g, p = g.p, dt = e.dt, t = e.t, et = L.etapaEm(p.z), pal = misturaPal(PAL[et.a], PAL[et.b], et.f), menu = e.menu;
  const zr = z => -(z - p.z), tt = t % 4000;
  // superfície como aparece: a onda do jogo mais a ondulação miúda do shader
  const vista = (x, z) => L.mar(x, z) + .17 * sin(x * .31 + z * .17 + tt * 1.5) + .15 * sin(x * -.23 + z * .29 + tt * 1.1);
  // tempo ruim
  raio *= exp(-dt * 7);
  if (pal.chuva > .5 && (proxRaio -= dt) < 0) { raio = e.calmo ? .25 : 1.5; proxRaio = 2.5 + Math.random() * 6; trovao?.(); }
  if (raio > .4 && Math.random() < dt * 12 && !e.calmo) raio = 1.3;
  derrete += p.v * dt * .00006;

  // corpo da arraia
  febreV = mistura(febreV, g.febre > 0 ? (g.febre < 1.4 ? .5 + .5 * sin(t * 22) : 1) : 0, 1 - exp(-dt * 8));
  vida = mistura(vida, g.apagando ? .04 : .25 + .75 * g.energia / 100, 1 - exp(-dt * 5));
  danoV = max(0, danoV - dt * 2.4);
  const bat = p.bate, plan = !p.agua && p.vy < 0 ? 1 : 0;
  asaA = mistura(asaA, bat > 0 ? .8 : p.agua ? .34 + p.fundo * .1 : .12, 1 - exp(-dt * 10)); asaF += dt * (bat > 0 ? 17 : p.agua ? 5.5 + p.v * .03 : 2.6);
  const ang = Math.atan2(p.vy, p.v); nariz = mistura(nariz, ang * .9, 1 - exp(-dt * 12)); inclina = mistura(inclina, prende(p.vx * .034, -.95, .95), 1 - exp(-dt * 10));
  const py = p.y + (p.agua ? .42 : .42) - 1.05 * p.fundo, vp = [p.x, py, 0];
  const intens = (.35 + .65 * vida) * (1 + febreV * .8) * (g.apagando ? .12 : 1), luz = e.arraia.luz, bril = luz.map(c => c * intens * .55);

  // câmera
  const rapido = prende((p.v - 40) / 55, 0, 1), base = L.mar(p.x, p.z - 9), sobe = max(0, p.y - base);
  const alvoY = base * .55 + p.y * .45 + 5.4 + sobe * .12 + menu * -1.6, k = 1 - exp(-dt * 5.5);
  cam.x = mistura(cam.x, p.x * .86, 1 - exp(-dt * 7)); let visada = max(alvoY, base + 3);
  for (const s of [.25, .4, .55, .7, .85]) visada = max(visada, min(alvoY + 7, (L.mar(mistura(p.x, cam.x, s), p.z - cam.d * s) + .9 - py * (1 - s)) / s));
  cam.y = mistura(cam.y, visada, visada > cam.y ? 1 - exp(-dt * 9) : k); cam.d = mistura(cam.d, 13.2 + sobe * .22 + rapido * 1.5 - menu * 3.2, k);
  cam.rola = mistura(cam.rola, e.calmo ? 0 : -p.vx * .0042, k); cam.fov = mistura(cam.fov, 1.16 + (e.calmo ? 0 : rapido * .2 + febreV * .1), k); cam.treme = max(0, cam.treme - dt * 2.2);
  cam.mostra = mistura(cam.mostra, e.mostra ? 1 : 0, k);
  cam.olha = mistura(cam.olha, prende((p.y - cam.y + 4) * .018, -.05, .32) - menu * .11, k);
  const tr = e.calmo ? 0 : cam.treme * cam.treme * .55, cx = cam.x + sin(t * 71) * tr, cy = max(cam.y + cos(t * 83) * tr, L.mar(cam.x, p.z - cam.d) + 1.7), cz = cam.d;
  // a arraia fica sempre na faixa do meio da tela, mesmo quando a câmera sobe para vencer a crista
  const mira = Math.atan2(py - cy, cz), meiaTela = Math.tan(cam.fov / 2);
  const tom = prende(-.13 + cam.olha - cam.mostra * .3, mira - Math.atan(.42 * meiaTela), mira + Math.atan((.43 + menu * .06) * meiaTela)), gir = (p.x - cam.x) * -.012, ca = cos(tom), sa = sin(tom);
  const F = [-sin(gir) * ca, sa, -cos(gir) * ca], cr = cos(cam.rola), sr = sin(cam.rola);
  let R = [cos(gir), 0, -sin(gir)], U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
  [R, U] = [R.map((v, i) => v * cr + U[i] * sr), U.map((v, i) => v * cr - R[i] * sr)];
  const asp = W / H, tv = Math.tan(cam.fov / 2) * (asp > .8 ? .8 : 1), th = tv * asp, nr = .4, fr = 1400, C = [cx, cy, cz];
  const V = new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -(R[0] * cx + R[1] * cy + R[2] * cz), -(U[0] * cx + U[1] * cy + U[2] * cz), F[0] * cx + F[1] * cy + F[2] * cz, 1]);
  const VP = vxm(new Float32Array([1 / th, 0, 0, 0, 0, 1 / tv, 0, 0, 0, 0, (fr + nr) / (nr - fr), -1, 0, 0, 2 * fr * nr / (nr - fr), 0]), V);

  const el = pal.el * PI / 180, az = pal.az * PI / 180, dir = [sin(az) * cos(el), sin(el), -cos(az) * cos(el)], frac = v => v - Math.floor(v);
  const n0 = et.n * L.TRECHO, comum = {
    uVP: VP, uCam: C, uT: tt, uZen: pal.zen, uMid: pal.mid, uHor: pal.hor, uSol: pal.sol.map(c => c * pal.forca), uDir: dir, uNuvem: pal.nuvem, uFundo: pal.fundo, uRaso: pal.raso, uEspuma: pal.espuma,
    uArr: vp, uBrilho: bril, uCeu: [pal.disco, pal.nub, pal.estrela, pal.boreal], uMais: [pal.bio, pal.ilha, raio, derrete], uR: 0,
    uMiudo: [(p.z * .17) % TAU, (p.z * .29) % TAU], uF: L.ONDAS.map(o => (p.z * TAU / o[1] + o[3]) % TAU), uOnda: [L.ETAPAS[et.a].onda, L.ETAPAS[et.b].onda, n0 + L.TRECHO - L.PASSAGEM - p.z, n0 + L.TRECHO - p.z],
  };
  const usa = (pr, extra) => { gl.useProgram(pr.p); poe(pr, comum); if (extra) poe(pr, extra); return pr; };

  gl.bindFramebuffer(gl.FRAMEBUFFER, alvo.msaa.f); gl.viewport(0, 0, W, H);
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
  gl.clearColor(...pal.fundo, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ruido);

  // objetos
  const pr = usa(prog.obj, { uTinta: pal.pedra, uTopo: pal.topo, uApaga: 1, uV: 0 }), depois = [];
  const obj = (nome, m, tipo, x, z, extra) => { const h = L.mar(x, z); poe(pr, { uM: m, uTipo: tipo, uAgua: [h, (L.mar(x + 1, z) - h), 1, x], ...extra }); gl.bindVertexArray(malhas[nome].vao); gl.drawElements(gl.TRIANGLES, malhas[nome].n, gl.UNSIGNED_INT, 0); };
  let np = 0;
  const pto = (x, y, z, tam, tipo, c, a) => { if (np >= NP + 250) return; ptos.set([x, y, z, tam, tipo, c[0], c[1], c[2], a], np++ * 9); };
  const dour = [1.5, 1.05, .42], calor = suave(.5, 1, pal.hor[0]) * .5;
  for (const q of g.ents) {
    const z = zr(q.z);
    if (q.t === 'luz') { pto(q.x, q.y + sin(t * 3 + q.s * 9) * .15, z, (q.vem ? .9 : 1.45) * prende(1 + (q.z - p.z) * .16, 0, 1), 1 + q.s * .9, calor > .2 ? [1.7, 1.5, 1.1] : dour, 0); continue; }
    if (q.z - p.z < -30 - (q.comp || 0)) continue;
    if (q.t === 'rocha') obj('rocha' + q.forma, modelo(q.x, q.y - 1.2, z, q.r, q.alt + 1.2, q.r, q.s * TAU), 1, q.x, q.z);
    else if (q.t === 'canal') {
      for (const l of [-1, 1]) { const x = q.x + l * q.meia, y = L.mar(x, q.z); obj(l > 0 ? 'boiaE' : 'boiaV', modelo(x, y + .1, z, 1.15, 1.15, 1.15, 0, sin(t * 1.3 + l) * .09, cos(t * 1.1 + l * 2) * .1), 0, x, q.z);
        const pis = .55 + .45 * (sin(t * 5 + q.s * 6) > 0 ? 1 : 0) + (q.pego ? 1.6 : 0); pto(x, y + 5, z, 3.4, 0, (l > 0 ? [1.4, .12, .08] : [.08, 1.3, .4]).map(c => c * pis), 0); }
    } else if (q.t === 'medusa') { const am = q.pego ? prende((g.t - q.pego) * 3, 0, 1) : 1, am2 = 1 - .45 * sin(am * PI) * (q.pego ? 1 : 0), y = L.mar(q.x, q.z); obj('medusa', modelo(q.x, y + .5, z, q.r * (2 - am2), q.r * am2, q.r * (2 - am2), t * .2), 2, q.x, q.z); pto(q.x, y + 1.6, z, 8, 0, [.42, .1, .32], 0); }
    else if (q.t === 'navio') obj('navio', modelo(q.x, sin(t * .5) * .3, z, 1, 1, 1, 0, sin(t * .4) * .008, sin(t * .3) * .015), 0, q.x, q.z, { uAgua: [-99, 0, 0, 0] });
    else if (q.t === 'farol') { obj('farol', modelo(q.x, 0, z, 1), 0, q.x, q.z); pto(q.x, 32, z, 16, 0, [1.3, 1.1, .7], 0); depois.push(q); }
    else if (q.t === 'baleia' && q.anda > 0 && q.anda < 1) {
      const a = q.anda, fora = q.x > 0 ? 1 : -1, bx = q.x + fora * (a - .5) * 11, zz = z - (a - .5) * 17, rx = mistura(1.05, -.95, suave(.05, .95, a)); obj('baleia', modelo(bx, q.y, zz, 1.12, 1.12, 1.12, -fora * .95, rx, fora * suave(.3, .9, a) * .8), 3, q.x, q.z, { uV: mistura(-.6, .5, a) });
      if (Math.random() < dt * 60) for (let i = 0; i < 2; i++) particula({ x: bx + (Math.random() - .5) * 8, y: L.mar(q.x, q.z) + .5, z: q.z + (a - .5) * 17 + (Math.random() - .5) * 10, vx: (Math.random() - .5) * 9, vy: 7 + Math.random() * 12, vz: (Math.random() - .5) * 6, tam: .5 + Math.random() * 1.4, vida: 1.2, c: pal.espuma.map(c => c * .5), a: .35, cresce: 1.4 });
    }
  }
  // arraia
  const Ma = modelo(p.x, py, 0, .92, .92, .92, -p.vx * .012, nariz, -inclina);
  usa(prog.arr, { uM: Ma, uAsa: [asaF, asaA, plan ? .34 : .1, prende(-p.vx * .03, -1, 1)], uDorso: e.arraia.dorso, uVentre: e.arraia.ventre, uLuz: luz, uVida: [vida, g.febre > 0 ? 1 : g.mare, febreV, danoV * (sin(t * 40) * .5 + .5)] });
  if (!(g.imune > 0 && !g.febre && sin(t * 38) > .5 && danoV <= 0)) { gl.bindVertexArray(malhas.arraia.vao); gl.drawElements(gl.TRIANGLES, malhas.arraia.n, gl.UNSIGNED_INT, 0); }

  // céu e mar
  gl.depthMask(false); usa(prog.ceu, { uX: R.map(v => v * th), uY: U.map(v => v * tv), uZ: F }); gl.bindVertexArray(vaoCheio); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.depthMask(true); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
  const agora = L.mar(p.x, p.z), alt = max(0, p.y - agora);
  usa(prog.mar, { uTx: [frac(p.z / 23), frac(p.z / 8.1), frac(p.z / 61), 0], uSomb: [p.x, -min(8, alt * .25), 1.7 + alt * .05, p.agua ? 0 : prende(alt * .3, 0, .55)], uFebre: febreV });
  gl.bindVertexArray(vaoMar); gl.drawElements(gl.TRIANGLES, nMar, gl.UNSIGNED_INT, 0);

  // luzes: tudo o que soma
  gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const an = usa(prog.obj, { uApaga: 0 });
  for (const q of g.ents) if (q.t === 'anel') {
    const u = q.pego ? prende((g.t - q.pego) * 2.2, 0, 1) : 0; if (u >= 1) continue;
    const E = q.r * (1 + u * 1.6); poe(an, { uM: modelo(q.x, q.y, zr(q.z), E, E, E, 0, 0, t * .5 + q.s * 6), uTipo: 4, uAgua: [-99, 0, 0, 0] });
    gl.blendColor(1 - u, 1 - u, 1 - u, 1); poe(an, { uApaga: 1 - u }); gl.bindVertexArray(malhas.anel.vao); gl.drawElements(gl.TRIANGLES, malhas.anel.n, gl.UNSIGNED_INT, 0);
    pto(q.x, q.y, zr(q.z), q.r * 3.4, 0, [.34 * (1 - u), .24 * (1 - u), .08 * (1 - u)], 0);
  }

  // rastros: esteira na água e fio de luz nas pontas das asas
  if (dt > 0) { rastro.push({ x: p.x, y: py, z: p.z, l: inclina, ar: molha = mistura(molha, p.agua ? 0 : 1, 1 - exp(-dt * 14)), v: p.v, f: febreV }); while (rastro.length > 70 || (rastro.length && p.z - rastro[0].z > 60)) rastro.shift(); }
  let nf = 0; const vt = (x, y, z, c, a) => { fitas.set([x, y, z, c[0], c[1], c[2], a], nf++ * 7); }, lotes = [];
  const fita = f => { const i = nf; let u = 0; const n = rastro.length; for (let j = 0; j < n && nf < 780; j++) { const q = rastro[j], id = (p.z - q.z) / 60; f(q, id, j); u++; } if (u > 1) lotes.push([i, nf - i]); };
  const esp = pal.espuma.map((c, i) => c * (.16 + (pal.mid[i] + pal.hor[i]) * .22));
  for (const l of [-1, 1]) {
    for (const [u, v] of [[.35, .75], [1.15, .75]]) fita((q, i) => { // de fora para o miolo da espuma, sumindo nas bordas
      const d = i * 60, s = prende(1 - d / 34, 0, 1) * prende(d / 1.5, 0, 1) * (1 - q.ar), z = zr(q.z), a = q.x + l * (.3 + u * (.5 + d * .13)), b = q.x + l * (.3 + v * (.5 + d * .13)); vt(a, vista(a, q.z) + .1, z, [0, 0, 0], 0); vt(b, vista(b, q.z) + .1, z, esp.map((c, k) => (c * .6 + bril[k] * .45) * s * .4), .12 * s); });
    fita((q, i) => { const s = prende(1 - i * 60 / 15, 0, 1) ** 1.6 * (.3 + .5 * prende((q.v - 34) / 40, 0, 1) + q.f * .5), y = q.y + .25 - l * q.l * -1.5, x = q.x + l * 1.75 * cos(q.l), z = zr(q.z) + .55, w = .02 + .03 * q.f; vt(x - w, y, z, luz.map(c => c * s * .55), 0); vt(x + w, y + w, z, luz.map(c => c * s * .2), 0); });
  }
  if (nf) { gl.bindBuffer(gl.ARRAY_BUFFER, bFita); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fitas, 0, nf * 7); usa(prog.fita); gl.bindVertexArray(vFita); for (const [i, n] of lotes) gl.drawArrays(gl.TRIANGLE_STRIP, i, n); }
  // facho do farol
  if (depois.length) { nf = 0; for (const q of depois) for (const m of [0, PI]) { const a = t * .7 + q.s * 9 + m, z = zr(q.z), dx = cos(a), dz = sin(a), k = .16 * (.35 + pal.estrela * .7 + pal.chuva * .8), c = [1 * k, .86 * k, .55 * k]; vt(q.x, 32, z, c, 0); vt(q.x + dx * 130 - dz * 13, 26, z + dz * 130 + dx * 13, [0, 0, 0], 0); vt(q.x + dx * 130, 33, z + dz * 130, c.map(v => v * .12), 0); vt(q.x, 32, z, c, 0); vt(q.x + dx * 130, 33, z + dz * 130, c.map(v => v * .12), 0); vt(q.x + dx * 130 + dz * 13, 38, z + dz * 130 - dx * 13, [0, 0, 0], 0); } gl.bindBuffer(gl.ARRAY_BUFFER, bFita); gl.bufferData(gl.ARRAY_BUFFER, fitas, gl.DYNAMIC_DRAW); usa(prog.fita); gl.bindVertexArray(vFita); gl.drawArrays(gl.TRIANGLES, 0, nf); }

  // borrifos
  if (dt > 0 && p.agua && p.v > 26) { const n = (p.v - 20) * .06 * (1 + p.fundo); for (let i = Math.random() < n % 1 ? Math.ceil(n) : n | 0; i > 0; i--) { const l = Math.random() < .5 ? -1 : 1; particula({ x: p.x + l * (.7 + Math.random() * .8), y: p.y + .3, z: p.z + Math.random() * 1.2, vx: l * (2 + Math.random() * 4) + p.vx * .3, vy: 2.5 + Math.random() * 4.5 + p.fundo * 2.5, vz: p.v * .72, tam: .12 + Math.random() * .3, vida: .55, c: esp.map((c, k) => c * .9 + bril[k] * .35), a: .25, cresce: .8 }); } }
  if (dt > 0 && febreV > .4) for (let i = 0; i < 2; i++) particula({ x: p.x + (Math.random() - .5) * 3.4, y: py + (Math.random() - .5), z: p.z - 1, vz: p.v * .5, vy: Math.random() * 3, vx: (Math.random() - .5) * 4, g: 0, tam: .14 + Math.random() * .3, vida: .7, c: luz.map(c => c * 1.4), a: 0 });
  for (let i = part.length - 1; i >= 0; i--) { const q = part[i]; q.t += dt; if (q.t >= q.vida) { part.splice(i, 1); continue; } q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const s = 1 - q.t / q.vida; pto(q.x, q.y, zr(q.z), q.tam * (1 + q.cresce * q.t / q.vida * 2), 0, q.c.map(c => c * s), q.a * s); }
  pto(p.x, py, 0, 7 + febreV * 5, 0, bril.map(c => c * .12), 0);
  if (np) { gl.bindBuffer(gl.ARRAY_BUFFER, bPto); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ptos, 0, np * 9); usa(prog.pto, { uAlt: H / tv * .5 }); gl.bindVertexArray(vPto); gl.drawArrays(gl.POINTS, 0, np); }
  if (pal.chuva > .02) { usa(prog.chuva, { uCh: [p.z % 60, p.v, pal.chuva, 0] }); gl.bindVertexArray(bChuva); gl.drawArrays(gl.LINES, 0, 1240); }

  // ---- revelação ----
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, alvo.msaa.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, alvo.cor.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, alvo.msaa.f); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  gl.bindVertexArray(vaoCheio); gl.useProgram(prog.baixa.p);
  let ant = alvo.cor;
  alvo.nv.forEach((n, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, n.f); gl.viewport(0, 0, n.w, n.h); gl.bindTexture(gl.TEXTURE_2D, ant.t); poe(prog.baixa, { uA: 0, uPx: [.5 / n.w, .5 / n.h], uCorte: i ? 0 : 1 }); gl.drawArrays(gl.TRIANGLES, 0, 3); ant = n; });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(prog.sobe.p);
  for (let i = alvo.nv.length - 1; i > 0; i--) { const n = alvo.nv[i], d = alvo.nv[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, n.t); poe(prog.sobe, { uA: 0, uPx: [1 / n.w, 1 / n.h], uK: .72 }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
  gl.useProgram(prog.fim.p); gl.bindTexture(gl.TEXTURE_2D, alvo.cor.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, alvo.nv[0].t);
  poe(prog.fim, { uA: 0, uB: 1, uP: [e.calmo ? 0 : rapido * .7 + febreV * .8, febreV, e.clarao || 0, e.apaga || 0], uC: [.5, .56], uT: t % 100, uAsp: asp, uLuz: luz }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE0);
  Cena.pal = pal; Cena.cam = { ...cam, visada };
  // onde um ponto do mundo aparece na tela (0..1)
  Cena.naTela = (x, y, z) => { const a = [x, y, zr(z), 1], q = i => VP[i] * a[0] + VP[i + 4] * a[1] + VP[i + 8] * a[2] + VP[i + 12]; const w = q(3); return w > 0 ? [q(0) / w * .5 + .5, .5 - q(1) / w * .5] : null; };
}

// explosões usadas pelos acontecimentos do jogo
function efeito(tipo, o) {
  const esp = (Cena.pal || PAL[0]).espuma.map(c => c * .6), rn = () => Math.random() - .5;
  if (tipo === 'agua') for (let i = 0; i < o.n; i++) { const a = Math.random() * TAU, v = o.f * (.3 + Math.random()); particula({ x: o.x + cos(a) * .8, y: o.y + .3, z: o.z + sin(a) * .8, vx: cos(a) * v * .8, vy: v * (.7 + Math.random() * .7), vz: sin(a) * v * .6 + (o.v || 0) * .7, tam: .16 + Math.random() ** 2 * .9, vida: .7 + Math.random() * .4, c: esp, a: .3, cresce: 1 }); }
  if (tipo === 'luz') for (let i = 0; i < o.n; i++) particula({ x: o.x, y: o.y, z: o.z, vx: rn() * 14 * (o.f || 1), vy: rn() * 14 * (o.f || 1), vz: rn() * 14 * (o.f || 1) + (o.v || 0), g: 3, tam: .12 + Math.random() * .4, vida: .5 + Math.random() * .4, c: o.c, a: 0 });
}
const Cena = { inicia, tamanho, desenha, efeito, reinicia, treme: v => { cam.treme = max(cam.treme, v); }, dano: () => { danoV = 1; }, aoTrovejar: f => { trovao = f; }, PAL };
raiz.Cena = Cena;
})(self);
