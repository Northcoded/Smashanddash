import { masonry } from './relief.js';
// The city block's building kit: scanned materials, weathering, and a generator for old brick buildings.
// Textures and building parts are from Poly Haven (CC0). See assets/CREDITS.md.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { asset } from './phone.js';
import { WATER } from './wetroad.js';
import { PANES, STOCK } from './windows.js';
import { townMaterial, shared, NOISE, TOGETHER, HAZE } from '../materials.js';

const A = asset(''), CELL = 58;
shared.uWet = { value: 1 };                          // 0 dry, 1 soaked
shared.uStreet = { value: null }; shared.uLive = { value: 0 };   // the street, photographed from the car
shared.uHole = { value: new THREE.Vector4() };       // see cutaway() below
export const stage = new THREE.Group();
const statics = [];
const pipeG = new THREE.CylinderGeometry(.07, .07, 1, 8);
let sd=5;const R=()=>(sd=(sd*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(R()*a.length)];
const boxes=[],trunks=[],lights=[],signs=[],awnings=[];
// Remembered so people can bounce off them
const springy=(at,u,w)=>{const[x,,z]=at(u,0,0),[x1,,z1]=at(u,1,0),[x2,,z2]=at(u+1,0,0);awnings.push({x,z,nx:x1-x,nz:z1-z,tx:x2-x,tz:z2-z,half:w*.43,deep:1.66,y:3.33,drop:.33})};
// wall textures, 3 m square
function tex(draw){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');draw(g);for(let i=0;i<2600;i++){g.fillStyle=`rgba(${R()<.5?'0,0,0':'255,255,255'},${R()*.06})`;g.fillRect(R()*256,R()*256,2+R()*5,1+R()*3)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const brick=tex(g=>{g.fillStyle='#b5aa9b';g.fillRect(0,0,256,256);for(let y=0;y<32;y++)for(let x=-1;x<9;x++){const v=205+R()*50;g.fillStyle=`rgb(${v},${v*.96},${v*.93})`;g.fillRect(x*32+(y%2)*16+1,y*8+1,30,6)}});
const plaster=tex(g=>{g.fillStyle='#f4f2ee';g.fillRect(0,0,256,256);for(let i=0;i<40;i++){g.fillStyle=`rgba(90,80,70,${R()*.05})`;g.beginPath();g.ellipse(R()*256,R()*256,10+R()*50,6+R()*24,0,0,7);g.fill()}});
const panel=tex(g=>{g.fillStyle='#e9e8e4';g.fillRect(0,0,256,256);g.strokeStyle='rgba(60,60,60,.35)';g.lineWidth=2;for(let i=0;i<=2;i++){g.strokeRect(i*128,0,128,128);g.strokeRect(i*128,128,128,128)}});
const roofT=tex(g=>{g.fillStyle='#c9c4bb';g.fillRect(0,0,256,256);for(let i=0;i<30;i++){g.fillStyle=`rgba(${R()<.5?'40,36,34':'240,236,228'},${.05+R()*.12})`;g.fillRect(R()*220,R()*220,20+R()*90,14+R()*60)}});
const roofBig=tex(g=>{const c=g.canvas;c.width=c.height=1024;g.fillStyle='#85807a';g.fillRect(0,0,1024,1024);for(let i=0;i<12;i++){g.fillStyle=`rgba(${R()<.5?'60,54,48':'176,166,150'},${.1+R()*.22})`;g.fillRect(0,i*85.3,1024,85.3);g.fillStyle='rgba(28,25,23,.62)';g.fillRect(0,i*85.3,1024,3.5);const x=R()*1024;g.fillRect(x,i*85.3,3.5,85.3)}
 for(let i=0;i<26;i++){g.fillStyle=`rgba(26,24,23,${.25+R()*.4})`;g.save();g.translate(R()*1024,R()*1024);g.rotate(R()<.7?0:R());g.fillRect(-50,-28,40+R()*110,24+R()*70);g.restore()}
 for(let i=0;i<34;i++){const x=R()*1024,y=R()*1024,q=30+R()*110,G=g.createRadialGradient(x,y,q*.2,x,y,q);G.addColorStop(0,'rgba(40,36,32,.20)');G.addColorStop(.6,'rgba(40,36,32,.12)');G.addColorStop(.9,'rgba(190,180,162,.08)');G.addColorStop(1,'rgba(214,204,184,0)');g.fillStyle=G;g.beginPath();g.ellipse(x,y,q,q*.7,R()*3,0,7);g.fill()}
 for(let i=0;i<9000;i++){g.fillStyle=`rgba(${R()<.5?'20,18,16':'220,210,196'},${R()*.16})`;g.fillRect(R()*1024,R()*1024,2,2)}});roofBig.repeat.set(.25,.25);
const roofMs=[0xa8a29a,0x8c8884,0xb8b0a4].map(c=>{const m=new THREE.MeshStandardMaterial({color:c,map:roofBig,roughness:.92,envMapIntensity:.35});m.onBeforeCompile=h=>{Object.assign(h.uniforms,shared);h.vertexShader='varying vec3 vW;\n'+h.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');h.fragmentShader='varying vec3 vW;uniform float uTime;uniform float uNight;uniform float uWet;'+NOISE+TOGETHER+h.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat pond=smoothstep(.55,.66,n2(vW.xz*.33+7.)*.7+n2(vW.xz*1.3)*.3)*uWet;diffuseColor.rgb*=mix(1.,.66,uWet)*mix(1.,.5,pond);totalEmissiveRadiance+=diffuseColor.rgb*vec3(.46,.32,.20)*uNight;').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.7,uWet),.42,pond);').replace('#include <fog_fragment>',HAZE('vW'))};m.customProgramCacheKey=()=>'oldroof';return m});
// A bulb over each stairwell door, and the pool of light it throws
const glowUp=(m,k)=>{m.onBeforeCompile=h=>{h.uniforms.uNight=shared.uNight;h.fragmentShader='uniform float uNight;\n'+h.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*='+k+';\n#include <opaque_fragment>')};m.customProgramCacheKey=()=>'roofglow'+k;return m};
const poolTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),G=g.createRadialGradient(64,64,0,64,64,64);G.addColorStop(0,'#fff');G.addColorStop(.25,'#8a8a8a');G.addColorStop(.6,'#242424');G.addColorStop(1,'#000');g.fillStyle=G;g.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
const poolM=glowUp(new THREE.MeshBasicMaterial({map:poolTex,color:0xff9c48,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),'uNight*.62'),roofLampM=glowUp(new THREE.MeshBasicMaterial({color:0xffc88a}),'(.25+3.*uNight)');
const skyM=new THREE.MeshStandardMaterial({color:0x5d6468,roughness:.25,emissive:0xffb765,emissiveIntensity:1});skyM.onBeforeCompile=h=>{h.uniforms.uNight=shared.uNight;h.fragmentShader='uniform float uNight;\n'+h.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=uNight*.85;')};skyM.customProgramCacheKey=()=>'skylight';
// A crack of a real width in metres: thins to a faint line in the distance instead of staying fat
const HAIR='float hair(float f,float w){float px=max(length(fwidth(vW.xz)),.002),d=abs(f)/max(fwidth(f),1e-5)*px*.7,k=max(w*.5,px*.55);return min(1.,w*.5/(px*.55))*(1.-smoothstep(k*.6,k*1.5,d));}\n';
const INFO={asphalt:4.04,walk:3.4,brickR:1.5,brickA:3,brickP:1.8,plaster:3,stucco:2.6,panel:3,conc:3.6,roof:2.6,b1:1.2,b2:1.45,b3:1.5,b4:.9,b5:1.5,b6:1.2,p1:3,p2:3,p3:3,p4:3,c1:3},TX={},tl=new THREE.TextureLoader();
await Promise.all(Object.keys(INFO).flatMap(k=>['d','n','r'].map(async c=>{const t=await tl.loadAsync(A+k+'_'+c+'.jpg');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=16;if(c==='d')t.colorSpace=THREE.SRGBColorSpace;t.repeat.setScalar(3/INFO[k]);TX[k+c]=t})));
const real=(m,k,bump=1)=>{m.normalMap=TX[k+'n'];m.normalScale=new THREE.Vector2(bump,bump);m.roughnessMap=TX[k+'r'];m.roughness=1;return m};
const PB={};const pbr=(k,tint=0xffffff,gain=1.6)=>PB[k+tint+gain]??=real(townMaterial(new THREE.MeshStandardMaterial({color:new THREE.Color(tint).multiplyScalar(gain),map:TX[k+'d']})),k,1.3);
// ground: real surface, broken up at large scale so it never looks tiled, plus the baked shade and light
const ground=(k,tint,gain,wear)=>{const m=real(new THREE.MeshStandardMaterial({color:new THREE.Color(tint).multiplyScalar(gain),map:TX[k+'d']}),k,1);m.onBeforeCompile=h=>{Object.assign(h.uniforms,shared);h.vertexShader='varying vec3 vW;\n'+h.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');h.fragmentShader='varying vec3 vW;uniform float uTime;uniform float uNight;uniform float uWet;'+NOISE+TOGETHER+HAIR+WATER+h.fragmentShader.replace('#include <map_fragment>',`vec4 ta=texture2D(map,vMapUv),tb=texture2D(map,vMapUv.yx*.37+.31);diffuseColor.rgb*=mix(ta.rgb,tb.rgb,.35);
 float a1=n2(vW.xz*.11),a2=n2(vW.xz*vec2(.9,.16)+7.),a3=n2(vW.xz*.45+3.);diffuseColor.rgb*=mix(.76,1.18,a1)*mix(.86,1.1,a3);
 ${wear?`// Which way this street runs: x across it from the middle, y along it
 vec2 mid=abs(abs(vW.xz)-vec2(38.,52.));bool ave=mid.x<9.3,street=ave||mid.y<9.3;vec2 rd=ave?vec2(vW.x-sign(vW.x)*38.,vW.z):vec2(vW.z-sign(vW.z)*52.,vW.x);
 if(street){float off=abs(rd.x),lc=abs(off-3.4)-1.7,run=mix(.45,1.,n2(vec2(rd.x*.8,rd.y*.045)));
  // Wheels polish two paths down each lane, and drips leave a darker stripe between them
  float path=exp(-pow((abs(lc)-.78)/.30,2.)),drip=exp(-pow(lc/.34,2.));diffuseColor.rgb*=1.-(.20*path+.17*drip*smoothstep(.25,.7,n2(vec2(rd.x*2.,rd.y*.5))))*run*step(off,6.6);
  // Cracks run across the road where slabs meet, and along the seams between strips. Some have been sealed with tar
  float wob=(n2(rd*.55)-.5)*.75+(n2(rd*2.1)-.5)*.24+(n2(rd*6.7)-.5)*.07;
  float cy=(rd.y+wob)/9.5,ky=floor(cy),hy=h2(vec2(ky,ave?3.:8.)),fy=fract(cy)-.25-.5*hy,reach=smoothstep(.0,.9,rd.x+9.5-14.*h2(vec2(ky,5.)))*smoothstep(.0,.9,9.8-rd.x-9.*h2(vec2(ky,6.)))*step(.34,hy);
  float cx=(rd.x+wob*.55)/3.4+.5,kx=floor(cx),fx=fract(cx)-.5,part=smoothstep(.50,.60,n2(vec2(kx*7.3,rd.y*.075)));
  float tar=step(.62,h2(vec2(ky,9.)));diffuseColor.rgb*=1.-max(hair(fy,mix(.018,.075,tar))*reach,hair(fx,.016)*part)*mix(.60,.72,tar);}
`:`float gum=step(.985,h2(floor(vW.xz*5.)))*smoothstep(.45,.2,length(fract(vW.xz*5.)-.5));diffuseColor.rgb*=1.-.4*gum;`}
 vec2 wtr=vW.y<.12?water(vW.xz)*uWet:vec2(0.,.5*uWet);float pud=wtr.x;vec2 pc=floor(vW.xz*vec2(.26,.13)+vec2(0.,.5*mod(floor(vW.x*.26),2.))),pf=fract(vW.xz*vec2(.26,.13)+vec2(0.,.5*mod(floor(vW.x*.26),2.)));float pid=h2(pc);float jd=min(min(pf.x,1.-pf.x)/.26,min(pf.y,1.-pf.y)/.13),jp=max(length(fwidth(vW.xz)),.002);float seam=min(1.,.02/(jp*.7))*(1.-smoothstep(max(.014,jp*.5),max(.026,jp),jd))*step(.45,pid);diffuseColor.rgb*=mix(1.,mix(.6,1.35,h2(pc+9.)),step(.45,pid)*.8);diffuseColor.rgb*=1.-.6*seam;diffuseColor.rgb*=mix(1.,.60,uWet)*mix(1.,.62,wtr.y)*mix(1.,.40,pud);
 float worn=smoothstep(.63,.72,n2(vW.xz*.13+11.)*.6+n2(vW.xz*.7)*.4);if(worn>0.){vec2 ck=vW.xz*4.3+vec2(n2(vW.xz*4.),n2(vW.xz*4.+9.))*.35,ci=floor(ck);float d1=9.,d2=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 q=ci+vec2(a,b),w=q+vec2(h2(q),h2(q+17.))-ck;float e=dot(w,w);if(e<d1){d2=d1;d1=e;}else d2=min(d2,e);}diffuseColor.rgb*=1.-worn*(.14+.8*hair(sqrt(d2)-sqrt(d1),.014))*${wear?'1.':'.25'};}
 float stain=smoothstep(.62,.78,n2(vW.xz*.55+31.));diffuseColor.rgb*=1.-.3*stain;
 diffuseColor.rgb*=1.-.62*texture2D(uContact,mapUv(vW)).r;totalEmissiveRadiance+=(diffuseColor.rgb*.9+.012)*spill(vW)*2.1+pud*spill(vW)*spill(vW)*.62*mix(.3,1.5,n2(vW.xz*vec2(3.,.9)));`).replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+'roughnessFactor=mix(mix(roughnessFactor,.40-.12*wtr.y,uWet),.20,pud);').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+'normal=normalize(mix(normal,normalize(vNormal),pud*.8));').replace('#include <fog_fragment>',HAZE('vW'))};return m};
const M={},PLAIN=new Map();const mat=(color,map=null,o={})=>typeof map==='string'?pbr(map,color,o.gain??1.6):M[color+'|'+(map?.uuid??'')+JSON.stringify(o)]??=(()=>{const m=townMaterial(new THREE.MeshStandardMaterial({color,map}),o);if(!map&&!Object.keys(o).length)PLAIN.set(m,new THREE.Color(color));return m})();
const flats={};const plain=(cut,each)=>flats[cut+'|'+each]??=(()=>{const m=townMaterial(new THREE.MeshStandardMaterial({color:0xffffff}));m.vertexColors=!each;return m})();
const glassM=townMaterial(new THREE.MeshStandardMaterial({color:new THREE.Color(.18,.34,.8)}),{windows:true});
const put=(geo,m,x,y,z,ry=0,cast=true)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.y=ry;o.castShadow=cast;o.receiveShadow=true;statics.push(o);return o};
const box=(w,h,d,m,x,y,z,ry=0)=>m.map&&!ry?wall(w,h,d,m,x,y,z):put(new THREE.BoxGeometry(w,h,d),m,x,y,z,ry);
function wall(w,h,d,m,x,y,z){const g=new THREE.BoxGeometry(w,h,d),u=g.attributes.uv,s=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++)for(let k=0;k<4;k++){const i=f*4+k;u.setXY(i,u.getX(i)*s[f][0]/3,u.getY(i)*s[f][1]/3)}return put(g,m,x,y,z)}
// instanced bits
const bag={};const inst=(k,geo,m,x,y,z,ry,sx=1,sy=1,sz=1,col=null)=>{const p=PLAIN.get(m);if(p){col=p;k='plain'+geo.uuid}const c=k+'@'+Math.floor(x/CELL)+','+Math.floor(z/CELL);(bag[c]??={geo,m,l:[],name:k,each:!!col}).l.push([x,y,z,ry,sx,sy,sz,col])};
const unit=new THREE.BoxGeometry(1,1,1),pane=new THREE.PlaneGeometry(1,1),trimM=mat(0xe6e0d4),darkM=mat(0x34353b),metalM=mat(0x9ea3a8),fabric=[0x7c2f2a,0x2f5a4a,0x2c4668,0xb58a3a,0x6b6b66].map(c=>mat(c));
const NAMES={PIZZA:0,NOODLES:1,ARCADE:2,HOTEL:3,DINER:4,PAWN:5,BOWL:6,DONUTS:7,TACOS:8,RECORDS:9,BANK:10,LAUNDRY:11};
// b: x range, z range, floors. side: which way it faces the avenue (+1 = faces +x)
let building=function(x0,x1,z0,z1,floors,style,o={}){
 const w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2,F=3.3,G=4.4,h=G+(floors-1)*F,[col,map,win]=style;
 wall(w,h,d,mat(col,map),cx,h/2+.15,cz);boxes.push(new THREE.Box3(new THREE.Vector3(x0,0,z0),new THREE.Vector3(x1,h,z1)));
 // roof with parapet and clutter
 const rf=wall(w-.5,.1,d-.5,mat(pick([0xffffff,0xf2e6d4,0xd8dce0]),'roof',{gain:pick([2.4,4,6.5])}),cx,h+.2,cz);
 for(const[a,b,c,e]of[[cx,z0+.15,w,.3],[cx,z1-.15,w,.3],[x0+.15,cz,.3,d],[x1-.15,cz,.3,d]])box(c,.9,e,mat(col,map),a,h+.6,b);
 for(const[a,b,c,e]of[[cx,z0+.15,w+.3,.5],[cx,z1-.15,w+.3,.5],[x0+.15,cz,.5,d+.3],[x1-.15,cz,.5,d+.3]])box(c,.14,e,trimM,a,h+1.1,b);
 const n=Math.max(2,Math.round(w*d/42));for(let i=0;i<n;i++){const a=x0+1.8+R()*(w-3.6),b=z0+1.8+R()*(d-3.6),k=R();
  if(k<.5){const s=1.2+R()*1.3;box(s*1.25,s*.8,s,metalM,a,h+.25+s*.4,b);put(new THREE.CylinderGeometry(s*.33,s*.33,.08,14),darkM,a,h+.3+s*.8,b)}
  else if(k<.72){box(.45,.4,2+R()*5,metalM,a,h+.55,b,R()<.5?0:Math.PI/2)}
  else if(k<.86)put(new THREE.CylinderGeometry(.14,.14,1.2,8),metalM,a,h+.8,b);
  else{box(2.6,2.3,2.4,mat(col,map),a,h+1.3,b);box(1,1.9,.08,darkM,a,h+1.15,b-1.24);box(.34,.16,.2,roofLampM,a,h+2.3,b-1.32);put(new THREE.PlaneGeometry(8.5,8.5).rotateX(-Math.PI/2),poolM,a,h+.27,b-2.5,0,false);put(new THREE.PlaneGeometry(3,2.2).rotateY(Math.PI),poolM,a,h+1.4,b-1.3,0,false)}}
 if(floors>3&&R()<.7){const a=x0+w*.3,b=z0+d*.65;put(new THREE.CylinderGeometry(1.35,1.35,2.6,16),mat(0x7d5d43),a,h+3.6,b);put(new THREE.ConeGeometry(1.55,.9,16),darkM,a,h+5.3,b);for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]])box(.12,2.3,.12,darkM,a+i*.85,h+1.2,b+j*.85)}
 // four faces: [centre, along, outward yaw, length, street?]
 for(const[fx,fz,ry,len,name]of[[x1,cz,Math.PI/2,d,'e'],[x0,cz,-Math.PI/2,d,'w'],[cx,z1,0,w,'n'],[cx,z0,Math.PI,w,'s']]){
  const f=new THREE.Vector3(Math.sin(ry),0,Math.cos(ry)),t=new THREE.Vector3(f.z,0,-f.x),street=(o.street??'').includes(name),bays=Math.max(1,Math.floor(len/win.bay)),bw=len/bays;
  const at=(u,out,y)=>[fx+t.x*u+f.x*out,y,fz+t.z*u+f.z*out];
  for(let k=1;k<floors;k++){const y=G+(k-.5)*F+.25;
   for(let i=0;i<bays;i++){const u=-len/2+(i+.5)*bw;
    if(o.plain||floors>8){inst('tp',pane,win.frame,...at(u,.02,y),ry,win.w+.24,win.h+.24);inst('g',pane,glassM,...at(u,.07,y),ry,win.w,win.h);continue}
    inst('g',pane,glassM,...at(u,.02,y),ry,win.w,win.h);
    for(const s of[-1,1]){inst('t',unit,win.frame,...at(u+s*win.w/2,.05,y),ry,.12,win.h+.2,.2);inst('t',unit,win.frame,...at(u,.05,y+s*win.h/2),ry,win.w+.2,.12,.2)}
    if(win.w>1.6)inst('t',unit,win.frame,...at(u,.04,y),ry,.08,win.h,.12);
    inst('t',unit,trimM,...at(u,.12,y-win.h/2-.1),ry,win.w+.35,.12,.34);
    if(street&&win.ac&&R()<.22)inst('m',unit,metalM,...at(u,.3,y-win.h/2+.28),ry,.75,.45,.55)}
   if(k===1||win.belt)inst('t',unit,trimM,...at(0,.1,G+(k-1)*F+.1),ry,len+.2,.22,.34)}
  if(floors===1)inst('t',unit,trimM,...at(0,.1,G-.35),ry,len+.2,.2,.3);
  // street level
  if(street){const shops=Math.max(1,Math.round(len/7.5)),sw=len/shops;
   for(let i=0;i<shops;i++){const u=-len/2+(i+.5)*sw,p=Math.floor(R()*16),fb=pick(fabric);
    inst('g',pane,glassM,...at(u-sw*.12,.03,1.75),ry,sw*.6,2.3);inst('g',pane,glassM,...at(u+sw*.33,.03,1.5),ry,1.05,2.5);
    for(const v of[-sw*.42,sw*.18,sw*.25,sw*.41])inst('d',unit,darkM,...at(u+v,.06,1.65),ry,.12,2.9,.18);
    inst('d',unit,darkM,...at(u-sw*.12,.06,.42),ry,sw*.6,.4,.16);inst('d',unit,darkM,...at(u,.06,3.02),ry,sw*.86,.14,.18);
    if(R()<.65){springy(at,u,sw);const a=new THREE.Mesh(new THREE.BoxGeometry(sw*.86,.07,1.7),fb);a.position.set(...at(u,.85,3.05));a.rotation.set(.32,ry,0,'YXZ');a.castShadow=a.receiveShadow=true;statics.push(a);inst('f'+fabric.indexOf(fb),unit,fb,...at(u,1.66,2.68),ry,sw*.86,.28,.05)}
    signs.push({pos:new THREE.Vector3(...at(u,.24,3.85)),yaw:ry,w:Math.min(4.2,sw*.62),h:.95,pick:p,base:new THREE.Vector3(),tall:.01});
    lights.push({x:at(u,2.2,0)[0],z:at(u,2.2,0)[2],r:6.5,color:pick([0xffc070,0xffb060,0xff7a9a,0x6fd0ff]),power:.7})}}
  else if(floors<4&&R()<.6)inst('d',unit,darkM,...at((R()-.5)*len*.6,.05,1.3),ry,1.1,2.2,.1)}
 return h};
const sash={bay:2.7,w:1.15,h:1.75,frame:trimM,ac:1},wide={bay:3.6,w:2.6,h:1.6,frame:darkM,belt:1},loft={bay:3.3,w:2.3,h:2.1,frame:darkM},glassy={bay:2.4,w:2.2,h:2.75,frame:mat(0x6d757c)};
const S={brickR:[0xffffff,'brickR',sash],brickT:[0xf0dcc4,'brickA',loft],brickD:[0xc9b0a4,'brickR',sash],cream:[0xf6e2ba,'plaster',sash],pinkish:[0xf0c0a0,'stucco',wide],white:[0xfff8ec,'stucco',wide],sage:[0xffffff,'brickP',wide],conc:[0xf0ece4,'conc',wide],conc2:[0xc8c8cc,'conc',loft],tower:[0x9fb0bc,'conc',glassy],tower2:[0xd8cfc0,'conc',glassy]};
// ---- old facades from scanned parts, on a 3 m grid
const GL=new GLTFLoader(),part={};
for(const f of['modular_urban_apartments_facade','modular_fire_escape','rollershutter_door']){const g=(await GL.loadAsync(A+f+'/'+f+'.gltf')).scene;g.traverse(m=>{if(m.isMesh&&!/glass/.test(m.material.name)){const n=m.parent===g?m.name:m.parent.name;(part[n]??=[]).push(m)}})}
const kitMat={};const kitTint={},tintOf=(m,tint)=>kitTint[m.name+tint]??=new THREE.Color(tint).multiplyScalar(/trim_02/.test(m.name)?8.5:/objects/.test(m.name)?3.4:2.2);const dress=m=>kitMat[m.uuid]??=(()=>{const k=m.clone();k.color.setHex(0xffffff);k.envMapIntensity=1.2;k.roughness=.7;const o=k.onBeforeCompile;k.onBeforeCompile=h=>{Object.assign(h.uniforms,shared);h.vertexShader='varying vec3 vW;\n'+h.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvW=(modelMatrix*wq).xyz;');h.fragmentShader='varying vec3 vW;uniform float uTime;uniform float uNight;uniform float uWet;'+NOISE+TOGETHER+h.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=min(diffuseColor.rgb,vec3(.62))*mix(.72,1.08,n2(vec2((vW.x+vW.z)*1.4,vW.y*.5)));totalEmissiveRadiance+=(diffuseColor.rgb*.9+.01)*spill(vW)*1.3;').replace('#include <fog_fragment>',HAZE('vW'))};return k})();
const kit3=(n,tint,x,y,z,ry,sx=1,sy=1,sz=1)=>{for(const m of part[n]??(console.warn('no part',n),[]))inst('kit:'+n+m.uuid,m.geometry,dress(m.material),x,y,z,ry,sx,sy,sz,tintOf(m.material,tint))};
// walls: scanned surface with soot at the base, damp under the roof and rain streaks
const WM={};const wallMat=(k,tint,gain)=>WM[k+tint+gain]??=(()=>{const m=real(new THREE.MeshStandardMaterial({color:new THREE.Color(tint).multiplyScalar(gain),map:TX[k+'d']}),k,1.7);m.onBeforeCompile=h=>{Object.assign(h.uniforms,shared);h.vertexShader='varying vec3 vW;\n'+h.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvW=(modelMatrix*wq).xyz;');h.fragmentShader='varying vec3 vW;uniform float uTime;uniform float uNight;uniform float uWet;'+NOISE+TOGETHER+h.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float al=vW.x+vW.z;float big=n2(vec2(al*.16,vW.y*.2)),mid=n2(vec2(al*.8,vW.y*.55)),run=n2(vec2(al*3.1,vW.y*.13))*.6+n2(vec2(al*8.,vW.y*.22))*.4;
 diffuseColor.rgb*=mix(.82,1.16,big)*mix(.9,1.08,mid);diffuseColor.rgb*=mix(1.,mix(.55,1.05,smoothstep(.3,.62,run)),.45);
 diffuseColor.rgb*=mix(.7,1.,smoothstep(.0,1.8,vW.y+mid*1.1));${k==='stucco'?'diffuseColor.rgb*=mix(2.1,1.,uNight);':''}
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33))),mix(.0,.0,uNight));
 totalEmissiveRadiance+=(diffuseColor.rgb*.95+.008)*spill(vW)*2.3+diffuseColor.rgb*uNight*vec3(.062,.066,.098);`).replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+'roughnessFactor*=mix(1.,mix(.95,.5,smoothstep(.35,.6,n2(vec2(vW.x+vW.z,vW.y*.35)*.9))),uWet);').replace('#include <fog_fragment>',HAZE('vW'));if(/^b[1-6]$/.test(k)) masonry(h);
 };m.customProgramCacheKey=()=> 'facade-'+k;return m})();
// a 3 x 3 m wall panel with a window hole
const holes={small:[-1.98,-1.02],large:[-2.5,-.5],double:[-2.72,-.28]},panels={};
const uvFix=g=>{const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/3,p.getY(i)/3);return g};
for(const[k,[a,b]]of Object.entries(holes)){const sh=new THREE.Shape([[-3,0],[0,0],[0,3],[-3,3]].map(p=>new THREE.Vector2(...p)));sh.holes.push(new THREE.Path([[a,.36],[a,2.24],[b,2.24],[b,.36]].map(p=>new THREE.Vector2(...p))));panels[k]=uvFix(new THREE.ShapeGeometry(sh))}
panels.blank=uvFix(new THREE.PlaneGeometry(3,3).translate(-1.5,1.5,0));
// dim, dirty old glass
const oldGlass=glassM;
// stains and paper
const city=h=>{h.uniforms.uStreet=shared.uStreet;h.uniforms.uLive=shared.uLive;const f=h.fragmentShader,a=f.indexOf('if (gGlass > .01) {'),end='diffuseColor.rgb *= 1. - gGlass;',b=f.indexOf('}',f.indexOf(end,a))+1;if(a<0)return;h.fragmentShader='uniform samplerCube uStreet;uniform float uLive;\n'+f.slice(0,a).replace('void main() {',STOCK+'void main() {')+PANES+f.slice(b)};
{const g=glassM.onBeforeCompile;glassM.onBeforeCompile=h=>{g(h);city(h)};glassM.customProgramCacheKey=()=>'cityglass'}
const cv=(w,h,d)=>{const c=document.createElement('canvas');c.width=w;c.height=h;d(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const decalM=(t,o=1)=>new THREE.MeshStandardMaterial({map:t,transparent:true,opacity:o,roughness:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
const drip=decalM(cv(256,256,(g,w,h)=>{for(let i=0;i<80;i++){const x=20+R()*216,l=40+R()*210,a=.06+R()*.3,G=g.createLinearGradient(0,0,0,l);G.addColorStop(0,`rgba(12,10,8,${a})`);G.addColorStop(1,'rgba(12,10,8,0)');g.fillStyle=G;g.fillRect(x,0,1.5+R()*8,l)}}),.95);
const sootM=decalM(cv(256,128,(g,w,h)=>{for(let i=0;i<130;i++){const x=R()*256,l=16+R()*100,a=.05+R()*.2,G=g.createLinearGradient(0,0,0,l);G.addColorStop(0,`rgba(8,7,6,${a+.1})`);G.addColorStop(1,'rgba(8,7,6,0)');g.fillStyle=G;g.fillRect(x,0,3+R()*22,l)}}),1);
const tag=c=>{const rr=Array.from({length:10},R),st=30+R()*22,fat=.7+R()*.8;return decalM(cv(512,256,(g,w,h)=>{g.lineCap=g.lineJoin='round';for(let k=0;k<2;k++){g.strokeStyle=k?c:'rgba(10,10,14,.9)';g.lineWidth=(k?15:30)*fat;let x=40;g.beginPath();g.moveTo(x,150);for(let i=0;i<9;i++){x+=st;g.bezierCurveTo(x-20-rr[i]*70,rr[i]*230,x+30,250-rr[(i*3)%9]*220,x,90+rr[(i+2)%9]*90)}g.stroke()}}),.72)};
const tags=['#ff4fa0','#46d6ff','#ffe14a','#f2f2f2'].map(tag);
const paperM=decalM(cv(512,256,(g,w,h)=>{for(let i=0;i<14;i++){g.save();g.translate(30+(i%7)*66+R()*14,60+Math.floor(i/7)*110+R()*18);g.rotate((R()-.5)*.16);g.fillStyle=pick(['#cfc6ae','#b9b7ae','#c9a24a','#a8483a','#5f7f86','#d8d2c2']);g.fillRect(-28,-42,56,84);g.fillStyle='rgba(20,18,16,.75)';g.fillRect(-22,-34,44,14);for(let k=0;k<4;k++)g.fillRect(-22,-12+k*10,20+R()*24,4);g.restore()}}),.95);
const ghost=(a,b,c)=>decalM(cv(1024,512,(g,w,h)=>{g.fillStyle=c;g.fillRect(0,0,w,h);g.fillStyle='#e9dfc6';g.textAlign='center';g.font='900 150px Georgia, serif';g.fillText(a,512,210,960);g.font='700 84px Georgia, serif';g.fillText(b,512,380,900);g.globalCompositeOperation='destination-out';for(let i=0;i<9000;i++){g.fillStyle=`rgba(0,0,0,${R()*.5})`;g.fillRect(R()*w,R()*h,2+R()*14,1+R()*5)}for(let i=0;i<60;i++){g.fillStyle=`rgba(0,0,0,${R()*.3})`;g.beginPath();g.ellipse(R()*w,R()*h,20+R()*90,10+R()*40,0,0,7);g.fill()}}),.72);
const ghosts=[ghost('KOVAL & SONS','TAILORS SINCE 1911','#27405a'),ghost('SUNNYSIDE','ICE COLD BEER','#6d2a22'),ghost('DELTA','CIGARS 5c','#2f4a34')];let gi=0;
const acM=wallMat('c1',0x8d9496,2.1);
// Painted the way real ones are: some bare brick, but also cream, seafoam, coral, white and blue, all a few years old
const OLD={brickR:['b4',0xffc2ae,1.6,'small',0xc9c2b2],brickT:['b1',0xfff0dc,2.5,'large',0x8a8478],brickD:['b3',0xffd2a0,3.1,'small',0xb8ae9c],cream:['p1',0xffe6b8,1.8,'small',0x8f8676],pinkish:['p3',0xffb8a2,1.9,'large',0xa79c90],white:['b6',0xf6f8ff,2.7,'double',0x8d8a86],sage:['p4',0x9ad6c0,1.7,'large',0x7a8078],conc:['c1',0xe2ebf4,2.7,'large',0x7c7c7e],conc2:['b2',0x9cc0ea,2.4,'double',0x7c8088]};
const styleName=new Map(Object.entries(S).map(([k,v])=>[v,k]));
function oldBuilding(x0,x1,z0,z1,floors,name,o){
 const[tk,tint,gain,win,stone]=OLD[name],G=4.3,F=3,h=G+(floors-1)*F,w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2,I=.3,W=wallMat(tk,tint,gain);
 wall(w-I*2,h,d-I*2,W,cx,h/2+.15,cz);boxes.push(new THREE.Box3(new THREE.Vector3(x0,0,z0),new THREE.Vector3(x1,h,z1)));
 // roof
 wall(w-.4,.1,d-.4,pick(roofMs),cx,h+.2,cz);if(R()<.55){const a=cx+(R()-.5)*w*.4,b=cz+(R()-.5)*d*.4;box(1.9,.34,3.1,darkM,a,h+.4,b);for(const k of[-1,0,1])put(new THREE.PlaneGeometry(1.6,.86).rotateX(-Math.PI/2),skyM,a,h+.585,b+k*.98,0,false)}
 for(const[a,b,c,e]of[[cx,z0+.15,w,.3],[cx,z1-.15,w,.3],[x0+.15,cz,.3,d],[x1-.15,cz,.3,d]])wall(c,1,e,W,a,h+.6,b);
 for(const[a,b,c,e]of[[cx,z0+.15,w+.14,.44],[cx,z1-.15,w+.14,.44],[x0+.15,cz,.44,d+.14],[x1-.15,cz,.44,d+.14]])wall(c,.12,e,wallMat('c1',0xc9bda8,2.6),a,h+1.14,b);
 const n=Math.max(2,Math.round(w*d/46));for(let i=0;i<n;i++){const a=x0+1.8+R()*(w-3.6),b=z0+1.8+R()*(d-3.6),k=R();if(k<.5){const q=1.1+R()*1.1;wall(q*1.25,q*.8,q,acM,a,h+.25+q*.4,b);for(let v=0;v<5;v++)for(const e of[-1,1]){box(q*1.05,.03,.03,darkM,a,h+.36+q*.12*(v+.6),b+e*(q/2+.012));box(.03,.03,q*.8,darkM,a+e*(q*.625+.012),h+.36+q*.12*(v+.6),b)}box(q*1.33,.07,q*1.08,darkM,a,h+.24,b);put(new THREE.CylinderGeometry(q*.33,q*.33,.08,14),darkM,a,h+.3+q*.8,b)}else if(k<.75)box(.4,.36,2+R()*5,metalM,a,h+.5,b,R()<.5?0:Math.PI/2);else if(k<.80)put(new THREE.CylinderGeometry(.13,.13,1.3,8),metalM,a,h+.85,b);else{wall(2.6,2.3,2.4,W,a,h+1.3,b);box(1,1.9,.08,darkM,a,h+1.15,b-1.24);box(.34,.16,.2,roofLampM,a,h+2.3,b-1.32);put(new THREE.PlaneGeometry(8.5,8.5).rotateX(-Math.PI/2),poolM,a,h+.27,b-2.5,0,false);put(new THREE.PlaneGeometry(3,2.2).rotateY(Math.PI),poolM,a,h+1.4,b-1.3,0,false)}}
 if(floors>2&&R()<.7){const a=x0+w*.35,b=z0+d*.65;put(new THREE.CylinderGeometry(1.3,1.35,2.6,18),mat(0x5a4230),a,h+3.6,b);put(new THREE.ConeGeometry(1.5,.9,18),darkM,a,h+5.3,b);for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]])box(.12,2.3,.12,darkM,a+i*.8,h+1.2,b+j*.8)}
 for(const[fx,fz,ry,len,side]of[[x1,cz,Math.PI/2,d,'e'],[x0,cz,-Math.PI/2,d,'w'],[cx,z1,0,w,'n'],[cx,z0,Math.PI,w,'s']]){
  const f=new THREE.Vector3(Math.sin(ry),0,Math.cos(ry)),t=new THREE.Vector3(f.z,0,-f.x),street=(o.street??'').includes(side),at=(u,out,y)=>[fx+t.x*u+f.x*out,y,fz+t.z*u+f.z*out];
  const bays=Math.floor((len-.3)/3),m=(len-bays*3)/2,flat=side==='n'&&!street;
  const strip=(u,wd,y,ht)=>{if(wd<.02)return;const g=uvFix(new THREE.PlaneGeometry(wd,ht).translate(u,y,0));const q=put(g,W,...at(0,0,.15),ry)};
  if(flat){strip(0,len,h/2,h);continue}
  strip(-len/2+m/2,m,h/2,h);strip(len/2-m/2,m,h/2,h);
  const blank=side==='s'&&!street&&R()<.55;
  // upper floors
  for(let k=1;k<floors;k++){const y=.15+G+(k-1)*F;
   for(let i=0;i<bays;i++){const u=-len/2+m+(i+1)*3;const wd=!street&&(blank||(i*7+k*3)%5===0);
    inst('pan'+(wd?'blank':win)+W.uuid,panels[wd?'blank':win],W,...at(u,0,y),ry);
    if(!wd){const[a,b]=holes[win];kit3('window_centered_'+win+'_02',win==='small'?0xd8d0c0:0x9a938a,...at(u,0,y),ry);inst('og',pane,oldGlass,...at(u+(a+b)/2,-.17,y+1.3),ry,b-a,1.9);
     inst('t'+stone,unit,mat(stone),...at(u+(a+b)/2,.05,y+.28),ry,b-a+.34,.13,.24);inst('t'+stone,unit,mat(stone),...at(u+(a+b)/2,.02,y+2.38),ry,b-a+.3,.26,.12);
     if(street){
      // Side reveals and projecting sill with a dark underside.
      for(const edge of [a,b])inst('jamb',unit,mat(stone),...at(u+edge,-.035,y+1.32),ry,.10,2.02,.31);
      inst('sill',unit,mat(stone),...at(u+(a+b)/2,.13,y+.27),ry,b-a+.46,.115,.42);
      inst('lip',unit,darkM,...at(u+(a+b)/2,.11,y+.19),ry,b-a+.29,.048,.25);
      inst('cap',unit,mat(stone),...at(u+(a+b)/2,.085,y+2.54),ry,b-a+.5,.085,.28);
     }
     inst('drip',pane,drip,...at(u+(a+b)/2,.015,y-.62),ry,b-a+.5,1.7);
     if(win==='small'&&R()<.2){inst('m',unit,metalM,...at(u-1.5,.22,y+.62),ry,.7,.42,.5)}}
    if(k===floors-1)inst('soot',pane,sootM,...at(u-1.5,.012,y+2.3),ry,3,1.4)}
   // stone course between floors
   if(street)inst('t'+stone,unit,mat(stone),...at(0,.04,y-.02),ry,len,.16,.12)}
  // cornice
  if(street||side==='s')for(let i=0;i<Math.ceil(len/3);i++){const q=len/Math.ceil(len/3);kit3('crown_standard_standard_01',stone,...at(-len/2+(i+1)*q,.02,h-.42),ry,q/3,1,1.15)}
  if(blank&&floors>1&&bays>2){const g=ghosts[gi++%3];inst('gh'+gi%3,pane,g,...at(0,.02,G+(floors-1)*F*.5),ry,Math.min(len*.72,9),Math.min((floors-1)*F*.8,4.6))}
  // down pipe
  inst('pipe',pipeG,darkM,...at(len/2-.25,.12,h/2),ry,1,h,1);
  if(street){
   for(let y=1.1;y<h;y+=2.7)inst('collar',unit,metalM,...at(len/2-.25,.12,y),ry,.23,.09,.22);
   for(const end of [-1,1]){
    const u=end*(len/2-.38);
    for(let y=4.8;y<h-.35;y+=.56)inst('corner',unit,mat(stone),...at(u,.024,y),ry,.48,.49,.13);
   }
   inst('lintel',unit,darkM,...at(0,.075,G-.19),ry,len,.095,.23);
  }
  // fire escape
  if(street&&floors>2&&bays>2&&!o.noEscape){const u=-len/2+m+Math.floor(bays/2)*3;for(let k=1;k<floors;k++){const y=.15+G+(k-1)*F+.72,e=k===1?'bottom':'middle';kit3('modular_fire_escape_platform_'+e,0xb8b4ac,...at(u,.55,y),ry+Math.PI);kit3('modular_fire_escape_railing_'+e,0xb8b4ac,...at(u,.55,y+.64),ry+Math.PI);if(k<floors-1)kit3('modular_fire_escape_stairs',0xb8b4ac,...at(u,.62,y+2.35),ry+Math.PI)}kit3('modular_fire_escape_ladder_bottom',0xb8b4ac,...at(u+1.6,.95,3.1+.9),ry)}
  // street level
  if(!street){for(let i=0;i<bays;i++)inst('panblank'+W.uuid,panels.blank,W,...at(-len/2+m+(i+1)*3,0,.15),ry);strip(0,bays*3,3+(G-3)/2,G-3);if(R()<.7)inst('tag'+(gi%4),pane,tags[gi%4],...at((R()-.5)*len*.5,.02,1.5),ry,3.6,1.8);inst('soot',pane,sootM,...at(0,.013,3.6),ry,len,1.3)}
  else{const shops=Math.max(1,Math.round(len/6.6)),sw=len/shops;strip(0,bays*3,G-.42,.85);
   for(let i=0;i<shops;i++){const u=-len/2+(i+.5)*sw,shut=R()<.2,p=Math.floor(R()*16),fb=pick(fabric);
    for(const v of[-sw/2+.24,sw/2-.24]){const g=uvFix(new THREE.BoxGeometry(.48,3.6,.34).translate(u+v,1.8,0));put(g,W,...at(0,-.1,.15),ry)}
    if(shut){const q=Math.round((sw-1)/1.5),c=(sw-1)/q;for(let j=0;j<q;j++)kit3('rollershutter_door',0x8a8a88,...at(u-(sw-1)/2+(j+.5)*c,-.24,.17),ry,c/1.08,1.38,1);if(R()<.6){const g=Math.floor(R()*4);inst('stag'+g,pane,tags[g],...at(u+(R()-.5)*.5,.1,1.45),ry,Math.min(4.2,sw*.72),2)}}
    else{inst('og2',pane,glassM,...at(u-sw*.10,-.16,1.85),ry,sw*.62,2.5);inst('og2',pane,glassM,...at(u+sw*.33,-.3,1.6),ry,1.0,2.6);for(const v of[-sw*.41,-sw*.1,sw*.21,sw*.25,sw*.42])inst('d',unit,darkM,...at(u+v,-.12,1.7),ry,.09,3.1,.14);inst('d',unit,darkM,...at(u-sw*.1,-.1,.4),ry,sw*.62,.5,.18);inst('d',unit,darkM,...at(u,-.1,3.2),ry,sw*.86,.2,.18);
     if(R()<.6){springy(at,u,sw);const a=new THREE.Mesh(new THREE.BoxGeometry(sw*.86,.05,1.6),fb);a.position.set(...at(u,.8,3.1));a.rotation.set(.34,ry,0,'YXZ');a.castShadow=a.receiveShadow=true;statics.push(a);inst('f'+fabric.indexOf(fb),unit,fb,...at(u,1.55,2.71),ry,sw*.86,.26,.04)}}
    if(shut&&R()<.8)inst('pap',pane,paperM,...at(u+sw/2-.24,.09,1.7),ry,.5,1.2);
    if(!shut||R()<.4){signs.push({pos:new THREE.Vector3(...at(u,.2,3.83)),yaw:ry,w:Math.min(3.7,sw*.62),h:Math.min(3.7,sw*.62)*.25,pick:p,base:new THREE.Vector3(),tall:.01});lights.push({x:at(u,2.2,0)[0],z:at(u,2.2,0)[2],r:6,color:pick([0xffc070,0xffb060,0xff7a9a,0x6fd0ff]),power:.7})}}
   for(let i=0;i<Math.ceil(len/3);i++){const q=len/Math.ceil(len/3);kit3('crown_standard_standard_01',stone,...at(-len/2+(i+1)*q,.0,G-.12),ry,q/3,.62,.8)}
   inst('soot',pane,sootM,...at(0,.016,G-.35),ry,len,.7)}}
 return h}
const newBuilding=building;building=(x0,x1,z0,z1,f,st,o={})=>{const n=styleName.get(st),from=statics.length,h=OLD[n]&&!o.plain&&f<9?oldBuilding(x0,x1,z0,z1,f,n,o):newBuilding(x0,x1,z0,z1,f,st,o);/* the skyline doesn't shade the streets: it's far off, and it would only take their sun */if(f>8)for(let i=from;i<statics.length;i++)statics[i].castShadow=false;return h};
// Lets a surface open a clean round window when it stands between the camera and the car.
const cutDone=new Set();
export function cutaway(m){if(cutDone.has(m)||m.isShaderMaterial)return;cutDone.add(m);const old=m.onBeforeCompile,key=m.customProgramCacheKey.call(m);m.onBeforeCompile=(h,r)=>{old.call(m,h,r);h.uniforms.uHole=shared.uHole;if(/vCut/.test(h.vertexShader))return;
 h.vertexShader='varying vec3 vCut;\n'+h.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\nvCut=mvPosition.xyz;');
 h.fragmentShader='varying vec3 vCut;uniform vec4 uHole;\n'+h.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nfloat cutD=9.;if(uHole.w>0.&&-vCut.z< -uHole.z-3.){cutD=distance(normalize(vCut),normalize(uHole.xyz));if(cutD<uHole.w)discard;}').replace('#include <tonemapping_fragment>','gl_FragColor.rgb=mix(vec3(1.,.93,.8)*.55,gl_FragColor.rgb,smoothstep(uHole.w+.002,uHole.w+.006,cutD));\n#include <tonemapping_fragment>')};m.customProgramCacheKey=()=>'cut'+key}
// Turns everything collected so far into as few draws as possible.
const details=[];
// three re-picks a shader every time a material goes from a plain mesh to an instanced one and back. A copy for the
// instanced ones looks the same and never switches.
const twins=new Map();
function twin(m){let t=twins.get(m);if(!t){t=m.clone();t.onBeforeCompile=m.onBeforeCompile;t.customProgramCacheKey=m.customProgramCacheKey;if(cutDone.has(m))cutDone.add(t);twins.set(m,t)}return t}
// A sketch of the walls, depth only, drawn before anything else. Whatever they hide is then skipped instead of being
// fully lit and painted over. Set back a hair, so the real walls always land on top of it.
const sketchM=new THREE.MeshBasicMaterial({colorWrite:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:8});cutaway(sketchM);
const sketchI=twin(sketchM);
const sketch=o=>{o.layers.set(1);/* only your own view: the reflections are small enough not to need it */o.renderOrder=-5;o.castShadow=o.receiveShadow=false;stage.add(o)};
export function flush(cut){
 const lots={},solid={},pans={};for(const o of statics){o.updateMatrix();const col=PLAIN.get(o.material),g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone());for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);g.applyMatrix4(o.matrix);if(!o.material.transparent&&o.material.side===THREE.FrontSide&&!o.material.alphaTest&&o.material.depthWrite){const q=new THREE.BufferGeometry();q.setAttribute('position',g.attributes.position);(solid[Math.floor(o.position.x/CELL)+','+Math.floor(o.position.z/CELL)]??=[]).push(q)}if(col){const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)col.toArray(a,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2))}
  const m=col?plain(cut||cutDone.has(o.material),false):o.material,k=m.uuid+(o.castShadow?1:0)+'@'+Math.floor(o.position.x/CELL)+','+Math.floor(o.position.z/CELL);(lots[k]??={m,cast:o.castShadow,l:[]}).l.push(g)}
 statics.length=0;for(const l of Object.values(solid))sketch(new THREE.Mesh(mergeGeometries(l),sketchM));
 for(const{m,cast,l}of Object.values(lots)){const o=new THREE.Mesh(mergeGeometries(l),m);o.castShadow=cast;o.receiveShadow=true;stage.add(o);if(cut)cutaway(m)}
 for(const[key,{geo,m:m0,l,name,each}]of Object.entries(bag)){const flat=PLAIN.has(m0),m=flat?plain(cut||cutDone.has(m0),true):twin(m0);const k=new THREE.InstancedMesh(geo,m,l.length),o=new THREE.Object3D();l.forEach(([x,y,z,ry,a,b,c,col],i)=>{o.position.set(x,y,z);o.rotation.y=ry;o.scale.set(a,b,c);o.updateMatrix();k.setMatrixAt(i,o.matrix);if(each)k.setColorAt(i,col)});k.computeBoundingSphere();const fine=name.startsWith('kit:window');const mid=k.boundingSphere.center,out=Math.abs(mid.x)>78||Math.abs(mid.z)>98;k.castShadow=geo!==pane&&!name.startsWith('kit:')&&!m.transparent&&!out;if(out&&geo===unit)k.layers.set(1);k.receiveShadow=true;
  // small scanned parts: left out of puddle reflections, and hidden far away
  if(name.startsWith('kit:')||['drip','soot','pap'].includes(name)){k.layers.set(1);details.push([k,fine||name==='drip'?46:74])}
  stage.add(k);if(name.startsWith('pan')&&m.side===THREE.FrontSide)(pans[geo.uuid+key.split('@')[1]]??={geo,l:[]}).l.push(k);if(cut)cutaway(m);if(cut&&flat)cutDone.add(m0);delete bag[key]}
 for(const{geo,l}of Object.values(pans)){const q=new THREE.InstancedMesh(geo,sketchI,l.reduce((a,k)=>a+k.count,0));let i=0;for(const k of l){q.instanceMatrix.array.set(k.instanceMatrix.array,i*16);i+=k.count}q.computeBoundingSphere();sketch(q)}}
export function cull(at){for(const[m,far]of details){const c=m.boundingSphere;m.visible=Math.hypot(c.center.x-at.x,c.center.z-at.z)<far+c.radius}}
const pool=(x,y,z,s)=>put(new THREE.PlaneGeometry(s,s).rotateX(-Math.PI/2),poolM,x,y,z,0,false);
const shopGlass=g=>{const m=townMaterial(new THREE.MeshStandardMaterial({color:new THREE.Color(.18,g,.95)}),{windows:true}),c=m.onBeforeCompile;m.onBeforeCompile=h=>{c(h);city(h)};m.customProgramCacheKey=()=>'cityglass';return m};
export {shopGlass,roofMs,roofLampM,pool,glassM,R,pick,boxes,trunks,lights,signs,awnings,put,box,wall,inst,unit,pane,mat,darkM,metalM,fabric,S,building,ground,wallMat,decalM,cv,tags,uvFix,pbr};
