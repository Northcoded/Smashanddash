// Boxy 80s cars, modelled in code. Our own designs: sedan, coupe, wagon, cruiser. Facing +Z, metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const KINDS={
 sedan:{L:4.95,hood:.92,base:[.85,-1.45],roof:[.12,-.98],H:1.43,deck:.97,top:.70},
 coupe:{L:4.85,hood:.86,base:[.62,-1.62],roof:[-.18,-.92],H:1.30,deck:.93,top:.66},
 wagon:{L:5.05,hood:.92,base:[.85,-2.36],roof:[.12,-2.12],H:1.46,deck:.97,top:.72},
 cruiser:{L:5.15,hood:.94,base:[.85,-1.45],roof:[.10,-.98],H:1.46,deck:.99,top:.71},
};
const clean=g=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(!['position','normal','uv'].includes(k))n.deleteAttribute(k);if(!n.attributes.uv)n.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n.attributes.position.count*2),2));return n};
const bx=(w,h,d,x,y,z,r=.02)=>(Math.min(w,h,d)>r*2.2?new RoundedBoxGeometry(w,h,d,2,r):new THREE.BoxGeometry(w,h,d)).translate(x,y,z);
const bar=(a,b,t)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),g=new THREE.BoxGeometry(t,A.distanceTo(B)+t*.6,t*1.5);const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize());return g.applyQuaternion(q).translate(...A.lerp(B,.5).toArray())};
// The body is skinned over cross-sections from tail to nose, so light rolls over it: rounded corners,
// a crease along the flank, sides that lean in, a crowned bonnet, and lips round the wheel arches.
function shell(K,f,b,wz){
 const sm=(a,c,x)=>{x=Math.min(1,Math.max(0,(x-a)/(c-a)));return x*x*(3-2*x)},AR=.425,zs=new Set();
 for(let i=0;i<=44;i++)zs.add(+(b+(f-b)*i/44).toFixed(4));
 for(const c of wz)for(let i=0;i<=18;i++)zs.add(+(c-Math.cos(i/18*Math.PI)*AR).toFixed(4));
 for(const e of[.004,.015,.035,.065,.1])zs.add(+(b+e).toFixed(4)),zs.add(+(f-e).toFixed(4));
 for(const c of wz)for(const e of[-1,1])zs.add(+(c+e*(AR+.002)).toFixed(4));
 const Z=[...zs].sort((p,q)=>p-q),S=11,A=5,C=9,pos=[],idx=[];
 const [z0,z3]=K.base,row=z=>{
  const d=Math.min(f-z,z-b),q=.11,ins=d<q?q*(1-Math.sqrt(Math.max(0,1-(1-d/q)**2))):0;
  const W=.905-.055*sm(f-.95,f,z)-.04*sm(b+.8,b,z)-ins*.9;
  let T=z>z0?K.deck+.005+(K.hood-.075-K.deck)*Math.pow((z-z0)/(f-z0),1.35):z<z3?K.deck+.02-.035*(z3-z)/(z3-b):K.deck+.015;T-=ins*.85;
  let yb=.29+.05*sm(.5,.0,d)+ins*.5,arch=0;for(const c of wz){const u=AR*AR-(z-c)**2;if(u>0){yb=Math.max(yb,.345+Math.sqrt(u));arch=1}}
  const sh=T-.06,half=[];
  for(let i=0;i<S;i++){const t=i/(S-1),y=yb+(sh-yb)*t;let x=W;if(y<.44)x-=.05*((.44-y)/.14)**2;if(y>.70)x-=.045*Math.pow((y-.70)/.24,1.4);x-=.012*Math.exp(-(((y-.655)/.03)**2));if(arch&&y-yb<.07)x+=.02*(1-(y-yb)/.07);half.push([x,y])}
  const xs=half[S-1][0];for(let i=1;i<=A;i++){const a=i/A*Math.PI/2;half.push([xs-.06*(1-Math.cos(a)),sh+.06*Math.sin(a)])}
  const xe=xs-.06;for(let i=1;i<=C;i++){const x=xe*(1-i/C),u=x/xe;half.push([x,T+.026*(1-u*u)+(z>z0?.012*Math.exp(-(((x-.42)/.05)**2))*sm(f,f-.4,z):0)])}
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
export function parts(kind){
 const K=KINDS[kind],f=K.L/2,b=-K.L/2,W=.86,wz=[1.52,-1.42],P={paint:[],glass:[],chrome:[],black:[],tyre:[],rim:[],head:[],tail:[],amber:[],two:[],bolt:[],rubber:[],plate:[]};
 P.paint.push(shell(K,f,b,wz));P.black.push(new THREE.BoxGeometry(1.3,.42,K.L-.5).translate(0,.52,0));for(const z of wz)for(const sx of[-1,1])P.black.push(liner(sx,z));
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
 P.chrome.push(bx(1.86,.14,.2,0,.47,f+.09,.045),bx(1.86,.14,.2,0,.47,b-.09,.045));P.plate.push(new THREE.PlaneGeometry(.36,.17).rotateY(Math.PI).translate(0,.62,b-.062));
 P.black.push(new THREE.CylinderGeometry(.035,.035,.22,10).rotateX(Math.PI/2).translate(.5,.29,b-.02));
 for(const sx of[-1,1]){P.rubber.push(bx(.42,.21,.045,sx*.57,.69,f+.012),bx(.86,.225,.03,sx*.45,.73,b-.012));P.rubber.push(bar([sx*(w0+.012),y0+.012,z0-.02],[sx*(w0+.012),y0+.012,z3+.02],.022));P.black.push(bar([sx*.18,y0+.02,z0+.03],[sx*.18-.42,y0+.1,z0-.1],.014))}
 P.rubber.push(bar([-w0,y0+.01,z0+.012],[w0,y0+.01,z0+.012],.026),bar([-w0,y0+.01,z3-.012],[w0,y0+.01,z3-.012],.026));
 for(let i=0;i<5;i++)P.black.push(new THREE.BoxGeometry(.4,.008,.012).translate(-.57,.64+i*.024,f+.062),new THREE.BoxGeometry(.4,.008,.012).translate(.57,.64+i*.024,f+.062));
 if(kind==='coupe'){P.paint.push(bx(.5,.09,.62,0,K.hood-.0,1.32,.035),bx(1.52,.045,.24,0,K.deck+.13,b+.26),bx(.07,.12,.14,-.6,K.deck+.06,b+.28),bx(.07,.12,.14,.6,K.deck+.06,b+.28));P.black.push(bx(.42,.03,.02,0,K.hood+.012,1.635,.005))}
 if(kind==='cruiser'){P.black.push(bx(1.35,.05,.32,0,y1+.075,-.32),bx(1.1,.3,.06,0,.58,f+.2))}
 for(const z of wz)for(const sx of[-1,1]){P.tyre.push(new THREE.CylinderGeometry(.345,.345,.23,26).rotateZ(Math.PI/2).translate(sx*.79,.345,z));P.rim.push(new THREE.CylinderGeometry(.215,.2,.02,20).rotateZ(-sx*Math.PI/2).translate(sx*.912,.345,z));for(let i=0;i<5;i++){const a=i*1.2566;P.bolt.push(new THREE.CylinderGeometry(.036,.036,.01,8).rotateZ(Math.PI/2).translate(sx*.926,.345+Math.cos(a)*.13,z+Math.sin(a)*.13))}}
 return Object.fromEntries(Object.entries(P).filter(([,l])=>l.length).map(([k,l])=>[k,mergeGeometries(l.map(clean))]));
}
const cache={},shared={};
function decal(text,w,h,fg,bg){const c=document.createElement('canvas');c.width=512;c.height=Math.round(512*h/w);const g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,512,c.height)}g.fillStyle=fg;g.font=`900 ${c.height*.86}px Arial Black, Arial, sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,c.height*.54,490);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.4,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}))}

// Paint that has lived: shut lines between the panels, dust along the sills, road dirt behind the wheels, faded roof.
const LINES={sedan:[1.0,-.28,-1.2],coupe:[.95,-.72,-1.3],wagon:[1.0,-.28,-1.2],cruiser:[1.0,-.28,-1.2]};
export function agedPaint(m,kind='sedan'){const K=KINDS[kind],L=LINES[kind];m.onBeforeCompile=h=>{h.vertexShader='varying vec3 vO;varying vec3 vNO;varying float vId;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;vNO=normal;vId=0.;\n#ifdef USE_INSTANCING\nvId=fract(sin(float(gl_InstanceID)*12.9)*437.5);\n#endif');
 h.fragmentShader=`varying vec3 vO;varying vec3 vNO;varying float vId;float grime;
 float ph(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y);}
 float seam(float a,float b){float w=max(fwidth(a),.004);return 1.-smoothstep(.004,.004+w*1.2,abs(a-b));}\n`+h.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 ${kind==='cruiser'?'if(abs(vO.z+.12)<.87&&abs(vO.x)>.8)diffuseColor.rgb=vec3(.72,.70,.66);':''}
 {float side=step(.6,abs(vNO.x)),up=step(.6,vNO.y);vec2 u=side>.5?vO.zy:vO.xz;float n=pn(u*3.+vId*50.)*.6+pn(u*11.)*.4;
 float ln=0.;ln=max(ln,side*max(seam(vO.z,${L[0].toFixed(2)}),max(seam(vO.z,${L[1].toFixed(2)}),seam(vO.z,${L[2].toFixed(2)}))));ln=max(ln,side*seam(vO.y,.37));
 ln=max(ln,up*step(${(K.base[0]).toFixed(2)},vO.z)*seam(abs(vO.x),.70));ln=max(ln,up*step(vO.z,${(K.base[1]).toFixed(2)})*seam(abs(vO.x),.66));ln=max(ln,seam(vO.z,${(K.base[0]+.04).toFixed(2)})*up);
 float wheel=max(1.-smoothstep(.35,.85,distance(vO.zy,vec2(1.52,.34))),1.-smoothstep(.35,.85,distance(vO.zy,vec2(-1.42,.34))));
 grime=clamp(smoothstep(.75,.28,vO.y)*(.45+n*.7)+wheel*side*.4+up*smoothstep(.45,.8,n)*.22,0.,.85)*(.55+vId*.7);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.085,.065),clamp(grime,0.,.8));diffuseColor.rgb*=1.-.6*ln;diffuseColor.rgb*=mix(1.,.86+.24*n,up);
 float rust=smoothstep(.72,.8,pn(u*6.+vId*90.))*smoothstep(.6,.3,vO.y)*step(.35,vId);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.055,.02),rust*.8);grime=max(grime,rust);grime=max(grime,ln);}`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.85,grime);').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-grime*.95;\n#endif')};m.customProgramCacheKey=()=>'aged'+kind;return m}
function plateMap(text){const c=document.createElement('canvas');c.width=256;c.height=120;const g=c.getContext('2d');g.fillStyle='#d9d6c8';g.fillRect(0,0,256,120);g.fillStyle='#8c2f26';g.fillRect(0,0,256,22);g.fillStyle='#1d2b4a';g.textAlign='center';g.font='900 74px Arial Narrow, Arial';g.fillText(text,128,96,236);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
export function materials(kind){
 shared.m??={glass:new THREE.MeshPhysicalMaterial({color:0x0a0d12,roughness:.05,metalness:.1,envMapIntensity:2.2,clearcoat:1,side:THREE.DoubleSide}),chrome:new THREE.MeshStandardMaterial({color:0xa9adb2,roughness:.24,metalness:1,envMapIntensity:1.6}),black:new THREE.MeshStandardMaterial({color:0x0c0c0e,roughness:.55}),rubber:new THREE.MeshStandardMaterial({color:0x101012,roughness:.8}),tyre:new THREE.MeshStandardMaterial({color:0x141416,roughness:.9}),rim:new THREE.MeshStandardMaterial({color:0x8a8d92,roughness:.36,metalness:.85}),two:agedPaint(new THREE.MeshPhysicalMaterial({color:0xe0ddd4,roughness:.35,clearcoat:1,clearcoatRoughness:.06}),'cruiser'),amber:new THREE.MeshStandardMaterial({color:0xc26a10,roughness:.3,emissive:0x8a3c00,emissiveIntensity:.5}),plate:new THREE.MeshStandardMaterial({map:plateMap('4DR 084'),roughness:.5}),head:new THREE.MeshStandardMaterial({color:0xcfcdc4,roughness:.12,emissive:0xffe9c2,emissiveIntensity:0}),tail:new THREE.MeshStandardMaterial({color:0x5a0806,roughness:.2,emissive:0xff1a08,emissiveIntensity:0})};
 shared.m.bolt=shared.m.black;
 return{...shared.m,paint:shared['p'+kind]??=agedPaint(new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.36,metalness:.12,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.3}),kind)}}
export const kinds=KINDS;
// One detailed car with wheels that turn. Facing +Z.
export function car80(kind,color,{number=''}={}){
 const G=cache[kind]??=parts(kind),g=new THREE.Group(),M=materials(kind);M.paint=agedPaint(M.paint.clone(),kind);M.paint.color.set(color);g.userData.kind=kind;
 g.userData.tail=M.tail=M.tail.clone();g.userData.head=M.head=M.head.clone();
 const wheels=[];for(const[x,z]of[[-.79,1.52],[.79,1.52],[-.79,-1.42],[.79,-1.42]]){const w=new THREE.Group();w.name=z>0?'wheel-front':'wheel-back';w.position.set(x,.345,z);w.rotation.order='YXZ';g.add(w);wheels.push([w,x,z])}
 for(const[k,geo]of Object.entries(G)){if(['tyre','rim','bolt'].includes(k)){const P=geo.attributes.position;for(const[w,x,z]of wheels){const pos=[],nor=[],N=geo.attributes.normal;for(let i=0;i<P.count;i+=3){if(Math.sign(P.getX(i))!==Math.sign(x)||Math.sign(P.getZ(i))!==Math.sign(z))continue;for(let j=i;j<i+3;j++){pos.push(P.getX(j)-x,P.getY(j)-.345,P.getZ(j)-z);nor.push(N.getX(j),N.getY(j),N.getZ(j))}}const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));const m=new THREE.Mesh(q,M[k]);m.castShadow=m.receiveShadow=true;w.add(m)}continue}
  const m=new THREE.Mesh(geo,M[k]);m.castShadow=m.receiveShadow=true;g.add(m)}
 g.userData.wheels=wheels.map(w=>w[0]);
 if(kind==='cruiser'){const K=KINDS.cruiser,a=decal(number||'84',.8,.52,'#15171d');a.rotation.set(-Math.PI/2,0,Math.PI);a.position.set(0,K.H+.056,-.72);const b=decal('POLICE',1.0,.24,'#f2f0ea');b.rotation.set(-Math.PI/2,0,Math.PI);b.position.set(0,K.deck+.032,-1.98);g.add(a,b);for(const s of[-1,1]){const d=decal('POLICE',1.25,.26,'#15171d');d.position.set(s*.914,.72,-.1);d.rotation.y=s*Math.PI/2;g.add(d)}}
 return g;
}
// Many cars at once: each part of each model is drawn for every car together.
export class Fleet{
 constructor(scene,list){this.lots={};this.list=list;
  for(const c of list)(this.lots[c.kind]??=[]).push(c);
  for(const[kind,l]of Object.entries(this.lots)){const G=cache[kind]??=parts(kind),M=materials(kind),meshes=[];for(const[k,geo]of Object.entries(G)){const m=new THREE.InstancedMesh(geo,M[k],l.length);m.castShadow=['paint','tyre','glass','two'].includes(k);m.receiveShadow=true;m.frustumCulled=false;if(k==='paint'){l.forEach((c,i)=>m.setColorAt(i,new THREE.Color(c.color)))}if(['bolt','plate','rubber'].includes(k))m.layers.set(1);scene.add(m);meshes.push(m)}l.forEach((c,i)=>{c.meshes=meshes;c.i=i})}
 }
 set(c,matrix){for(const m of c.meshes){m.setMatrixAt(c.i,matrix);m.instanceMatrix.needsUpdate=true}}
}
