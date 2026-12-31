// The getaway car, and the police. Each is one detailed model, already cut into everything that can come off it, put together here with the same sockets the
// built cars have, so damage, replays and the crew don't know the difference. +Z is forward, wheels on y = 0.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { canDent, decal, dentable, engineBay, Fleet, materials, riderM, riders } from './cars80.js';
import { shared as weather } from '../materials.js';
import { rig } from './cabin.js';
import { asset } from './phone.js';
import { MADE, seated } from './figure.js';

const load = async (name) => { const g = await new GLTFLoader().loadAsync(asset(`${name}.glb`)), out = {}; g.scene.traverse((o) => { if (o.isMesh) out[o.name] = o; }); return out; };
export async function loadCars() {
	const [getaway, patrol, sedan, wagon, coupe] = await Promise.all(['getaway', 'patrol', 'sedan', 'wagon', 'coupe'].map(load));
	// Traffic is drawn many at once. The coupe out there is the same car as yours, so it borrows the pictures
	Fleet.models = { sedan: traffic(sedan.car, sedan.car.material, 'sedan'), wagon: traffic(wagon.car, wagon.car.material, 'wagon'), coupe: traffic(coupe.car, getaway.body.material, 'coupe') };
	return { getaway, patrol };
}

const WHEELS = ['w_fr', 'w_fl', 'w_br', 'w_bl'];
// Glass, as corners: bottom front, bottom back, top back, top front (or left to right for the screens)
const PANES = {
	front: [[[.70, 1.03, .70], [-.70, 1.03, .70], [-.575, 1.345, .27], [.575, 1.345, .27], .07]],
	rear: [[[-.655, .985, -1.32], [.655, .985, -1.32], [.555, 1.335, -.80], [-.555, 1.335, -.80], -.05]],
	left: [[[.795, 1.0, .60], [.80, 1.0, -.46], [.665, 1.33, -.42], [.665, 1.33, .18], 0], [[.80, 1.0, -.53], [.80, 1.0, -.88], [.665, 1.335, -.76], [.665, 1.335, -.53], 0]],
};
PANES.right = PANES.left.map((q) => q.map((c) => Array.isArray(c) ? [-c[0], c[1], c[2]] : c));
const PATROL = {
	front: [[[.72, 1.02, .88], [-.72, 1.02, .88], [-.57, 1.35, .42], [.57, 1.35, .42], .06]],
	rear: [[[-.66, .99, -1.42], [.66, .99, -1.42], [.55, 1.33, -1.0], [-.55, 1.33, -1.0], -.05]],
	left: [[[.79, .99, .78], [.79, .99, -.08], [.635, 1.33, -.06], [.635, 1.33, .36], 0], [[.79, .99, -.14], [.79, .99, -.86], [.635, 1.33, -.72], [.635, 1.33, -.14], 0]],
};
PATROL.right = PATROL.left.map((q) => q.map((c) => Array.isArray(c) ? [-c[0], c[1], c[2]] : c));
// What's where on each. head and tail: boxes round the lamps, [across from, up from, across to, up to, how far along]
const SPECS = {
	getaway: { glass: PANES, crew: 'getaway', y: .345, bumpers: [[1, 'bumperF', [0, .48, 2.25]], [-1, 'bumperB', [0, .55, -2.36]]], head: [.455, .672, .80, .80, 2.12], tail: [.235, .70, .84, .845, -2.25], bar: 9,
		doors: [['door_l', [.86, .70, .77], .62], ['door_r', [-.86, .70, .77], .62], ['quart_l', [.74, 1.17, -.52], .18], ['quart_r', [-.74, 1.17, -.52], .18]] },
	patrol: { glass: PATROL, crew: 'patrol', y: .33, bumpers: [[1, 'bumperF', [0, .45, 2.33]], [-1, 'bumperB', [0, .47, -2.5]]], head: [.43, .66, .80, .80, 2.05], tail: [.25, .60, .84, .80, -2.40], bar: 1.42,
		doors: [['door_fl', [.86, .70, .98], .54], ['door_fr', [-.86, .70, .98], .54], ['door_bl', [.86, .70, -.11], .4], ['door_br', [-.86, .70, -.11], .4]] },
};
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
function skin(from, lamps, gore, spec) {
	const v = (l) => l.map((x) => x.toFixed(3)).join(','), H = spec.head, T = spec.tail, patrol = spec.bar < 9;
	const m = new THREE.MeshPhysicalMaterial({ map: from.map, normalMap: from.normalMap, roughnessMap: from.roughnessMap, metalnessMap: from.metalnessMap, metalness: 1, roughness: .92, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1.25, side: THREE.DoubleSide });
	m.normalScale.set(.8, .8); m.map.anisotropy = 8;
	m.onBeforeCompile = (h) => {
		Object.assign(h.uniforms, { uWet: weather.uWet, uTime: weather.uTime, uGore: gore, uHead: { get value() { return lamps.head.emissiveIntensity; } }, uTail: { get value() { return lamps.tail.emissiveIntensity; } }, uBar: { get value() { return flash.set((lamps.bar?.[0].bulb.material.color.r ?? 0) / 5, (lamps.bar?.[1].bulb.material.color.b ?? 0) / 5); } } });
		h.vertexShader = 'attribute vec3 rest;varying vec3 vO,vNO;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=rest;vNO=normal;');
		h.fragmentShader = `varying vec3 vO,vNO;uniform float uWet,uTime,uHead,uTail;uniform vec2 uGore,uBar;float paint_;
			float ph(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y);}
			float sp(vec2 p,float d){float o=0.;for(int i=0;i<3;i++){float s=i==0?8.:i==1?21.:47.,k=i==0?.30:i==1?.55:.85;vec2 g=p*s+float(i)*7.3,c=floor(g),f=fract(g)-.5-(vec2(ph(c+3.1),ph(c+8.7))-.5)*.5;float r=(.09+.34*ph(c+5.3)*min(1.,d*1.4))*step(ph(c),d*k),w=(fwidth(g.x)+fwidth(g.y))*.7;o=max(o,mix(step(.001,r)*smoothstep(r+w*.5,r-w*.5,length(f)),d*k*.42,smoothstep(.45,1.3,w)));}return o;}
			float inbox(vec2 p,vec2 a,vec2 b){vec2 q=step(a,p)*step(p,b);return q.x*q.y;}\n` + h.fragmentShader
			.replace('#include <map_fragment>', `#include <map_fragment>
				paint_=${patrol ? 'smoothstep(.6,.3,texture2D(metalnessMap,vMetalnessMapUv).b)*step(.36,vO.y)' : 'smoothstep(.12,.30,diffuseColor.r-max(diffuseColor.g,diffuseColor.b))'};
				{float side=step(.6,abs(vNO.x)),up=step(.6,vNO.y),k=max(smoothstep(.9,2.3,vO.z)*uGore.x,smoothstep(.62,.25,vO.y)*side*uGore.y);vec2 q=side>.5?vO.zy:up>.5?vO.xz:vO.xy;
				float on=max(sp(q,clamp(k*(.55+.75*pn(q*2.3+3.)),0.,1.)),smoothstep(1.02-k*.5,1.06-k*.5,pn(q*6.)*.6+pn(q*15.)*.4))*step(.01,k);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.235,.007,.008),on*.95);paint_*=1.-on;}`)
			.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,min(roughnessFactor,.42),paint_)*(1.-.25*uWet);')
			.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
				{float ax=abs(vO.x);float h_=step(${H[4].toFixed(2)},vO.z)*inbox(vec2(ax,vO.y),vec2(${v(H.slice(0,2))}),vec2(${v(H.slice(2,4))}))*smoothstep(.10,.35,dot(diffuseColor.rgb,vec3(.33)));
				float t_=step(vO.z,${T[4].toFixed(2)})*inbox(vec2(ax,vO.y),vec2(${v(T.slice(0,2))}),vec2(${v(T.slice(2,4))}))*smoothstep(.02,.12,diffuseColor.r-diffuseColor.b);
				totalEmissiveRadiance+=vec3(1.,.90,.70)*h_*uHead*1.1+mix(diffuseColor.rgb*2.,vec3(1.,.03,.015),.8)*t_*uTail*1.1;paint_*=1.-t_;
				${patrol ? 'if(vO.y>1.42){float rd=smoothstep(.05,.25,diffuseColor.r-diffuseColor.b),bl=smoothstep(.03,.2,diffuseColor.b-diffuseColor.r);totalEmissiveRadiance+=vec3(6.,.12,.05)*rd*uBar.x+vec3(.12,.4,7.)*bl*uBar.y;paint_=0.;}' : ''}}`)
			.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=paint_;')
			.replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
				if(uWet>.3){float sd=step(.6,abs(vNO.x));vec2 u=(sd>.5?vO.zy:vO.xz)*34.;if(sd>.5)u.y+=uTime*mix(.2,2.4,ph(vec2(floor(u.x),7.)));vec2 c=floor(u),q=fract(u)-.5-(vec2(ph(c),ph(c+5.))-.5)*.5;float rr=.16+.22*ph(c+9.);if(sd>.5)q.y*=.45;float in1=step(length(q),rr)*step(.45,ph(c+2.))*(1.-smoothstep(.35,.9,fwidth(u.x)+fwidth(u.y)));
				vec3 bump=(sd>.5?vec3(0.,q.y,q.x):vec3(q.x,0.,q.y))/rr*in1;clearcoatNormal=normalize(clearcoatNormal+normalize((viewMatrix*vec4(bump,0.)).xyz+1e-5)*.28*in1);}`);
	};
	m.customProgramCacheKey = () => spec.crew;
	return m;
}

const flash = new THREE.Vector2();
export function hero(kind, parts, crew, number) {
	const spec = SPECS[kind];
	const g = new THREE.Group(), data = g.userData, M = materials('coupe');
	data.kind = kind; data.gore = new THREE.Vector2();
	data.head = { emissiveIntensity: 0 }; data.tail = { emissiveIntensity: 0 };
	const coat = skin(parts.body.material, data, { value: data.gore }, spec);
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
		w.name = z > 0 ? 'wheel-front' : 'wheel-back'; w.position.set(x, spec.y, z); w.rotation.order = 'YXZ'; w.add(t); g.add(w); return w;
	});
	const body = make('body'); body.userData.outline = true; g.add(body, make('inside', { soft: false }), engineBay(M));
	data.panels = {};
	for (const n of ['hood', 'trunk', 'roof']) { const m = make(n); m.userData.outline = true; data.panels[n] = m; g.add(m); }
	data.panes = {};
	for (const [n, q] of Object.entries(spec.glass)) { const m = new THREE.Mesh(pane(q), M.glass); m.receiveShadow = true; data.panes[n] = m; g.add(m); }
	data.bumpers = new Map();
	for (const [side, n, at] of spec.bumpers) { const m = make(n, { soft: false, move: at }); m.position.set(...at); m.userData.home = m.position.clone(); g.add(m); data.bumpers.set(side, m); }
	dentable(g);
	const riding = new THREE.Mesh(riders(spec.crew, crew), riderM); riding.castShadow = riding.receiveShadow = true; g.add(riding); aboard(riding, kind === 'patrol' ? ['merrow', 'koski'] : ['silas', 'vern', 'rafe', 'perry']);
	// Front doors, and the little windows behind them for the two in the back
	const doors = spec.doors.map(([n, at, half]) => {
		const h = new THREE.Group(); h.position.set(...at); h.userData.home = h.position.clone(); h.userData.half = half; h.add(make(n, { soft: false, move: at })); g.add(h); return h;
	});
	if (kind === 'patrol') {
		for (const [i, s] of [[0, 1], [1, -1]]) { const d = decal('POLICE', .84, .2, '#15171d'); d.position.set(s * .035, .02, -.55); d.rotation.y = s * Math.PI / 2; doors[i].add(d); }
		const top = decal(number || '84', .8, .5, '#15171d'); top.rotation.set(-Math.PI / 2, 0, Math.PI); top.position.set(0, 1.445, -.56); data.panels.roof.add(top);
	}
	data.wheels = wheels;
	rig(g, riding, coat, M.chrome, wheels, doors.slice(0, crew.length));   // a door for everybody aboard. Any more just stay shut
	return g;
}

// The real people, sat where the simple ones would be. They sway from the waist, on the graphics card
const sat = {};
function aboard(mesh, names) {
	if (!names.every((n) => MADE[n])) return;
	const { place } = mesh.geometry.userData; mesh.userData.people = []; mesh.material = new THREE.MeshBasicMaterial({ visible: false }); mesh.castShadow = false;
	names.slice(0, place.length).forEach((n, i) => {
		const legs = [[1.42, .12, .75], [1.42, .12, .75]], geo = sat[n + i] ??= seated(n, { lean: -.10, legs, arms: i ? [[.55, .06, .85, .35], [.55, .06, .85, .35]] : [[.92, .02, .42, .10], [.92, .02, .42, .10]] }), M = MADE[n].mat;
		const sway = { value: new THREE.Vector3() }, m = new THREE.MeshStandardMaterial({ map: M.map, normalMap: M.normalMap, roughnessMap: M.roughnessMap, roughness: 1 });
		m.onBeforeCompile = (h) => { h.uniforms.uSway = sway; h.vertexShader = 'uniform vec3 uSway;\n' + h.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed+=uSway*smoothstep(-.57,-.12,position.y)*${i ? '1.' : '(1.-smoothstep(.2,.48,position.z))'};`); };
		m.customProgramCacheKey = () => 'aboard' + (i ? 1 : 0);
		const who = new THREE.Mesh(geo, m); who.position.set(place[i][0], place[i][1] - .015, place[i][2]); who.castShadow = who.receiveShadow = true; who.userData.sway = sway; mesh.add(who); mesh.userData.people.push(who);
	});
}

// ---- Everybody else on the road. The model is painted red; whatever's red takes the colour that car was given
function traffic(mesh, from, kind) {
	const m = new THREE.MeshPhysicalMaterial({ map: from.map, normalMap: from.normalMap, roughnessMap: from.roughnessMap, metalnessMap: from.metalnessMap, metalness: 1, roughness: .92, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.25, side: THREE.DoubleSide });
	m.normalScale.set(.7, .7); const box = { sedan: [.42, .60, .92, .84, 2.2, -2.3], wagon: [.42, .60, .92, .86, 2.2, -2.35], coupe: [.24, .69, .84, .845, 2.1, -2.2] }[kind].map((x) => x.toFixed(3));
	m.onBeforeCompile = (h) => {
		Object.assign(h.uniforms, { uNight: weather.uNight, uWet: weather.uWet });
		h.vertexShader = 'varying vec3 vO;varying float vId,vOn;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vId=0.;vOn=0.;\n#ifdef USE_INSTANCING\nvId=fract(dentA.y);vOn=step(1.,dentA.y);\n#endif');
		h.fragmentShader = `varying vec3 vO;varying float vId,vOn;uniform float uNight,uWet;float paint_,lamp_;
			float ph(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y);}\n` + h.fragmentShader
			.replace('#include <map_fragment>', `#include <map_fragment>
				{vec2 p=vec2(abs(vO.x),vO.y),q=step(vec2(${box[0]},${box[1]}),p)*step(p,vec2(${box[2]},${box[3]}));lamp_=q.x*q.y;}
				${kind === 'wagon' ? `if(vO.z<0.)lamp_*=step(.66,abs(vO.x));` : ''}paint_=smoothstep(.12,.30,diffuseColor.r-max(diffuseColor.g,diffuseColor.b))*(1.-lamp_*step(vO.z,${box[5]}));
				float tone=diffuseColor.r*1.25;`)
			.replace('#include <color_fragment>', `
				#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)
				diffuseColor.rgb=mix(diffuseColor.rgb,vColor*tone,paint_);
				#endif
				float dirt=smoothstep(.75,.25,vO.y+pn(vO.zx*3.+vId*40.)*.35)*(.25+.5*vId);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.08,.065),dirt*.7);paint_*=1.-dirt;`)
			.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,min(roughnessFactor,.42),paint_)*(1.-.25*uWet);')
			.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
				{float lum=dot(diffuseColor.rgb,vec3(.33));totalEmissiveRadiance+=vec3(1.,.9,.7)*lamp_*step(${box[4]},vO.z)*smoothstep(.15,.4,lum)*uNight*2.2*vOn+vec3(1.,.03,.015)*lamp_*step(vO.z,${box[5]})*smoothstep(.02,.14,diffuseColor.r-diffuseColor.b)*(.08+uNight*1.4*vOn);}`)
			.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=paint_;');
	};
	m.customProgramCacheKey = () => 'traffic' + kind; canDent(m);
	return { geometry: mesh.geometry, material: m };
}
