// Shop signs as things somebody built: letters you could get your fingers behind, glass tube, lit boxes and painted boards
// with lamps over them. All made-up businesses.
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { shared } from '../materials.js';
import OUTLINES from './lettering.js';

const FONTS = Object.fromEntries(Object.entries(OUTLINES).map(([k, d]) => [k, new Font(d)]));
// [name, small print, how it's made, font, panel, letters, trim]
//   letters: standing off the wall on a rail. box: lit from inside. board: painted, with lamps. neon: tube on a dark panel
const LIST = [
	['Sal’s Pizza', 'BY THE SLICE', 'board', 'lobster', '#8c1f18', '#f6e6c0', '#e8b44a'], ['NOODLES', 'OPEN LATE', 'box', 'bungee', '#f3e6c4', '#c02218', '#c02218'],
	['ARCADE', '', 'neon', 'monoton', '#14121f', '#38d4ff', '#ff3f9c'], ['HOTEL', 'ROOMS BY THE WEEK', 'neon', 'limelight', '#1d1012', '#ff4a30', '#ffb04a'],
	['Diner', '', 'neon', 'yellowtail', '#0f2423', '#ff4f92', '#46e0d0'], ['PAWN', 'WE BUY GOLD', 'box', 'slab', '#f0b91c', '#17130c', '#c3261c'],
	['Koval Hardware', 'KEYS CUT', 'board', 'bevan', '#1f4a38', '#f2e7c8', '#d9a63a'], ['DONUTS', '', 'letters', 'bungee', '#ffffff', '#ff6fa4', '#7a2340'],
	['Taqueria', 'EL FARO', 'letters', 'lobster', '#ffffff', '#ffb326', '#9c2a1c'], ['RECORDS', '', 'letters', 'anton', '#ffffff', '#ff4a2c', '#2a1512'],
	['Harbour Savings', 'EST. 1922', 'board', 'limelight', '#22252b', '#d8b76a', '#d8b76a'], ['LAUNDROMAT', 'WASH  DRY  FOLD', 'box', 'anton', '#e9f4f6', '#1a5fa8', '#1a5fa8'],
	['LIQUOR', '', 'neon', 'bungee', '#17120d', '#ffab22', '#ff4630'], ['Tyres & Exhausts', 'WHILE YOU WAIT', 'board', 'oswald', '#e0a51c', '#1a1712', '#1a1712'],
	['Barber', 'WALK IN', 'board', 'lobster', '#efe6d2', '#a82820', '#244a7a'], ['GROCERY', 'COLD BEER  MILK  LOTTO', 'box', 'slab', '#1f7a4a', '#fff4d6', '#fff4d6'],
];
export const KINDS = LIST.length;
// What each sign throws on the ground in front of it
export const signGlow = (k) => { const [, , made, , panel, letters] = LIST[k % LIST.length], c = new THREE.Color(made === 'board' ? '#ffb45e' : made === 'box' ? panel : letters); return made === 'box' ? c.lerp(new THREE.Color('#ffd9a8'), .35) : c; };

const DAY = { paint: 0, face: .10, tube: .75, panel: .05, bulb: .1, line: .6, lamplit: 0 }, NIGHT = { paint: 0, face: 1.5, tube: 3.9, panel: .95, bulb: 3, line: 2.1, lamplit: .62 };

// Collects bits of sign into one shape with its colours and what glows baked in
class Bits {
	constructor() { this.p = []; this.n = []; this.c = []; this.g = []; }
	// front: leave off the back, which faces a wall
	add(geo, color, lit = 'paint', side = null, sideLit = 'paint', front = false) {
		const q = geo.index ? geo.toNonIndexed() : geo, P = q.attributes.position, N = q.attributes.normal, a = new THREE.Color(color), b = new THREE.Color(side ?? color);
		const sides = geo.groups.filter((g) => g.materialIndex === 1), edge = (i) => sides.some((g) => i >= g.start && i < g.start + g.count);
		for (let i = 0; i < P.count; i++) { if (front && N.getZ(i) < -.9) continue; const e = side !== null && edge(i), c = e ? b : a, l = e ? sideLit : lit; this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(c.r, c.g, c.b); this.g.push(DAY[l], NIGHT[l], l === 'tube' || l === 'line' ? 1 : 0); }
		return this;
	}
	box(x, y, z, w, h, d, color, lit) { return this.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color, lit); }
	// A glass tube bent round a path
	tube(points, r, color, lit = 'tube', closed = true, sides = 5) {
		const pos = [], nor = [], n = points.length, ring = [];
		for (let i = 0; i < n; i++) {
			const a = points[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], t = b.clone().sub(a).normalize(), up = Math.abs(t.z) > .8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1), u = new THREE.Vector3().crossVectors(t, up).normalize(), v = new THREE.Vector3().crossVectors(t, u);
			ring.push(Array.from({ length: sides }, (_, k) => { const q = k / sides * Math.PI * 2, d = u.clone().multiplyScalar(Math.cos(q)).addScaledVector(v, Math.sin(q)); return [points[i].clone().addScaledVector(d, r), d]; }));
		}
		for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < sides; k++) { const A = ring[i], B = ring[(i + 1) % n], m = (k + 1) % sides; for (const [q, d] of [A[k], B[m], B[k], A[k], A[m], B[m]]) { pos.push(q.x, q.y, q.z); nor.push(d.x, d.y, d.z); } }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return this.add(g, color, lit);
	}
	done() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['lit', this.g, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; }
}

const plate = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y); return s; };
// The old shopfront shape, with a raised middle
const crest = (w, h, up) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x, -y).lineTo(x, -y).lineTo(x, y - up).lineTo(x * .62, y - up).quadraticCurveTo(x * .55, y, x * .38, y).lineTo(-x * .38, y).quadraticCurveTo(-x * .55, y, -x * .62, y - up).lineTo(-x, y - up).lineTo(-x, -y); return s; };
const slab = (shape, z, d, seg = 4) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: seg }).translate(0, 0, z);
const ringOf = (shape, z, seg = 4) => shape.getPoints(seg).slice(0, -1).map((p) => new THREE.Vector3(p.x, p.y, z));

// A letter's outlines sorted by what's inside what, however many lines deep: inside one is a hole, inside two is solid again
const inside = (p, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if (a.y > p.y !== b.y > p.y && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
function outline(F, ch) {
	const paths = F.generateShapes(ch, 1).flatMap((s) => [s, ...s.holes]).map((q) => q.getPoints(2)).filter((q) => q.length > 2), deep = paths.map((q) => paths.filter((o) => o !== q && inside(q[0], o)).length);
	return paths.flatMap((q, i) => { if (deep[i] % 2) return []; const s = new THREE.Shape(q); s.holes = paths.filter((o, j) => deep[j] === deep[i] + 1 && inside(o[0], q)).map((o) => new THREE.Path(o)); return [s]; });
}
// Letters laid out to fill a space w by h, centred on x, y
function letters(text, font, w, h, x = 0, y = 0, gap = 0) {
	const raw = [], F = FONTS[font], K = F.data.resolution; let at = 0;
	for (const ch of text) { for (const s of outline(F, ch)) raw.push([s, at]); at += F.data.glyphs[ch].ha / K + gap; }
	const box = new THREE.Box2(), P = ([s, a]) => s.getPoints(3).forEach((p) => box.expandByPoint(new THREE.Vector2(p.x + a, p.y))); raw.forEach(P);
	const size = box.getSize(new THREE.Vector2()), k = Math.min(w / size.x, h / size.y), c = box.getCenter(new THREE.Vector2());
	const move = (p, a) => new THREE.Vector2((p.x + a - c.x) * k + x, (p.y - c.y) * k + y);
	const shapes = raw.map(([s, a]) => { const q = new THREE.Shape(s.getPoints(3).map((p) => move(p, a))); q.holes = s.holes.map((o) => new THREE.Path(o.getPoints(3).map((p) => move(p, a)))); return q; });
	return Object.assign(shapes, { w: size.x * k, h: size.y * k });
}
const raise = (b, shapes, z, d, face, side, lit, sideLit) => { for (const s of shapes) { if (d < .03 && side !== null && d !== .025) b.add(new THREE.ShapeGeometry(s, 1).translate(0, 0, z + d), face, lit); else b.add(slab(s, z, d, 1), face, lit, side, sideLit, true); } };
// Tube following the edge of every letter
const bend = (b, shapes, z, r, color) => { for (const s of shapes) for (const path of [s, ...s.holes]) { const q = path.getPoints(1).map((p) => new THREE.Vector3(p.x, p.y, z)).filter((p, i, a) => p.distanceTo(a[(i + 1) % a.length]) > .004); if (q.length > 2) b.tube(q, r, color, 'tube', true, 3); } };
const tone = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

// Everything's drawn four metres wide and one high, and scaled to the shop
function make([name, small, made, font, panel, ink, trim]) {
	const b = new Bits(), W = 4, H = 1;
	if (made === 'letters') {
		const L = letters(name, font, 3.9, small ? .84 : 1.02, 0, small ? .13 : 0, .03);
		for (const y of [.18, -.16]) b.box(0, y + (small ? .1 : 0), -.10, L.w * .97, .055, .05, '#4a4a4c');
		for (const s of [-1, 1]) b.box(s * L.w * .36, .1, -.19, .05, .46, .14, '#3a3a3c');
		raise(b, L, -.05, .17, ink, trim, 'face'); raise(b, L, -.075, .025, trim, trim);
		if (small) raise(b, letters(small, 'oswald', 1.6, .19, 0, -.44, .1), -.06, .07, '#fff1d0', trim, 'face');
	} else if (made === 'box') {
		b.add(slab(plate(W, H, .13), -.26, .33), '#c9ccce', 'paint', '#8f9497'); b.add(slab(plate(W - .1, H - .1, .09), .05, .03), panel, 'panel', '#70757a');
		const L = letters(name, font, W - .55, small ? .50 : .66, 0, small ? .12 : 0, .02); raise(b, L, .08, .018, ink, tone(ink, .6));
		if (small) { b.box(0, -.325, .083, W - .1, .22, .012, trim, 'paint'); const pale = new THREE.Color(trim).getHSL({}).l > .5; raise(b, letters(small, 'oswald', W - .9, .125, 0, -.325, .12), .088, .012, pale ? tone(panel, .8) : '#fff6e0', trim); }
		for (const x of [-W / 2 + .5, W / 2 - .5]) b.box(x, 0, -.3, .09, H * .8, .1, '#55595c');
	} else if (made === 'board') {
		const old = font === 'limelight' || font === 'bevan', shape = (k) => old ? crest(W - k, H + .12 - k, .15) : plate(W - k, H - k, .05);
		b.add(slab(shape(0), -.12, .12), tone(trim, .85), 'paint', tone(trim, .5)); b.add(slab(shape(.11), 0, .012), panel, 'lamplit', tone(panel, .5));
		b.tube(ringOf(shape(.05), .01), .028, trim, 'paint'); b.tube(ringOf(shape(.24), .014), .008, trim, 'paint', true, 3);
		const L = letters(name, font, W - .62, small ? .50 : .62, 0, small ? .115 : 0, .012); raise(b, L, .012, .055, ink, tone(ink, .45), 'lamplit');
		if (small) { const S = letters(small, 'oswald', W - 1.5, .115, 0, -.30, .14); raise(b, S, .012, .015, trim === panel ? ink : trim, tone(trim, .5), 'lamplit'); for (const s of [-1, 1]) b.box(s * (S.w / 2 + .32), -.30, .015, .36, .016, .012, trim); }
		// Lamps on bent arms, so it can be read at night
		for (const x of [-1.25, 0, 1.25]) {
			const top = H / 2 + (old ? x ? -.03 : .06 : 0), arm = Array.from({ length: 7 }, (_, i) => { const a = i / 6 * Math.PI * .86; return new THREE.Vector3(x, top + .05 + Math.sin(a) * .2, -.08 + (1 - Math.cos(a)) * .23); });
			b.tube(arm, .016, '#22262a', 'paint', false); const e = arm[6]; b.add(new THREE.CylinderGeometry(.035, .115, .11, 10, 1).rotateX(.5).translate(x, e.y - .045, e.z + .01), '#22332e'); b.add(new THREE.SphereGeometry(.05, 8, 5).translate(x, e.y - .1, e.z - .015), '#ffd79a', 'bulb');
		}
	} else {
		b.add(slab(plate(W, H, .2), -.16, .16), panel, 'paint', '#2b2b30');
		const line = font === 'monoton', L = letters(name, font, W - .75, small ? .50 : .66, 0, small ? .11 : 0, line ? .02 : .07);
		// Painted underneath so you can read it with the power off, with the glass standing in front
		if (line) raise(b, L, .05, .035, ink, tone(ink, .6), 'line', 'line'); else { raise(b, L, 0, .03, tone(ink, .30), tone(ink, .18)); bend(b, L, .075, .021, ink); }
		b.tube(ringOf(plate(W - .16, H - .16, .15), .05), .021, trim); if (!small) b.tube(ringOf(plate(W - .30, H - .30, .1), .05), .012, trim);
		if (small) raise(b, letters(small, 'oswald', W - 1.3, .115, 0, -.27, .13), .01, .025, trim, tone(trim, .4), 'face');
		for (const x of [-1.5, 1.5]) b.box(x, .0, -.2, .1, .7, .1, '#26262a');
	}
	return b.done();
}

// The tall ones that stand out from a wall, read from either side
function tall(word, ink) {
	const b = new Bits(), n = word.length, H = n * .76 + .4, trim = ink === '#ff4f9a' ? '#4fd6ff' : '#ff4f9a', skin = '#1c1a2a';
	b.add(slab(plate(.96, H, .2), -.1, .2), skin, 'paint', '#5b5d68');
	for (const s of [-1, 1]) {
		const one = new Bits(); one.tube(ringOf(plate(.84, H - .12, .16), .125), .02, trim);
		[...word].forEach((ch, i) => { const L = letters(ch, 'bungee', .56, .56, 0, H / 2 - .2 - .76 * (i + .5)); raise(one, L, .1, .05, ink, tone(ink, .3), 'face'); bend(one, L, .155, .014, '#fff2e4'); });
		const q = one.done(), P = q.attributes.position.array, N = q.attributes.normal.array;
		for (let i = 0; i < P.length; i += 3) { P[i] *= s; P[i + 2] *= s; N[i] *= s; N[i + 2] *= s; }
		for (const [to, from] of [['p', P], ['n', N], ['c', q.attributes.color.array], ['g', q.attributes.lit.array]]) for (const v of from) b[to].push(v);
	}
	for (const y of [H * .3, -H * .3]) b.box(-.6, y, 0, .3, .07, .07, '#3b3d44');
	return [b.done(), H];
}

// The big ones over the places you rob, built in metres. parts: [word, font, width, height, x, colour, sides, how: face | tube | solid (stands dark against a lit panel), slant]
export function headline(parts, { board = null } = {}) {
	const b = new Bits();
	if (board) { const [w, h, panel, trim] = board; b.add(slab(plate(w, h, .12), -.10, .12), panel, 'paint', '#3a3a40'); b.tube(ringOf(plate(w - .14, h - .14, .08), .05), .028, trim); }
	for (const [word, font, w, h, x, ink, side, how = 'face', slant = 0] of parts) {
		const L = word === '★' ? [new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + Math.PI / 2, r = (i % 2 ? .42 : 1) * h / 2; return new THREE.Vector2(x + Math.cos(a) * r, Math.sin(a) * r); }))] : letters(word, font, w, h, x, 0, .035);
		if (slant) for (const s of L) for (const q of [s, ...s.holes]) for (const c of q.curves) for (const p of [c.v1, c.v2]) if (p && !p.bent) { p.x += p.y * slant; p.bent = true; }
		if (how === 'tube') { raise(b, L, .02, .05, tone(ink, .32), side); bend(b, L, .11, .026, ink); } else { raise(b, L, .02, .16, ink, side, how === 'solid' ? 'lamplit' : 'face'); raise(b, L, .015, .02, side, side); }
	}
	const mesh = new THREE.Mesh(b.done(), material()); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}

// One paint job for the lot: each corner of each letter carries its own colour and how much it glows by day and by night
let only;
function material() {
	if (only) return only;
	const m = only = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: .0 });
	m.onBeforeCompile = (h) => {
		h.uniforms.uNight = shared.uNight; h.uniforms.uTime = shared.uTime;
		h.vertexShader = 'attribute vec3 lit;varying float vGlow,vTube;varying vec3 vAt;uniform float uNight,uTime;\n' + h.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
			float id=float(gl_InstanceID);vAt=position+id*3.7;vTube=lit.z;vGlow=mix(lit.x,lit.y,uNight);
			// The odd one is on its way out
			vGlow*=1.-.8*lit.z*step(.72,fract(id*.37+.1))*step(.6,fract(sin(floor(uTime*9.)*12.9+id)*437.5))*uNight;`);
		h.fragmentShader = 'varying float vGlow,vTube;varying vec3 vAt;float sg(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sg(i),sg(i+vec2(1,0)),f.x),mix(sg(i+vec2(0,1)),sg(i+vec2(1,1)),f.x),f.y);}\n' + h.fragmentShader
			.replace('#include <color_fragment>', `#include <color_fragment>
				// Sun, rain and nobody washing it
				float streak=sn(vec2(vAt.x*9.,vAt.y*.9))*.6+sn(vec2(vAt.x*23.,vAt.y*2.))*.4,patchy=sn(vAt.xy*2.3);
				diffuseColor.rgb*=mix(1.,.80+.26*patchy-.24*smoothstep(.55,.85,streak),1.-vTube);`)
			.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mix(vColor.rgb,vec3(1.),vTube*.16)*vGlow;');
	};
	m.customProgramCacheKey = () => 'builtsign';
	return m;
}
// list: [{ pos, yaw, w, h, pick }]. blades: [{ pos, yaw, word, ink, h }]
export function buildSigns(scene, list, cutaway, blades = []) {
	const m = material(); cutaway(m);
	const o = new THREE.Object3D(), put = (geo, all, set) => { if (!all.length) return; const k = new THREE.InstancedMesh(geo, m, all.length); all.forEach((s, i) => { o.position.copy(s.pos); o.rotation.y = s.yaw; set(s); o.updateMatrix(); k.setMatrixAt(i, o.matrix); }); k.frustumCulled = false; k.castShadow = k.receiveShadow = true; scene.add(k); };
	LIST.forEach((kind, i) => put(make(kind), list.filter((s) => s.pick % KINDS === i), (s) => o.scale.setScalar(s.w / 4)));
	for (const key of new Set(blades.map((s) => s.word + s.ink))) { const all = blades.filter((s) => s.word + s.ink === key), [geo, H] = tall(all[0].word, all[0].ink); put(geo, all, (s) => o.scale.set(1, s.h / H, 1)); }
}
