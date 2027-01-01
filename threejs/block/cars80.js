import { rig } from './cabin.js';
// Boxy 80s cars, modelled in code. Our own designs: sedan, coupe, wagon, cruiser. Facing +Z, metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { shared as world } from '../materials.js';
const KINDS={
 sedan:{L:4.95,hood:.92,base:[.85,-1.45],roof:[.12,-.98],H:1.43,deck:.97,top:.70},
 coupe:{L:4.85,hood:.86,base:[.62,-1.62],roof:[-.18,-.92],H:1.30,deck:.93,top:.66},
 wagon:{L:5.05,hood:.92,base:[.85,-2.36],roof:[.12,-2.12],H:1.46,deck:.97,top:.72},
 getaway:{L:4.85,hood:.95,base:[.70,-1.32],roof:[-.1,-.9],H:1.36,deck:.93,top:.66},
 patrol:{L:5.0,hood:.94,base:[.94,-1.32],roof:[.10,-.98],H:1.46,deck:.99,top:.71},
 cruiser:{L:5.15,hood:.94,base:[.85,-1.45],roof:[.10,-.98],H:1.46,deck:.99,top:.71},
};
const clean=g=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(!['position','normal','uv'].includes(k))n.deleteAttribute(k);if(!n.attributes.uv)n.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n.attributes.position.count*2),2));return n};
const bx=(w,h,d,x,y,z,r=.02)=>(Math.min(w,h,d)>r*2.2?new RoundedBoxGeometry(w,h,d,2,r):new THREE.BoxGeometry(w,h,d)).translate(x,y,z);
const bar=(a,b,t)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),g=new THREE.BoxGeometry(t,A.distanceTo(B)+t*.6,t*1.5);const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize());return g.applyQuaternion(q).translate(...A.lerp(B,.5).toArray())};
// The body is skinned over cross-sections from tail to nose, so light rolls over it: rounded corners,
// a crease along the flank, sides that lean in, a crowned bonnet, and lips round the wheel arches.
function shell(K,f,b,wz,fine){
 const sm=(a,c,x)=>{x=Math.min(1,Math.max(0,(x-a)/(c-a)));return x*x*(3-2*x)},AR=.425,zs=new Set();
 const nl=fine?44:20,na=fine?18:9;for(let i=0;i<=nl;i++)zs.add(+(b+(f-b)*i/nl).toFixed(4));
 for(const c of wz)for(let i=0;i<=na;i++)zs.add(+(c-Math.cos(i/na*Math.PI)*AR).toFixed(4));
 for(const e of[.004,.015,.035,.065,.1])zs.add(+(b+e).toFixed(4)),zs.add(+(f-e).toFixed(4));
 for(const c of wz)for(const e of[-1,1])zs.add(+(c+e*(AR+.002)).toFixed(4));for(const e of[K.base[0]-.05,K.base[1]+.05])for(const o of[-.004,.004])zs.add(+(e+o).toFixed(4));
 const Z=[...zs].sort((p,q)=>p-q),S=fine?11:8,A=fine?5:3,C=fine?9:5,pos=[],idx=[];
 const [z0,z3]=K.base,row=z=>{
  const d=Math.min(f-z,z-b),q=.11,ins=d<q?q*(1-Math.sqrt(Math.max(0,1-(1-d/q)**2))):0;
  const W=.905-.055*sm(f-.95,f,z)-.04*sm(b+.8,b,z)-ins*.9;
  let T=z>z0?K.deck+.005+(K.hood-.075-K.deck)*Math.pow((z-z0)/(f-z0),1.35):z<z3?K.deck+.02-.035*(z3-z)/(z3-b):K.deck+.015;T-=ins*.85;
  let yb=.29+.05*sm(.5,.0,d)+ins*.5,arch=0;for(const c of wz){const u=AR*AR-(z-c)**2;if(u>0){yb=Math.max(yb,.345+Math.sqrt(u));arch=1}}
  const sh=T-.06,half=[];
  for(let i=0;i<S;i++){const t=i/(S-1),y=yb+(sh-yb)*t;let x=W;if(y<.44)x-=.05*((.44-y)/.14)**2;if(y>.70)x-=.045*Math.pow((y-.70)/.24,1.4);x-=.012*Math.exp(-(((y-.655)/.03)**2));if(arch&&y-yb<.07)x+=.02*(1-(y-yb)/.07);half.push([x,y])}
  const xs=half[S-1][0];for(let i=1;i<=A;i++){const a=i/A*Math.PI/2;half.push([xs-.06*(1-Math.cos(a)),sh+.06*Math.sin(a)])}
  const xe=xs-.06;for(let i=1;i<=C;i++){const x=xe*(1-i/C),u=x/xe;const open=z<z0-.05&&z>z3+.05&&x<.75;half.push([x,open?.50:T+.026*(1-u*u)+(z>z0?.012*Math.exp(-(((x-.42)/.05)**2))*sm(f,f-.4,z):0)])}
  return[...half.map(([x,y])=>[x,y,z]),...half.slice(0,-1).reverse().map(([x,y])=>[-x,y,z])]};
 const rows=Z.map(row),n=rows[0].length;for(const l of rows)for(const p of l)pos.push(...p);
 for(let i=0;i<rows.length-1;i++)for(let k=0;k<n-1;k++){const a=i*n+k,c=a+n;idx.push(a,a+1,c,a+1,c+1,c)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 // make sure it faces outward
 {const m=Math.floor(rows.length/2)*n+Math.floor(n/2);if(g.attributes.normal.getY(m)<0){for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];g.setIndex(idx);g.computeVertexNormals()}}
 const cap=(l,dir)=>{const p=[],y=(l[0][1]+l[Math.floor(n/2)][1])/2,c=[0,y,l[0][2]];for(let k=0;k<n;k++){const a=l[k],e=l[(k+1)%n],t=dir>0?[c,a,e]:[c,e,a];p.push(...t.flat())}const h=new THREE.BufferGeometry();h.setAttribute('position',new THREE.Float32BufferAttribute(p,3));h.computeVertexNormals();return h};
 return mergeGeometries([clean(g),clean(cap(rows[rows.length-1],1)),clean(cap(rows[0],-1))]);
}
const liner=(sx,z)=>{const g=new THREE.CylinderGeometry(.42,.42,.24,16,1,true,-Math.PI/2,Math.PI).rotateX(-Math.PI/2).rotateY(Math.PI/2).translate(sx*.77,.345,z).toNonIndexed(),p=g.attributes.position;for(let i=0;i<p.count;i+=3){const a=[p.getX(i),p.getY(i),p.getZ(i)];p.setXYZ(i,p.getX(i+1),p.getY(i+1),p.getZ(i+1));p.setXYZ(i+1,...a)}g.computeVertexNormals();return g};
// A gently bowed sheet between four corners: bottom left, bottom right, top right, top left
function sheet(A,B,C,D,bow,out,nu=10,nv=5){const v=a=>new THREE.Vector3(...a);[A,B,C,D]=[A,B,C,D].map(v);const N=B.clone().sub(A).cross(D.clone().sub(A)).normalize();if(N.dot(v(out))<0)N.negate();const pos=[],idx=[];
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,t=j/nv,p=A.clone().lerp(B,u).lerp(D.clone().lerp(C,u),t).addScaledVector(N,bow*4*u*(1-u)*(1-.3*t));pos.push(p.x,p.y,p.z)}
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,c=a+nu+1;idx.push(a,a+1,c,a+1,c+1,c)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const n=new THREE.Vector3().fromBufferAttribute(g.attributes.normal,3);if(n.dot(N)<0){for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];g.setIndex(idx);g.computeVertexNormals()}return g}
export function parts(kind,fine=false){
 const K=KINDS[kind],f=K.L/2,b=-K.L/2,W=.86,wz=[1.52,-1.42],P={paint:[],glass:[],chrome:[],black:[],tyre:[],rim:[],head:[],tail:[],amber:[],two:[],bolt:[],rubber:[],plate:[],seat:[]};
 P.paint.push(shell(K,f,b,wz,fine));P.black.push(new THREE.BoxGeometry(1.3,.20,K.L-.5).translate(0,.39,0));for(const z of wz)for(const sx of[-1,1])P.black.push(liner(sx,z));
 // cabin
 const y0=K.deck,y1=K.H,w0=.80,w1=K.top-.04,[z0,z3]=K.base,[z1,z2]=K.roof,c=(x,y,z)=>[x,y,z];
 P.glass.push(sheet(c(-w0,y0,z0),c(w0,y0,z0),c(w1,y1,z1),c(-w1,y1,z1),.07,[0,.5,1]),sheet(c(-w0,y0,z3),c(w0,y0,z3),c(w1,y1,z2),c(-w1,y1,z2),.05,[0,.5,-1]));
 for(const sx of[-1,1])P.glass.push(sheet(c(sx*w0,y0,z3),c(sx*w0,y0,z0),c(sx*w1,y1,z1),c(sx*w1,y1,z2),.012,[sx,.2,0]));
 const roof=kind==='cruiser'?P.two:P.paint;{const pos=[],idx=[],nx=16,nz=14,a=z2-.07,e=z1+.07;for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const u=i/nx*2-1,t=j/nz*2-1,su=Math.sign(u)*Math.pow(Math.abs(u),.7),st=Math.sign(t)*Math.pow(Math.abs(t),.7),bowz=.035*(1-su*su);pos.push(su*(K.top+.012),y1+.012+.045*(1-su*su)*(1-.5*st*st)+.04*(1-Math.pow(Math.max(Math.abs(su),Math.abs(st)),10))-.012,(a+e)/2+st*((e-a)/2+(st>0?bowz:0)))}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const p=j*(nx+1)+i,q=p+nx+1;idx.push(p,q,p+1,p+1,q,q+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();roof.push(g)}
 for(const sx of[-1,1]){P.paint.push(bar([sx*w0,y0,z0],[sx*w1,y1,z1],.055),bar([sx*w0,y0,z3],[sx*w1,y1,z2],kind==='coupe'?.12:.085));for(const u of kind==='coupe'?[.52]:kind==='wagon'?[.33,.66]:[.5]){const za=z0+(z3-z0)*u,zb=z1+(z2-z1)*u;P.paint.push(bar([sx*(w0+.005),y0,za],[sx*(w1+.005),y1,zb],.06))}
  // doors, handles, side trim, mirror
  P.black.push(new THREE.BoxGeometry(.022,.04,1.96).translate(sx*.906,.50,.05));P.chrome.push(new THREE.BoxGeometry(.024,.008,1.96).translate(sx*.907,.523,.05),new THREE.BoxGeometry(.02,.025,.15).translate(sx*.892,.80,-.05));P.paint.push(bx(.16,.11,.09,sx*(W+.06),1.03,z0-.16));
  P.head.push(bx(.36,.15,.06,sx*.57,.69,f+.03));P.amber.push(bx(.10,.15,.07,sx*.80,.69,f+.02));P.tail.push(bx(.46,.16,.05,sx*.56,.73,b-.03));P.amber.push(bx(.10,.16,.05,sx*.28,.73,b-.028));}
 P.black.push(bx(.72,.17,.05,0,.69,f+.025),bx(1.62,.12,.1,0,.36,f-.02),new THREE.BoxGeometry(1.3,.01,.07).translate(0,K.deck+.03,z0+.09));
 for(let i=-3;i<=3;i++)P.chrome.push(new THREE.BoxGeometry(.012,.15,.06).translate(i*.1,.69,f+.03));
 if(!fine) P.chrome.push(bx(1.86,.14,.2,0,.47,f+.09,.045),bx(1.86,.14,.2,0,.47,b-.09,.045));P.plate.push(new THREE.PlaneGeometry(.36,.17).rotateY(Math.PI).translate(0,.62,b-.062));
 P.black.push(new THREE.CylinderGeometry(.035,.035,.22,10).rotateX(Math.PI/2).translate(.5,.29,b-.02));
 for(const sx of[-1,1]){P.rubber.push(bx(.42,.21,.045,sx*.57,.69,f+.012),bx(.86,.225,.03,sx*.45,.73,b-.012));P.rubber.push(bar([sx*(w0+.012),y0+.012,z0-.02],[sx*(w0+.012),y0+.012,z3+.02],.022));P.black.push(bar([sx*.18,y0+.02,z0+.03],[sx*.18-.42,y0+.1,z0-.1],.014))}
 P.rubber.push(bar([-w0,y0+.01,z0+.012],[w0,y0+.01,z0+.012],.026),bar([-w0,y0+.01,z3-.012],[w0,y0+.01,z3-.012],.026));
 for(let i=0;i<5;i++)P.black.push(new THREE.BoxGeometry(.4,.008,.012).translate(-.57,.64+i*.024,f+.062),new THREE.BoxGeometry(.4,.008,.012).translate(.57,.64+i*.024,f+.062));
 // Keep the four hero panes independent. Traffic retains its single instanced glass batch.
 if(fine) {
  ['front','rear','left','right'].forEach((key,i)=>{ P[key+'Pane']=[P.glass[i]]; });
  P.glass=[];
 }
 // seats, dashboard, wheel, parcel shelf
 const sf=K.base[0]-1.02,sb=Math.max(sf-.92,K.base[1]+.32);
 for(const sx of[-.38,.38])P.seat.push(bx(.5,.16,.5,sx,.62,sf+.16,.05),bx(.5,.62,.15,sx,.90,sf-.13,.06),bx(.26,.15,.1,sx,1.24-(1.46-K.H)*.7,sf-.16,.04));
 P.seat.push(bx(1.34,.16,.46,0,.62,sb+.14,.05),bx(1.36,.46,.16,0,.84,sb-.14,.06),bx(1.5,.16,.34,0,K.deck-.07,K.base[0]-.2,.05));P.black.push(new THREE.TorusGeometry(.17,.018,6,18).rotateX(-.35).translate(.38,K.deck+.02,sf+.60));
 if(kind==='coupe'){P.paint.push(bx(.5,.09,.62,0,K.hood-.0,1.32,.035),bx(1.52,.045,.24,0,K.deck+.13,b+.26),bx(.07,.12,.14,-.6,K.deck+.06,b+.28),bx(.07,.12,.14,.6,K.deck+.06,b+.28));P.black.push(bx(.42,.03,.02,0,K.hood+.012,1.635,.005))}
 if(kind==='cruiser'){P.black.push(bx(1.35,.05,.32,0,y1+.075,-.32),bx(1.1,.3,.06,0,.58,f+.2))}
 for(const z of wz)for(const sx of[-1,1]){P.tyre.push(new THREE.CylinderGeometry(.345,.345,.23,26).rotateZ(Math.PI/2).translate(sx*.79,.345,z));P.rim.push(new THREE.CylinderGeometry(.215,.2,.02,20).rotateZ(-sx*Math.PI/2).translate(sx*.912,.345,z));for(let i=0;i<5;i++){const a=i*1.2566;P.bolt.push(new THREE.CylinderGeometry(.036,.036,.01,8).rotateZ(Math.PI/2).translate(sx*.926,.345+Math.cos(a)*.13,z+Math.sin(a)*.13))}}
 return Object.fromEntries(Object.entries(P).filter(([,l])=>l.length).map(([k,l])=>[k,mergeGeometries(l.map(clean))]));
}
const cache={},shared={};
export function decal(text,w,h,fg,bg){const c=document.createElement('canvas');c.width=512;c.height=Math.round(512*h/w);const g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,512,c.height)}g.fillStyle=fg;g.font=`900 ${c.height*.86}px Arial Black, Arial, sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,c.height*.54,490);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.4,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}))}

// Paint that has lived: shut lines between the panels, dust along the sills, road dirt behind the wheels, faded roof.
const LINES={patrol:[1.0,-.28,-1.2],getaway:[.95,-.72,-1.3],sedan:[1.0,-.28,-1.2],coupe:[.95,-.72,-1.3],wagon:[1.0,-.28,-1.2],cruiser:[1.0,-.28,-1.2]};
export function agedPaint(m,kind='sedan'){const K=KINDS[kind],L=LINES[kind],gore=m.userData.gore={value:new THREE.Vector2()};m.onBeforeCompile=h=>{h.uniforms.uWet=world.uWet;h.uniforms.uTime=world.uTime;h.uniforms.uGore=gore;h.vertexShader='varying vec3 vO;varying vec3 vNO;varying float vId;varying float vGore;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;vNO=normal;vId=0.;vGore=0.;\n#ifdef USE_INSTANCING\nvId=dentA.y;vGore=dentB.y;\n#endif');
 h.fragmentShader=`varying vec3 vO;varying vec3 vNO;varying float vId;varying float vGore;float grime;
 uniform float uWet,uTime;uniform vec2 uGore;float ph(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y);}
 float sp(vec2 p,float d){float o=0.;for(int i=0;i<3;i++){float s=i==0?8.:i==1?21.:47.,k=i==0?.30:i==1?.55:.85;vec2 g=p*s+float(i)*7.3,c=floor(g),f=fract(g)-.5-(vec2(ph(c+3.1),ph(c+8.7))-.5)*.5;float r=(.09+.34*ph(c+5.3)*min(1.,d*1.4))*step(ph(c),d*k),w=(fwidth(g.x)+fwidth(g.y))*.7;o=max(o,mix(step(.001,r)*smoothstep(r+w*.5,r-w*.5,length(f)),d*k*.42,smoothstep(.45,1.3,w)));}return o;}
 float seam(float a,float b){float w=max(fwidth(a),.004);return 1.-smoothstep(.004,.004+w*1.2,abs(a-b));}\n`+h.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 ${kind==='cruiser'?'if(abs(vO.z+.12)<.87&&abs(vO.x)>.8)diffuseColor.rgb=vec3(.72,.70,.66);':''}
 {float side=step(.6,abs(vNO.x)),up=step(.6,vNO.y);vec2 u=side>.5?vO.zy:vO.xz;float n=pn(u*3.+vId*50.)*.6+pn(u*11.)*.4;
 float ln=0.;ln=max(ln,side*max(seam(vO.z,${L[0].toFixed(2)}),max(seam(vO.z,${L[1].toFixed(2)}),seam(vO.z,${L[2].toFixed(2)}))));ln=max(ln,side*seam(vO.y,.37));
 ln=max(ln,up*step(${(K.base[0]).toFixed(2)},vO.z)*seam(abs(vO.x),.70));ln=max(ln,up*step(vO.z,${(K.base[1]).toFixed(2)})*seam(abs(vO.x),.66));ln=max(ln,seam(vO.z,${(K.base[0]+.04).toFixed(2)})*up);
 float wheel=max(1.-smoothstep(.35,.85,distance(vO.zy,vec2(1.52,.34))),1.-smoothstep(.35,.85,distance(vO.zy,vec2(-1.42,.34))));
 grime=clamp(smoothstep(.75,.28,vO.y)*(.45+n*.7)+wheel*side*.4+up*smoothstep(.45,.8,n)*.22,0.,.85)*(.55+vId*.7);
 if(vO.z<${(K.base[0]-.03).toFixed(2)}&&vO.z>${(K.base[1]+.03).toFixed(2)}&&abs(vO.x)<.775&&vO.y<${(K.deck-.004).toFixed(3)}){diffuseColor.rgb=vec3(.035,.027,.022);ln=0.;grime=1.;}
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.085,.065),clamp(grime,0.,.8));diffuseColor.rgb*=1.-mix(.6,.34,up)*ln;diffuseColor.rgb*=mix(1.,.86+.24*n,up);
 float rust=smoothstep(.72,.8,pn(u*6.+vId*90.))*smoothstep(.6,.3,vO.y)*step(.35,vId);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.055,.02),rust*.8);grime=max(grime,rust);grime=max(grime,ln);
 // x: up the front and over the bonnet, y: along the sills behind the wheels
 if(uGore.x+uGore.y+vGore>.01){float f=smoothstep(.15,2.2,vO.z)*uGore.x,w=side*smoothstep(.75,.25,vO.y)*smoothstep(1.3,.2,min(abs(vO.z-.95),abs(vO.z+1.95)))*uGore.y,k=clamp(max(max(f,w),vGore*(.62+.5*up)),0.,1.);
 vec2 q=side>.5?vO.zy:up>.5?vO.xz:vO.xy;float patch_=.55+.75*pn(q*2.3+3.);float on=max(sp(q,clamp(k*patch_,0.,1.)),smoothstep(1.02-k*.5,1.06-k*.5,pn(q*6.)*.6+pn(q*15.)*.4))*step(.01,k);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.235,.007,.008),on*.95);grime*=1.-on;}}`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor*(1.-.28*uWet),.85,grime);').replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
 if(uWet>.3){float sd=step(.6,abs(vNO.x));vec2 u=(sd>.5?vO.zy:vO.xz)*34.;if(sd>.5)u.y+=floor(uTime*1.2+ph(vec2(floor(u.x),3.))*9.)*.0+uTime*mix(.2,2.4,ph(vec2(floor(u.x),7.)));vec2 c=floor(u),q=fract(u)-.5-(vec2(ph(c),ph(c+5.))-.5)*.5;float rr=.16+.22*ph(c+9.);if(sd>.5)q.y*=.45;float in1=step(length(q),rr)*step(.45,ph(c+2.))*(1.-smoothstep(.35,.9,fwidth(u.x)+fwidth(u.y)));
 vec3 bump=(sd>.5?vec3(0.,q.y,q.x):vec3(q.x,0.,q.y))/rr*in1;vec3 wn=normalize((viewMatrix*vec4(bump,0.)).xyz+1e-5);
 #ifdef USE_CLEARCOAT
 clearcoatNormal=normalize(clearcoatNormal+wn*.28*in1);
 #endif
 grime*=1.-.5*uWet;}`).replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-grime*.95;\n#endif')};m.customProgramCacheKey=()=>'aged'+kind;return m}
function plateMap(text){const c=document.createElement('canvas');c.width=256;c.height=120;const g=c.getContext('2d');g.fillStyle='#d9d6c8';g.fillRect(0,0,256,120);g.fillStyle='#8c2f26';g.fillRect(0,0,256,22);g.fillStyle='#1d2b4a';g.textAlign='center';g.font='900 74px Arial Narrow, Arial';g.fillText(text,128,96,236);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
// Knocks: each parked or passing car remembers its last two dents, as [place, depth].
const DENT=`attribute vec4 dentA,dentB;float dh(vec3 p){return fract(sin(dot(floor(p*7.),vec3(12.9,78.2,37.7)))*43758.5);}
 vec3 dented(vec3 p){vec4 D[2];D[0]=dentA;D[1]=dentB;for(int i=0;i<2;i++){if(D[i].w<.01)continue;vec3 c=vec3(D[i].x,.62,D[i].z);float w=max(0.,1.-distance(p*vec3(1.,.8,1.),c*vec3(1.,.8,1.))/1.05);w*=w;p-=normalize(vec3(c.x*1.6,0.,c.z*.5)+1e-4)*w*D[i].w*(.55+.9*dh(p));}return p;}\n`;
export const canDent=m=>{const old=m.onBeforeCompile,key=m.customProgramCacheKey.call(m);m.onBeforeCompile=(h,r)=>{old.call(m,h,r);h.vertexShader='#ifdef USE_INSTANCING\n'+DENT+'#endif\n'+h.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n#ifdef USE_INSTANCING\n{vec3 a=normalize(cross(objectNormal,vec3(.31,.62,.71))),b=cross(objectNormal,a);vec3 o=dented(position),x=dented(position+a*.09)-o,y=dented(position+b*.09)-o;vec3 q=cross(x,y);if(dot(q,q)>1e-9)objectNormal=normalize(q);}\n#endif').replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed=dented(transformed);\n#endif')};m.customProgramCacheKey=()=>'dent'+key;return m};
const clearGlass=m=>{m.onBeforeCompile=h=>{h.fragmentShader=h.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.a=clamp(.40+dot(gl_FragColor.rgb,vec3(.33))*.85,0.,1.);')};m.customProgramCacheKey=()=>'carglass';return m};
export function materials(kind){
 shared.m??={glass:clearGlass(new THREE.MeshPhysicalMaterial({color:0x0a0d12,roughness:.05,metalness:.1,envMapIntensity:2.4,ior:2.1,clearcoat:1,transparent:true})),seat:new THREE.MeshStandardMaterial({color:0x4a3527,roughness:.75}),chrome:new THREE.MeshStandardMaterial({color:0xa9adb2,roughness:.24,metalness:1,envMapIntensity:1.6}),black:new THREE.MeshStandardMaterial({color:0x0c0c0e,roughness:.55}),rubber:new THREE.MeshStandardMaterial({color:0x101012,roughness:.8}),tyre:new THREE.MeshStandardMaterial({color:0x141416,roughness:.9}),rim:new THREE.MeshStandardMaterial({color:0x8a8d92,roughness:.36,metalness:.85}),two:agedPaint(new THREE.MeshPhysicalMaterial({color:0xe0ddd4,roughness:.35,clearcoat:1,clearcoatRoughness:.06}),'cruiser'),amber:new THREE.MeshStandardMaterial({color:0xc26a10,roughness:.3,emissive:0x8a3c00,emissiveIntensity:.5}),plate:new THREE.MeshStandardMaterial({map:plateMap('4DR 084'),roughness:.5}),head:new THREE.MeshStandardMaterial({color:0xcfcdc4,roughness:.12,emissive:0xffe9c2,emissiveIntensity:0}),tail:new THREE.MeshStandardMaterial({color:0x5a0806,roughness:.2,emissive:0xff1a08,emissiveIntensity:0})};
 if(!shared.ready){shared.ready=1;for(const m of new Set(Object.values(shared.m)))canDent(m)}
 shared.m.bolt=shared.m.black;
 return{...shared.m,paint:shared['p'+kind]??=agedPaint(new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.30,metalness:.22,ior:1.8,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:1.6}),kind),...(canDentPaint(kind))}}
function canDentPaint(kind){const m=shared['p'+kind];if(!m.userData.dent){m.userData.dent=1;canDent(m)}return{}}
export const kinds=KINDS;
// One detailed car with wheels that turn. Facing +Z.
// People inside: shoulders, head and arms, with masks for robbers and caps for police.
export const riderM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8});
export function riders(kind,who){const K=KINDS[kind],sf=K.base[0]-1.02,sb=Math.max(sf-.92,K.base[1]+.32),drop=(1.46-K.H),l=[],add=(g,c)=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');const q=new THREE.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([q.r,q.g,q.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));l.push(g)};
 const seats=[[.38,sf+.0],[-.38,sf+.0],[.38,sb+.02],[-.38,sb+.02]],sk=[0xd9a583,0x7c4c32,0xb27a52,0xe2b697];
 const from=[],place=[];who.forEach((w,i)=>{from.push(l.reduce((a,g)=>a+g.attributes.position.count,0));const[x,z]=seats[i],y=1.24-drop*.95-(i>1?.05:0),skin=sk[i%4];place.push([x,y,z]);
  add(new THREE.SphereGeometry(.21,12,8).scale(1,1.15,.62).translate(x,y-.36,z),w.top);add(new THREE.CylinderGeometry(.05,.055,.1,8).translate(x,y-.12,z),w.mask??skin);
  add(new THREE.SphereGeometry(.105,14,10).scale(.88,1.12,1.02).translate(x,y,z),w.mask??skin);if(w.mask){add(new THREE.BoxGeometry(.13,.035,.03).translate(x,y+.022,z+.095),skin);for(const e of[-.032,.032])add(new THREE.SphereGeometry(.012,6,5).translate(x+e,y+.022,z+.112),0x0a0a0a)}else add(new THREE.SphereGeometry(.111,12,8,0,7,0,1.5).scale(.92,1.1,1.04).translate(x,y+.012,z-.008),w.hair??0x1c1410);
  if(w.cap){add(new THREE.CylinderGeometry(.125,.108,.055,14).translate(x,y+.1,z),w.cap);add(new THREE.CylinderGeometry(.1,.1,.012,12,1,false,-Math.PI/2,Math.PI).translate(x,y+.075,z+.055),0x0b0b0d)}
  if(i===0)for(const e of[-.14,.14]){const a=new THREE.Vector3(x+e*1.35,y-.28,z+.05),b=new THREE.Vector3(x+e,K.deck+.03,sf+.56),g=new THREE.CylinderGeometry(.032,.045,a.distanceTo(b),7);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize())).translate(...a.lerp(b,.5).toArray());add(g,w.top)}});
 const all=mergeGeometries(l);all.userData={from:[...from,all.attributes.position.count],place};return all}
// Sorts the painted shell into panels, a triangle at a time. They stay where they are on the car, so the seams are invisible until something goes
function panels(geo,K){const P=geo.attributes.position,N=geo.attributes.normal,L={body:[],hood:[],trunk:[],roof:[]};
 for(let i=0;i<P.count;i+=3){const x=Math.max(Math.abs(P.getX(i)),Math.abs(P.getX(i+1)),Math.abs(P.getX(i+2))),y=(P.getY(i)+P.getY(i+1)+P.getY(i+2))/3,z=(P.getZ(i)+P.getZ(i+1)+P.getZ(i+2))/3,up=(N.getY(i)+N.getY(i+1)+N.getY(i+2))/3;
  const k=y>K.H-.10&&up>.15&&z<K.roof[0]+.16&&z>K.roof[1]-.16?'roof':up>.5&&x<.81&&y>.7&&y<K.deck+.12&&z>K.base[0]+.02&&z<K.L/2-.06?'hood':up>.5&&x<.81&&y>.7&&z<K.base[1]-.02&&z>-K.L/2+.06?'trunk':'body';L[k].push(i,i+1,i+2)}
 const out={};for(const[k,l]of Object.entries(L)){if(!l.length)continue;const h=new THREE.BufferGeometry();for(const a of['position','normal','uv']){const s=geo.attributes[a],n=s.itemSize,A=new Float32Array(l.length*n);l.forEach((v,i)=>{for(let j=0;j<n;j++)A[i*n+j]=s.array[v*n+j]});h.setAttribute(a,new THREE.BufferAttribute(A,n))}out[k]=h}return out}
// What's under the hood. Out of sight until there isn't one
export function engineBay(M){const g=new THREE.Group(),red=shared.rocker??=new THREE.MeshStandardMaterial({color:0xb8301c,roughness:.4}),iron=shared.iron??=new THREE.MeshStandardMaterial({color:0x6d757c,roughness:.45,metalness:.75}),add=(q,m)=>{const o=new THREE.Mesh(q,m);o.castShadow=o.receiveShadow=true;g.add(o)};
 add(mergeGeometries([bx(.56,.24,.66,0,.56,1.42),new THREE.CylinderGeometry(.17,.17,.08,20).translate(0,.735,1.42)].map(clean)),iron);add(mergeGeometries([bx(.2,.08,.62,-.24,.69,1.42),bx(.2,.08,.62,.24,.69,1.42)].map(clean)),red);add(mergeGeometries([bx(1.2,.3,.05,0,.58,2.02),new THREE.CylinderGeometry(.16,.16,.04,16).rotateX(Math.PI/2).translate(0,.58,1.86),bx(.3,.2,.22,.52,.6,1.1),bx(1.56,.02,1.3,0,.46,1.42)].map(clean)),M.black);return g}
// Metal that gives where it's hit, and springs back when it's mended
export function dentable(g){
 const soft=g.children.filter(m=>m.userData.soft);for(const m of soft)m.userData.was=[m.geometry.attributes.position.array.slice(),m.geometry.attributes.normal.array.slice()];
 g.userData.dent=(at,dir,deep)=>{for(const m of soft){const P=m.geometry.attributes.position,N=m.geometry.attributes.normal,W=m.userData.was[0],moved=new Uint8Array(P.count);let any=0;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),d=Math.hypot(x-at.x,(y-at.y)*.8,z-at.z);if(d>1.15)continue;const h=Math.sin(Math.floor(x*7)*12.9+Math.floor(y*7)*78.2+Math.floor(z*7)*37.7)*43758.5,w=(1-d/1.15)**2*deep*(.55+.9*(h-Math.floor(h)));let nx=x+dir.x*w,nz=z+dir.z*w,ny=y+(y>.8?.35:-.1)*w;const o=i*3,lx=nx-W[o],lz=nz-W[o+2],q=Math.hypot(lx,lz);if(q>.42){nx=W[o]+lx/q*.42;nz=W[o+2]+lz/q*.42}P.setXYZ(i,nx,Math.min(ny,W[o+1]+.12),nz);moved[i]=1;any=1}
  if(!any)continue;const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();for(let i=0;i<P.count;i+=3){if(!moved[i]&&!moved[i+1]&&!moved[i+2])continue;a.fromBufferAttribute(P,i);b.fromBufferAttribute(P,i+1).sub(a);c.fromBufferAttribute(P,i+2).sub(a);b.cross(c);if(b.lengthSq()<1e-12)continue;b.normalize();for(let j=i;j<i+3;j++){const o=j*3,n=m.userData.was[1];a.set(n[o],n[o+1],n[o+2]).multiplyScalar(.45).addScaledVector(b,.55).normalize();N.setXYZ(j,a.x,a.y,a.z)}}P.needsUpdate=N.needsUpdate=true}};
 // Just the metal, back how it left the factory
 g.userData.smooth=()=>{for(const m of soft){m.geometry.attributes.position.array.set(m.userData.was[0]);m.geometry.attributes.normal.array.set(m.userData.was[1]);m.geometry.attributes.position.needsUpdate=m.geometry.attributes.normal.needsUpdate=true}};
 g.userData.repair=()=>{for(const pane of Object.values(g.userData.panes))pane.visible=true;for(const m of soft){m.geometry.attributes.position.array.set(m.userData.was[0]);m.geometry.attributes.normal.array.set(m.userData.was[1]);m.geometry.attributes.position.needsUpdate=m.geometry.attributes.normal.needsUpdate=true}};
}
export function car80(kind,color,{number='',crew=null}={}){
 const G=cache[kind+'+']??=parts(kind,true),g=new THREE.Group(),M=materials(kind);M.paint=agedPaint(M.paint.clone(),kind);M.paint.color.set(color);g.userData.kind=kind;g.userData.gore=M.paint.userData.gore.value;
 g.userData.tail=M.tail=M.tail.clone();g.userData.head=M.head=M.head.clone();
 const wheels=[];for(const[x,z]of[[-.79,1.52],[.79,1.52],[-.79,-1.42],[.79,-1.42]]){const w=new THREE.Group();w.name=z>0?'wheel-front':'wheel-back';w.position.set(x,.345,z);w.rotation.order='YXZ';g.add(w);wheels.push([w,x,z])}
 for(const[k,geo]of Object.entries(G)){if(['tyre','rim','bolt'].includes(k)){const P=geo.attributes.position;for(const[w,x,z]of wheels){const pos=[],nor=[],N=geo.attributes.normal;for(let i=0;i<P.count;i+=3){if(Math.sign(P.getX(i))!==Math.sign(x)||Math.sign(P.getZ(i))!==Math.sign(z))continue;for(let j=i;j<i+3;j++){pos.push(P.getX(j)-x,P.getY(j)-.345,P.getZ(j)-z);nor.push(N.getX(j),N.getY(j),N.getZ(j))}}const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));const m=new THREE.Mesh(q,M[k]);m.castShadow=m.receiveShadow=true;w.add(m)}continue}
  // The hood, trunk lid and roof are their own pieces, so they can come off
  if(k==='paint'){M.paint.side=THREE.DoubleSide;const cut=panels(geo,KINDS[kind]);g.userData.panels={};for(const[n,q]of Object.entries(cut)){const m=new THREE.Mesh(q,M.paint);m.castShadow=m.receiveShadow=true;m.userData.soft=true;m.name=n;if(n!=='body')g.userData.panels[n]=m;g.add(m)}g.add(engineBay(M));continue}
  const pane=k.endsWith('Pane');
  const m=new THREE.Mesh(geo.clone(),pane?M.glass:M[k]);
  if(pane) (g.userData.panes??={})[k.slice(0,-4)]=m;
  m.castShadow=!pane && k!=='glass';m.receiveShadow=true;m.userData.soft=k!=='seat';g.add(m)}
 g.userData.bumpers=new Map();
 for(const side of [-1,1]){
  const bumper=new THREE.Mesh(bx(1.86,.14,.2,0,0,0,.045),M.chrome);
  bumper.position.set(0,.47,side*(KINDS[kind].L/2+.09));
  bumper.userData.home=bumper.position.clone();
  bumper.castShadow=bumper.receiveShadow=true;
  g.add(bumper);g.userData.bumpers.set(side,bumper);
 }
 dentable(g);
 g.userData.wheels=wheels.map(w=>w[0]);if(crew){const m=new THREE.Mesh(riders(kind,crew),riderM);
  m.castShadow=m.receiveShadow=true;g.add(m);
  rig(g,m,M.paint,M.chrome,g.userData.wheels);
 }
 if(kind==='cruiser'){const K=KINDS.cruiser,a=decal(number||'84',.8,.52,'#15171d');a.rotation.set(-Math.PI/2,0,Math.PI);a.position.set(0,K.H+.056,-.72);const b=decal('POLICE',1.0,.24,'#f2f0ea');b.rotation.set(-Math.PI/2,0,Math.PI);b.position.set(0,K.deck+.032,-1.98);g.add(a,b);for(const s of[-1,1]){const d=decal('POLICE',1.25,.26,'#15171d');d.position.set(s*.914,.72,-.1);d.rotation.y=s*Math.PI/2;g.add(d)}}
 return g;
}
// Many cars at once: each part of each model is drawn for every car together.
const NONE=new THREE.Matrix4().makeScale(0,0,0);
export class Fleet{
 constructor(scene,list){this.lots=[];this.list=list;const by={};for(const c of list){(by[c.kind]??=[]).push(c);c.matrix=new THREE.Matrix4();c.paint=new THREE.Color(c.color);c.d=new Float32Array(8)}
  const block=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
  for(const[kind,l]of Object.entries(by)){const hd=Fleet.models?.[kind],G=hd?{paint:hd.geometry}:cache[kind]??=parts(kind),K=KINDS[kind],M=hd?{paint:hd.material}:materials(kind),n=l.length,at=(s)=>new THREE.InstancedBufferAttribute(new Float32Array(n*s),s).setUsage(THREE.DynamicDrawUsage);
   const lot={l,mat:at(16),near:at(16),col:at(3),a:at(4),b:at(4),big:[],small:[],drivers:null};l.forEach((c,i)=>{c.d[1]=(i*.618+kind.length*.37)%1+(hd&&c.lane?1:0)});
   const b=(w,h,d,x,y,z)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z),shade=mergeGeometries([b(1.66,.46,K.L-.22,0,.58,0),b(1.30,K.H-K.deck+.10,(K.base[0]-K.base[1])*.78,0,(K.H+K.deck)/2-.08,(K.base[0]+K.base[1])/2),...[1.52,-1.42].flatMap(z=>[-.79,.79].map(x=>b(.2,.5,.5,x,.27,z)))]);
   const add=(k,g0,m,small)=>{const geo=g0.clone();geo.setAttribute('dentA',lot.a);geo.setAttribute('dentB',lot.b);const o=new THREE.InstancedMesh(geo,m,1);o.instanceMatrix=k==='driver'?lot.near:lot.mat;o.receiveShadow=k!=='shade';o.castShadow=k==='shade';o.frustumCulled=false;if(k==='paint')o.instanceColor=lot.col;if(k==='glass')o.renderOrder=2;if(small)o.layers.set(1);scene.add(o);(k==='driver'?(lot.drivers=[o],[]):small?lot.small:lot.big).push(o)};
   for(const[k,g]of Object.entries(G))add(k,g,M[k],['bolt','plate','rubber','seat','chrome','amber'].includes(k));
   add('driver',riders(kind,[{top:0x3c4654}]),riderM,true);add('shade',shade,block);
   const meshes=[...lot.big,...lot.small,...lot.drivers];l.forEach(c=>{c.meshes=meshes});this.lots.push(lot)}
 }
 // at: where on the car it was hit. deep 0 to .4
 dent(c,at,deep){const d=c.d;d[4]=d[0];d[6]=d[2];d[7]=d[3];d[0]=at.x;d[2]=at.z;d[3]=deep}
 repair(){for(const c of this.list)for(const i of[0,2,3,4,5,6,7])c.d[i]=0}
 set(c,matrix){c.matrix.copy(matrix)}
 // Packs the cars worth drawing to the front, nearest first; small trim only on the closest
 sync(seen,x,z){for(const lot of this.lots){const v=[];for(const c of lot.l){const e=c.matrix.elements,d=Math.hypot(e[12]-x,e[14]-z);if(seen(e[12],.7,e[14],3,d))v.push([d,c])}v.sort((p,q)=>p[0]-q[0]);let small=0,dr=0;
   v.forEach(([d,c],i)=>{c.matrix.toArray(lot.mat.array,i*16);c.paint.toArray(lot.col.array,i*3);lot.a.array.set(c.d.subarray(0,4),i*4);lot.b.array.set(c.d.subarray(4),i*4);if(d<48)small=i+1;if(d<60&&c.lane&&!c.off)c.matrix.toArray(lot.near.array,dr++*16)});
   for(const a of[lot.mat,lot.col,lot.a,lot.b,lot.near])a.needsUpdate=true;for(const m of lot.big){m.count=v.length;m.visible=v.length>0}for(const m of lot.small){m.count=small;m.visible=small>0}lot.drivers[0].count=dr;lot.drivers[0].visible=dr>0}}
}
