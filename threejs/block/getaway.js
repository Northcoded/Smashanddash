// The getaway car. One detailed model, already cut into everything that can come off it, put together here with the same sockets the
// built cars have, so damage, replays and the crew don't know the difference. +Z is forward, wheels on y = 0.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { dentable, engineBay, materials, riderM, riders } from './cars80.js';
import { shared as weather } from '../materials.js';
import { rig } from './cabin.js';

export const loadGetaway = async () => { const g = await new GLTFLoader().loadAsync(new URL('./assets/getaway.glb', import.meta.url).href), out = {}; g.scene.traverse((o) => { if (o.isMesh) out[o.name] = o; }); return out; };

const WHEELS = ['w_fr', 'w_fl', 'w_br', 'w_bl'];
// Glass, as corners: bottom front, bottom back, top back, top front (or left to right for the screens)
const GLASS = {
	front: [[[.70, 1.03, .70], [-.70, 1.03, .70], [-.575, 1.345, .27], [.575, 1.345, .27], .07]],
	rear: [[[-.655, .985, -1.32], [.655, .985, -1.32], [.555, 1.335, -.80], [-.555, 1.335, -.80], -.05]],
	left: [[[.795, 1.0, .60], [.80, 1.0, -.46], [.665, 1.33, -.42], [.665, 1.33, .18], 0], [[.80, 1.0, -.53], [.80, 1.0, -.88], [.665, 1.335, -.76], [.665, 1.335, -.53], 0]],
};
GLASS.right = GLASS.left.map((q) => q.map((c) => Array.isArray(c) ? [-c[0], c[1], c[2]] : c));
// A pane, bowed along its width by `bow` so it catches the light like glass and not like cardboard
function pane(quads) {
	const pos = [], idx = [], n = 8;
	for (const [a, b, c, d, bow] of quads) {
		const base = pos.length / 3;
		for (let j = 0; j <= 2; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / 2, k = bow * (1 - (u * 2 - 1) ** 2), at = (m) => (a[m] * (1 - u) + b[m] * u) * (1 - v) + (d[m] * (1 - u) + c[m] * u) * v; pos.push(at(0), at(1), at(2) + k); }
		for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const p = base + j * (n + 1) + i; idx.push(p, p + 1, p + n + 2, p, p + n + 2, p + n + 1); }
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// The model's own paint, chrome and rubber, with what the street does to it on top: lamps, rain and blood
function skin(from, lamps, gore) {
	const m = new THREE.MeshPhysicalMaterial({ map: from.map, normalMap: from.normalMap, roughnessMap: from.roughnessMap, metalnessMap: from.metalnessMap, metalness: 1, roughness: .92, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1.25, side: THREE.DoubleSide });
	m.normalScale.set(.8, .8); m.map.anisotropy = 8;
	m.onBeforeCompile = (h) => {
		Object.assign(h.uniforms, { uWet: weather.uWet, uTime: weather.uTime, uGore: gore, uHead: { get value() { return lamps.head.emissiveIntensity; } }, uTail: { get value() { return lamps.tail.emissiveIntensity; } } });
		h.vertexShader = 'attribute vec3 rest;varying vec3 vO,vNO;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=rest;vNO=normal;');
		h.fragmentShader = `varying vec3 vO,vNO;uniform float uWet,uTime,uHead,uTail;uniform vec2 uGore;float paint_;
			float ph(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y);}
			float sp(vec2 p,float d){float o=0.;for(int i=0;i<3;i++){float s=i==0?8.:i==1?21.:47.,k=i==0?.30:i==1?.55:.85;vec2 g=p*s+float(i)*7.3,c=floor(g),f=fract(g)-.5-(vec2(ph(c+3.1),ph(c+8.7))-.5)*.5;float r=(.09+.34*ph(c+5.3)*min(1.,d*1.4))*step(ph(c),d*k),w=(fwidth(g.x)+fwidth(g.y))*.7;o=max(o,mix(step(.001,r)*smoothstep(r+w*.5,r-w*.5,length(f)),d*k*.42,smoothstep(.45,1.3,w)));}return o;}
			float inbox(vec2 p,vec2 a,vec2 b){vec2 q=step(a,p)*step(p,b);return q.x*q.y;}\n` + h.fragmentShader
			.replace('#include <map_fragment>', `#include <map_fragment>
				paint_=smoothstep(.12,.30,diffuseColor.r-max(diffuseColor.g,diffuseColor.b));
				{float side=step(.6,abs(vNO.x)),up=step(.6,vNO.y),k=max(smoothstep(.9,2.3,vO.z)*uGore.x,smoothstep(.62,.25,vO.y)*side*uGore.y);vec2 q=side>.5?vO.zy:up>.5?vO.xz:vO.xy;
				float on=max(sp(q,clamp(k*(.55+.75*pn(q*2.3+3.)),0.,1.)),smoothstep(1.02-k*.5,1.06-k*.5,pn(q*6.)*.6+pn(q*15.)*.4))*step(.01,k);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.235,.007,.008),on*.95);paint_*=1.-on;}`)
			.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,min(roughnessFactor,.42),paint_)*(1.-.25*uWet);')
			.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
				{float ax=abs(vO.x);float h_=step(2.12,vO.z)*inbox(vec2(ax,vO.y),vec2(.455,.672),vec2(.80,.80))*smoothstep(.10,.35,dot(diffuseColor.rgb,vec3(.33)));
				float t_=step(vO.z,-2.25)*inbox(vec2(ax,vO.y),vec2(.235,.70),vec2(.84,.845))*smoothstep(.02,.12,diffuseColor.r-diffuseColor.b);
				totalEmissiveRadiance+=vec3(1.,.90,.70)*h_*uHead*1.1+mix(diffuseColor.rgb*2.,vec3(1.,.03,.015),.8)*t_*uTail*1.1;paint_*=1.-t_;}`)
			.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=paint_;')
			.replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
				if(uWet>.3){float sd=step(.6,abs(vNO.x));vec2 u=(sd>.5?vO.zy:vO.xz)*34.;if(sd>.5)u.y+=uTime*mix(.2,2.4,ph(vec2(floor(u.x),7.)));vec2 c=floor(u),q=fract(u)-.5-(vec2(ph(c),ph(c+5.))-.5)*.5;float rr=.16+.22*ph(c+9.);if(sd>.5)q.y*=.45;float in1=step(length(q),rr)*step(.45,ph(c+2.))*(1.-smoothstep(.35,.9,fwidth(u.x)+fwidth(u.y)));
				vec3 bump=(sd>.5?vec3(0.,q.y,q.x):vec3(q.x,0.,q.y))/rr*in1;clearcoatNormal=normalize(clearcoatNormal+normalize((viewMatrix*vec4(bump,0.)).xyz+1e-5)*.28*in1);}`);
	};
	m.customProgramCacheKey = () => 'getaway';
	return m;
}

export function getaway(parts, crew) {
	const g = new THREE.Group(), data = g.userData, M = materials('coupe');
	data.kind = 'getaway'; data.gore = new THREE.Vector2();
	data.head = { emissiveIntensity: 0 }; data.tail = { emissiveIntensity: 0 };
	const coat = skin(parts.body.material, data, { value: data.gore });
	// `rest` is where each point sits on the car. It stays put when the metal moves, or the part does
	const make = (name, { soft = true, move, flat = soft } = {}) => {
		const q = flat ? parts[name].geometry.toNonIndexed() : parts[name].geometry.clone();
		q.setAttribute('rest', q.attributes.position.clone());
		if (move) q.translate(-move[0], -move[1], -move[2]);
		const m = new THREE.Mesh(q, coat); m.name = name; m.castShadow = m.receiveShadow = true; m.userData.soft = soft; return m;
	};
	const wheels = WHEELS.map((name) => {
		const w = new THREE.Group(), [x, z] = parts[name].userData.at, t = make(name, { soft: false });
		const r = t.geometry.attributes.rest; for (let i = 0; i < r.count; i++) r.setXYZ(i, 0, 1, 0);   // no lamps or blood on the hubs
		w.name = z > 0 ? 'wheel-front' : 'wheel-back'; w.position.set(x, .345, z); w.rotation.order = 'YXZ'; w.add(t); g.add(w); return w;
	});
	const body = make('body'); body.userData.outline = true; g.add(body, make('inside', { soft: false }), engineBay(M));
	data.panels = {};
	for (const n of ['hood', 'trunk', 'roof']) { const m = make(n); m.userData.outline = true; data.panels[n] = m; g.add(m); }
	data.panes = {};
	for (const [n, q] of Object.entries(GLASS)) { const m = new THREE.Mesh(pane(q), M.glass); m.receiveShadow = true; data.panes[n] = m; g.add(m); }
	data.bumpers = new Map();
	for (const [side, n, at] of [[1, 'bumperF', [0, .48, 2.25]], [-1, 'bumperB', [0, .55, -2.36]]]) { const m = make(n, { soft: false, move: at }); m.position.set(...at); m.userData.home = m.position.clone(); g.add(m); data.bumpers.set(side, m); }
	dentable(g);
	const riding = new THREE.Mesh(riders('getaway', crew), riderM); riding.castShadow = riding.receiveShadow = true; g.add(riding);
	// Front doors, and the little windows behind them for the two in the back
	const doors = [['door_l', [.86, .70, .77], .62], ['door_r', [-.86, .70, .77], .62], ['quart_l', [.74, 1.17, -.52], .18], ['quart_r', [-.74, 1.17, -.52], .18]].map(([n, at, half]) => {
		const h = new THREE.Group(); h.position.set(...at); h.userData.home = h.position.clone(); h.userData.half = half; h.add(make(n, { soft: false, move: at })); g.add(h); return h;
	});
	data.wheels = wheels;
	rig(g, riding, coat, M.chrome, wheels, doors);
	return g;
}
