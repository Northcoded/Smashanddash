// What's inside the four shops. Nothing here decides where anyone can walk or what breaks: layout.js, store.js and premises.js still do that.
// Each room carries its own lights in the shader, so it looks like a lit room with the roof lifted off, and costs no real lights.
import * as THREE from 'three';
import { phone } from './phone.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LAMPS = 6, C = new THREE.Color();
export const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function picture(w, h, draw, repeat) {
	const k = phone ? .5 : 1, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w * k; c.height = h * k; g.scale(k, k); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
}

// ---- A room's light. lamps: [x, y, z, power, colour] in the world. box: the walls, for the dark that gathers along them
export class Room {
	constructor(box, lamps, ambient, amount = .22) {
		const pad = [...lamps]; while (pad.length < LAMPS) pad.push([0, 9, 0, 0, 0]);
		this.u = { uLamp: { value: pad.map((l) => new THREE.Vector4(l[0], l[1], l[2], l[3])) }, uTint: { value: pad.map((l) => new THREE.Color(l[4])) }, uAmb: { value: new THREE.Color(ambient).multiplyScalar(amount) }, uWalls: { value: new THREE.Vector4(...box) }, uOn: { value: 1 }, uOut: { value: .4 } };
		this.kept = {};
	}
	night(n) { this.u.uOn.value = .62 + .38 * n; this.u.uOut.value = .85 - .50 * n; }
	material(opts = {}, gloss = .12) {
		const m = new THREE.MeshStandardMaterial({ roughness: .7, ...opts }), u = this.u;
		m.onBeforeCompile = (h) => {
			Object.assign(h.uniforms, u, { uGloss: { value: gloss } });
			h.vertexShader = 'varying vec3 vAt;\n' + h.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz;');
			h.fragmentShader = `varying vec3 vAt;uniform vec4 uLamp[${LAMPS}];uniform vec3 uTint[${LAMPS}],uAmb;uniform vec4 uWalls;uniform float uOn,uOut,uGloss;\n` + h.fragmentShader.replace('#include <opaque_fragment>', `
				{ vec3 N=inverseTransformDirection(normal,viewMatrix),V=normalize(cameraPosition-vAt),R=reflect(-V,N),sum=uAmb*(.75+.25*N.y),shine=vec3(0.);
				for(int i=0;i<${LAMPS};i++){vec3 L=uLamp[i].xyz-vAt;float d2=dot(L,L);L*=inversesqrt(d2);float f=uLamp[i].w/(1.+d2*.16);sum+=uTint[i]*f*(max(dot(N,L),0.)*.85+.15);
					// Tubes, so the glint stretches one way
					vec3 q=R-L;shine+=uTint[i]*uLamp[i].w*exp(-dot(q,q)*46.);}
				float edge=min(min(vAt.x-uWalls.x,uWalls.y-vAt.x),min(vAt.z-uWalls.z,uWalls.w-vAt.z)),up=smoothstep(.6,.9,N.y);
				float shade=mix(mix(.62,1.,smoothstep(.1,1.1,vAt.y)),mix(.55,1.,smoothstep(0.,1.5,edge)),up*step(vAt.y,.4));
				outgoingLight=outgoingLight*uOut+(diffuseColor.rgb*sum*shade+shine*uGloss)*uOn; }
				#include <opaque_fragment>`);
		};
		m.customProgramCacheKey = () => 'room'; return m;
	}
	// One of each, shared by everything in the room
	get(kind) {
		return this.kept[kind] ??= kind === 'plain' ? this.material({ vertexColors: true }) : kind === 'shiny' ? this.material({ vertexColors: true, roughness: .25, metalness: .35 }, .55) : kind === 'goods' ? this.material({ vertexColors: true, map: goods() }, .18)
			: kind === 'bottle' ? this.material({ vertexColors: true, map: goods(), roughness: .12, metalness: .1 }, .8) : kind === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ color: 0x9fd2dc, metalness: .3, roughness: .06, transparent: true, opacity: .17, depthWrite: false, envMapIntensity: 1.5 });
	}
}

// ---- Things you can buy. Everything's made up
const BRANDS = [['ZAP', 'COLA', '#d8202c', '#fff'], ['MOON', 'PUFFS', '#2b3f9e', '#ffe27a'], ['DAD\'S', 'BEANS', '#2f8f83', '#fff3c9'], ['CHEEZ', 'DUST', '#ff9a1f', '#7a1200'], ['LEMON', 'YELL', '#ffe03a', '#17602c'], ['GRAVY', 'BOY', '#6d3a1f', '#ffd9a0'], ['MR.', 'TUNA', '#2a9ad0', '#ffffff'], ['SUDZ', '', '#ffffff', '#1c62c4'],
	['HOT', 'NUTS', '#b3141b', '#ffd23c'], ['KIBBLE', 'KING', '#8a2fa8', '#ffe36a'], ['HAM', 'IN A CAN', '#f59ab1', '#7a1a35'], ['CORN', 'AGAIN', '#ffd447', '#a33b00'], ['FIZZ', 'LITE', '#dfe7ee', '#c2203a'], ['SAD', 'SOUP', '#c8282b', '#ffffff'], ['BIG', 'CRISP', '#2aa84f', '#fff36b'], ['PRETEND', 'BUTTER', '#fff0a8', '#2c56a5'],
	['WAKE', 'UP!', '#3a1d12', '#ff8a3a'], ['DUDE', 'WIPES', '#26c1b7', '#ffffff'], ['RAMEN', 'X3', '#ff5a2a', '#fff6d6'], ['TOOTH', 'STUFF', '#e8f7ff', '#1788c9'], ['PICKLE', 'PETE', '#3d7a24', '#eaff9c'], ['CHOC', 'BLOCK', '#5b2416', '#ffcf8a'], ['ICE', 'POPS', '#57c8ff', '#ffffff'], ['PARTY', 'MIX', '#ff3f8e', '#fff27a'],
	['OLD', 'GOAT', '#e9d9b0', '#4a1c10'], ['CHATEAU', 'OH NO', '#f3ead2', '#5c1430'], ['GIN', 'AND BEAR IT', '#dfeef0', '#125a57'], ['UNCLE', 'REGRET', '#d9a441', '#2a1408'], ['RUM', 'RUNNER', '#1c1c22', '#ffcc4d'], ['VODKA', 'PROBABLY', '#eef4fb', '#b01f2d'], ['TEQUILA', 'MOCKING', '#f2c230', '#0d4a3c'], ['BUBBLES', '1987', '#151d18', '#e9cf7f']];
let sheet; const COLS = 8, ROWS = 4;
function goods() {
	return sheet ??= picture(1024, 512, (g) => BRANDS.forEach(([a, b, back, ink], i) => {
		const x = i % COLS * 128, y = (i / COLS | 0) * 128; g.save(); g.beginPath(); g.rect(x, y, 128, 128); g.clip(); g.translate(x, y); g.fillStyle = back; g.fillRect(0, 0, 128, 128);
		g.globalAlpha = .28; g.fillStyle = ink; if (i % 4 === 0) { g.beginPath(); g.arc(64, 62, 48, 0, 7); g.fill(); } else if (i % 4 === 1) for (let k = -3; k < 6; k++) { g.beginPath(); g.moveTo(k * 32, 128); g.lineTo(k * 32 + 14, 128); g.lineTo(k * 32 + 74, 0); g.lineTo(k * 32 + 60, 0); g.fill(); } else if (i % 4 === 2) { g.fillRect(12, 0, 116, 26); g.fillRect(12, 102, 116, 26); } else for (let k = 0; k < 12; k++) { g.save(); g.translate(64, 64); g.rotate(k * Math.PI / 6); g.fillRect(-5, 20, 10, 60); g.restore(); }
		g.globalAlpha = 1; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 900 38px "Arial Black",Arial'; g.fillText(a, 68, b ? 46 : 64, 106); g.font = `900 ${b.length > 6 ? 22 : 32}px "Arial Black",Arial`; g.fillText(b, 68, 84, 106);
		g.fillStyle = back; g.fillRect(0, 0, 9, 128); g.restore();
	}));
}
const tone = BRANDS.map((b) => C.set(b[2]).getHex()), cellAt = (i, u, v) => [(i % COLS + u) / COLS, 1 - ((i / COLS | 0) + 1 - v) / ROWS];
function relabel(g, i, turns, side) { const a = g.attributes.uv; for (let k = 0; k < a.count; k++) { const s = side && !side(k), u = s ? .03 : (a.getX(k) * turns % 1.0001) * .92 + .075; a.setXY(k, ...cellAt(i, u, s ? .5 : a.getY(k) * .98 + .01)); } return g; }
export const carton = (w, h, d, i) => relabel(new THREE.BoxGeometry(w, h, d), i, 1, (k) => k >= 16);
export const tin = (r, h, i) => { const g = new THREE.CylinderGeometry(r, r, h, 10, 1); return relabel(g, i, 1, (k) => k < 22); };
const SHAPES = [[[0, 0], [.047, 0], [.05, .02], [.05, .20], [.036, .24], [.017, .27], [.017, .345], [.021, .35], [.021, .37], [0, .37]], [[0, 0], [.055, 0], [.058, .015], [.058, .16], [.05, .185], [.02, .205], [.019, .27], [.026, .275], [.026, .31], [0, .31]], [[0, 0], [.041, 0], [.044, .02], [.044, .22], [.03, .29], [.015, .33], [.015, .40], [.02, .40], [.018, .43], [0, .43]]].map((l) => l.map((p) => new THREE.Vector2(...p)));

// ---- Collects pieces by material and turns each lot into one mesh. boxes is the rougher version the smashing code breaks up
export class Bench {
	constructor(parent, room) { this.parent = parent; this.room = room; this.lots = {}; this.boxes = []; this.m = new THREE.Matrix4(); this.turn = 0; }
	at(x, y, z, ry = 0) { this.m.makeRotationY(ry).setPosition(x, y, z); this.turn = ry; this.off = [x, y, z]; return this; }
	add(kind, g, hex = 0xffffff) {
		g = (g.index ? g.toNonIndexed() : g).applyMatrix4(this.m); C.set(hex); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); (this.lots[kind] ??= []).push(g); return g;
	}
	box(x, y, z, w, h, d, hex, kind = 'plain', rx = 0, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); this.add(kind, g.translate(x, y, z), hex); return this; }
	drum(x, y, z, r, h, hex, kind = 'plain', r2 = r, n = 16) { this.add(kind, new THREE.CylinderGeometry(r2, r, h, n).translate(x, y, z), hex); return this; }
	bright(x, y, z, w, h, d, hex, gain = 1.6) { const g = this.add('glow', new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex); const a = g.attributes.color.array; for (let i = 0; i < a.length; i++) a[i] *= gain; return this; }
	// The same place, for the debris
	chunk(x, y, z, w, h, d, hex, glass) { const c = Math.round(Math.cos(this.turn)), s = Math.round(Math.sin(this.turn)), [a, b, e] = this.off; this.boxes.push([a + x * c + z * s, b + y, e - x * s + z * c, s ? d : w, h, s ? w : d, hex, ...(glass ? [true] : [])]); return this; }
	both(x, y, z, w, h, d, hex, kind) { return this.box(x, y, z, w, h, d, hex, kind).chunk(x, y, z, w, h, d, hex); }
	pane(x, y, z, w, h, d) { this.add('glass', new THREE.BoxGeometry(w, h, d).translate(x, y, z)); return this.chunk(x, y, z, w, h, d, 0x9adce6, true); }
	bottle(x, y, z, shape, hex, label) { this.add('bottle', relabel(new THREE.LatheGeometry(SHAPES[shape], 9), 7, 1, () => false).translate(x, y, z), hex); const [r, h, b] = [[.052, .11, .11], [.060, .09, .09], [.046, .09, .12]][shape]; this.add('goods', relabel(new THREE.CylinderGeometry(r, r, h, 9, 1, true), label, 1).rotateY(Math.PI * .5).translate(x, y + b, z)); return this; }
	print(w, h, map, x, y, z, { rx = 0, ry = 0, glow = 0, gloss = .1 } = {}) {
		const m = glow ? new THREE.MeshBasicMaterial({ map, transparent: true, color: new THREE.Color(glow, glow, glow) }) : this.room.material({ map, transparent: false }, gloss), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
		mesh.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z)); mesh.applyMatrix4(this.m); mesh.receiveShadow = !glow; this.parent.add(mesh); return mesh;
	}
	finish() { for (const [k, l] of Object.entries(this.lots)) { const m = new THREE.Mesh(mergeGeometries(l), this.room.get(k)); m.castShadow = k !== 'glass' && k !== 'glow'; m.receiveShadow = k !== 'glow'; if (k === 'glass') m.renderOrder = 3; this.parent.add(m); } this.lots = {}; return this; }
}

// ---- Furniture. All of it is built facing +z with its middle on the floor, and put in place with bench.at()
// A run of shelving. what(i, row) picks the product
export function shelving(b, L, H, D, rows, { frame = 0xc9ced0, board = 0xe9e4d6, lip = 0xd23b2a, back = 0xcfc8b8, r, deep = 1, from = 0, count = 24, tins = .3 }) {
	b.both(0, H / 2, -D / 2 + .025, L, H, .05, back); for (const s of [-1, 1]) b.box(s * (L / 2 - .02), H / 2, 0, .04, H, D, frame, 'shiny');
	const gap = (H - .12) / rows;
	for (let i = 0; i < rows; i++) {
		const y = .10 + i * gap; b.both(0, y, 0, L - .05, .035, D, board); b.box(0, y, D / 2 + .008, L - .05, .07, .015, lip);
		for (let x = -L / 2 + .3; x < L / 2 - .2; x += .55) b.box(x, y, D / 2 + .02, .13, .05, .006, 0xfff6c8);
		let x = -L / 2 + .06, cell = from + (r() * count | 0), left = 0, tinned = false;
		while (x < L / 2 - .12) {
			if (left-- <= 0) { cell = from + (r() * count | 0); left = 3 + (r() * 5 | 0); tinned = r() < tins; b.chunk(Math.min(x + .5, L / 2 - .4), y + gap * .36, .03, .9, gap * .62, D * .6, tone[cell]); }
			const w = tinned ? .115 : .15 + (cell * 37 % 5) * .018, h = Math.min(gap - .09, tinned ? .15 : .19 + (cell * 53 % 6) * .028);
			if (x + w > L / 2 - .05) break;
			// Somebody's always just bought one
			if (r() > .05) for (let k = 0; k < deep; k++) { const z = D / 2 - .10 - k * .16 - r() * .02; if (tinned) { b.add('goods', tin(.05, h, cell).rotateY(Math.PI + r() * .5).translate(x + w / 2, y + .02 + h / 2, z)); if (gap > .42) b.add('goods', tin(.05, h, cell).rotateY(Math.PI + r() * .5).translate(x + w / 2, y + .025 + h * 1.5, z)); } else b.add('goods', carton(w - .012, h, .10, cell).rotateY((r() - .5) * .12).translate(x + w / 2, y + .02 + h / 2, z)); }
			x += w;
		}
	}
	return b;
}
// Glass-doored coolers with the light on
export function coolers(b, L, H, D, r) {
	const n = Math.round(L / 1.06), w = L / n; b.box(0, H / 2, -D / 2 + .04, L, H, .08, 0xb8c3c8).box(0, .11, 0, L, .22, D, 0x20262a).box(0, H - .17, 0, L, .34, D, 0x1d4b9a);
	for (let i = 0; i <= n; i++) b.box(-L / 2 + i * w, H / 2, 0, .06, H, D, 0xd6dde0, 'shiny');
	for (let i = 0; i < n; i++) {
		const x0 = -L / 2 + (i + .5) * w; b.bright(x0 - w / 2 + .06, H * .5 - .06, D / 2 - .10, .03, H - .62, .03, 0xd9f4ff, 1.9); b.box(x0, H * .5 - .06, -D / 2 + .09, w - .06, H - .56, .02, 0xe6f3f7);
		for (let k = 0; k < 5; k++) { const y = .26 + k * (H - .66) / 5; b.box(x0, y, -.02, w - .08, .02, D - .22, 0xaeb9be, 'shiny'); const cell = [0, 4, 12, 16, 22, 7][(i * 5 + k * 3 + (r() * 2 | 0)) % 6], pop = k % 2;
			for (let x = -w / 2 + .13; x < w / 2 - .08; x += .112) if (r() > .06) { if (pop) b.bottle(x0 + x, y + .01, D / 2 - .19, 1, [0x3a1408, 0x9fd8a8, 0xe88a2a, 0xc6e8f2][(i + k) % 4], cell); else { b.add('goods', tin(.046, .16, cell).rotateY(Math.PI + r()).translate(x0 + x, y + .09, D / 2 - .18)); b.add('goods', tin(.046, .16, cell).rotateY(Math.PI + r()).translate(x0 + x, y + .25, D / 2 - .18)); } } }
		b.add('glass', new THREE.BoxGeometry(w - .08, H - .58, .02).translate(x0, H * .5 - .06, D / 2 - .03)); b.box(x0 + w / 2 - .11, H * .48, D / 2 + .03, .03, .5, .04, 0xf0f4f6, 'shiny');
	}
	return b;
}
// Bottles on dark wood with a light along the top
export function cellar(b, L, H, D, rows, r, n = 0) {
	b.both(0, H / 2, -D / 2 + .04, L, H, .08, 0x3a2115); for (const s of [-1, 1]) b.both(s * (L / 2 - .035), H / 2, 0, .07, H, D, 0x52301c); b.both(0, H - .04, 0, L, .10, D + .06, 0x6b4128); b.both(0, .12, 0, L, .24, D, 0x442716);
	const gap = (H - .40) / rows; b.bright(0, H - .105, D / 2 - .06, L - .2, .03, .05, 0xffc27a, 2.2);
	for (let i = 0; i < rows; i++) { const y = .26 + i * gap; b.both(0, y, 0, L - .1, .04, D - .06, 0x6b4128); b.box(0, y + .005, D / 2 - .02, L - .1, .035, .02, 0xd9a441, 'shiny');
		for (let x = -L / 2 + .16, k = 0; x < L / 2 - .1; x += .148, k++) { const kind = ((k / 4 | 0) + i * 2 + n) % 8, shape = [0, 1, 2, 0, 1, 2, 0, 1][kind], hex = [0x2f6a2c, 0xb4641a, 0x1f4a24, 0x7a1626, 0xe0eef0, 0x15301c, 0xc98a2a, 0x3b1a0c][kind];
			for (const z of [D / 2 - .13, D / 2 - .30]) if (r() > .05) b.bottle(x + (r() - .5) * .02, y + .02, z, shape, hex, 24 + kind);
			if (k % 4 === 0) b.chunk(Math.min(x + .2, L / 2 - .3), y + .19, .05, .5, .34, D * .5, hex); } }
	return b;
}
// The till, and everything stopping you getting to it
export function checkout(b, L, r, { top = 0xe9e2cf, body = 0xc53925 } = {}) {
	b.both(0, .48, 0, L, .92, .62, body); b.box(0, .10, .02, L + .02, .16, .62, 0x20262a); b.both(0, .97, 0, L + .10, .06, .74, top, 'shiny'); for (const y of [.36, .62]) b.box(0, y, .318, L, .035, .012, 0xffd36a, 'shiny');
	till(b, -L * .22, 1.0, -.02); for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) b.add('goods', carton(.10, .12, .03, (i * 7 + k * 3) % 24).applyMatrix4(new THREE.Matrix4().makeRotationX(-.45)).translate(L * .14 + k * .115, 1.06 + i * .075, .22 - i * .13)); b.box(L * .14 + .23, 1.08, .10, .62, .16, .42, 0x8b8f92);
	b.drum(L / 2 - .12, 1.13, -.12, .075, .26, 0xd8eef2, 'shiny'); for (let i = 0; i < 9; i++) b.add('plain', new THREE.SphereGeometry(.026, 6, 5).translate(L / 2 - .12 + (r() - .5) * .08, 1.05 + r() * .14, -.05), [0xff4a6a, 0xffd23c, 0x4ad07a][i % 3]);
	return b;
}
export function till(b, x, y, z, k = 1) {
	b.box(x, y + .07 * k, z, .46 * k, .14 * k, .44 * k, 0x3a3f45).box(x, y + .075 * k, z + .225 * k, .40 * k, .08 * k, .02 * k, 0x8d959c, 'shiny').box(x, y + .21 * k, z - .02 * k, .42 * k, .10 * k, .34 * k, 0xd9d2c0, 'plain', .42); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.box(x - .13 * k + i * .085 * k, y + (.245 + (1 - j) * .038) * k, z + (.02 + (j - 1) * .085) * k, .055 * k, .03 * k, .055 * k, j === 2 && i === 3 ? 0x2aa84f : i === 3 ? 0xd23b2a : 0x2a2e33, 'plain', .42);
	b.box(x, y + .40 * k, z - .15 * k, .34 * k, .14 * k, .10 * k, 0x2a2e33); b.bright(x, y + .40 * k, z - .096 * k, .26 * k, .07 * k, .01, 0x39ff9a, 1.7); return b;
}
export function barrel(b, x, y, z, r = .34, h = .92, lying) {
	const p = [[0, 0], [r * .82, 0], [r * .95, h * .2], [r, h * .5], [r * .95, h * .8], [r * .82, h], [r * .76, h], [r * .76, h - .03], [0, h - .03]].map((q) => new THREE.Vector2(...q)), M = (g) => lying ? g.translate(0, -h / 2, 0).rotateX(Math.PI / 2).translate(x, y, z) : g.translate(x, y, z);
	b.add('plain', M(new THREE.LatheGeometry(p, 14)), 0x7a4a28); for (const [t, k] of [[.10, .90], [.30, .985], [.70, .985], [.90, .90]]) b.add('shiny', M(new THREE.CylinderGeometry(r * k + .008, r * k + .008, .045, 14, 1, true).translate(0, h * t, 0)), 0x5d6166); return b;
}
export function crate(b, x, y, z, { w = .74, h = .40, d = .52, bottles = 0, ry = 0, r } = {}) {
	const m = b.m.clone(); b.m.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
	b.box(0, .02, 0, w, .03, d, 0x6b4526); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { b.box(0, .07 + i * h / 3, s * d / 2, w, h / 3 - .035, .025, [0xa8743f, 0x98662f, 0xb07c48][i]); b.box(s * w / 2, .07 + i * h / 3, 0, .025, h / 3 - .035, d, [0x98662f, 0xa8743f, 0x8f5f2c][i]); } for (const t of [-1, 1]) b.box(s * (w / 2 - .02), h / 2, t * (d / 2 - .02), .05, h, .05, 0x7a4f26); }
	if (bottles) { b.box(0, h * .5, 0, w - .06, .03, d - .06, 0xd9b566); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) b.bottle(-w / 2 + .12 + i * (w - .24) / 4, h * .52, -d / 2 + .12 + j * (d - .24) / 2, 0, [0x1f4a24, 0x24542a, 0x15301c][(i + j) % 3], 31); } b.m.copy(m); return b;
}
export function plant(b, x, z, r, h = 1.5) {
	b.drum(x, .24, z, .24, .48, 0xd9d2c4, 'shiny', .32); for (let i = 0; i < 15; i++) { const a = i * 2.4, l = .55 + r() * .35, g = new THREE.BufferGeometry(), q = (t, s) => { const o = l * t; return [Math.sin(a) * o + Math.cos(a) * s, h * .42 + (h * .62 - i * .018) * t - .55 * t * t * t, Math.cos(a) * o - Math.sin(a) * s]; }, p = [], S = [.02, .10, .12, .07, 0]; for (let k = 0; k < 4; k++) { const A = q(k / 4, -S[k]), B = q(k / 4, S[k]), D = q((k + 1) / 4, S[k + 1]), E = q((k + 1) / 4, -S[k + 1]); p.push(...A, ...B, ...D, ...A, ...D, ...E, ...A, ...D, ...B, ...A, ...E, ...D); }
		g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals(); b.add('plain', g.translate(x, 0, z), [0x2f7a3a, 0x3f9148, 0x256632][i % 3]); } return b;
}
const GEMS = [0x7fe9ff, 0xff4a78, 0x55f0a0, 0xb68bff, 0xffffff];
export function bust(b, x, y, z, k = 1, gem = 0, face = 1) {
	const p = [[0, 0], [.10, 0], [.11, .02], [.05, .05], [.05, .08], [.13, .15], [.15, .21], [.09, .27], [.045, .31], [.04, .40], [0, .41]].map((q) => new THREE.Vector2(q[0] * k, q[1] * k)); b.add('plain', new THREE.LatheGeometry(p, 14).scale(1, 1, .72).translate(x, y, z), 0xeadfce);
	b.add('shiny', new THREE.TorusGeometry(.085 * k, .008 * k, 6, 20).rotateX(Math.PI / 2 - .75 * face).translate(x, y + .245 * k, z + .035 * k * face), 0xffd36a); for (let i = -2; i <= 2; i++) { const g = b.add('glow', new THREE.OctahedronGeometry((.021 - Math.abs(i) * .003) * k).translate(x + i * .032 * k, y + (.175 + Math.abs(i) * .012) * k, z + (.118 - Math.abs(i) * .008) * k * face), GEMS[gem % 5]); g.attributes.color.array.forEach((v, j, a) => { a[j] = v * 1.7; }); } return b;
}
export function rings(b, x, y, z, n, gem, face = 1) { b.box(x, y + .025, z, .11 * n, .05, .17, 0x3a1030); for (let i = 0; i < n; i++) { const q = x + (i - (n - 1) / 2) * .10; b.add('shiny', new THREE.TorusGeometry(.028, .007, 5, 14).translate(q, y + .075, z), 0xffd36a); const g = b.add('glow', new THREE.OctahedronGeometry(.017).translate(q, y + .112, z), GEMS[(gem + i) % 5]); g.attributes.color.array.forEach((v, j, a) => { a[j] = v * 2; }); } return b; }
export function notes(b, x, y, z, n, r) { for (let i = 0; i < n; i++) { const a = (r() - .5) * .5, X = x + (i % 3 - 1) * .27, Z = z + ((i / 3 | 0) % 2 - .5) * .17, Y = y + .045 + (i / 6 | 0) * .085; b.box(X, Y, Z, .24, .08, .13, 0x7fc08a, 'plain', 0, a); b.box(X, Y + .001, Z, .05, .084, .134, [0xfff3c4, 0xffd0a0][i % 2], 'plain', 0, a); } return b; }

// ---- What you're there for. Stands on the floor inside its ring
export function prize(kind, group, room, i) {
	const b = new Bench(group, room).at(0, 0, 0), r = seeded(i * 91 + 7);
	if (kind === 'corner_store') { b.box(0, .02, 0, .92, .03, .66, 0x2a2e33); till(b, -.08, .03, 0, 1.25); notes(b, .02, .03, .36, 7, r); }
	else if (kind === 'liquor') { crate(b, 0, 0, 0, { r }); crate(b, .03, .41, .02, { bottles: 1, ry: .16, r }); }
	else if (kind === 'jewels') { b.drum(0, .30, 0, .28, .60, 0x2a1626, 'plain', .22, 20).drum(0, .62, 0, .25, .05, 0xffd36a, 'shiny', .25, 20); bust(b, 0, .64, 0, 1.75, i); }
	else { b.box(0, .06, 0, .98, .08, .66, 0x8d959c, 'shiny'); for (const s of [-1, 1]) for (const t of [-1, 1]) b.drum(s * .4, .03, t * .26, .035, .05, 0x15171a); notes(b, 0, .10, .10, 18, r); notes(b, .06, .10, -.20, 12, r); b.box(.0, .33, -.36, .94, .50, .03, 0xaeb6bb, 'shiny'); }
	b.finish(); return b;
}
export function neon(text, w, h, colour, font = 'italic 900 92px "Brush Script MT","Segoe Script",Georgia') {
	return picture(Math.round(160 * w / h), 160, (g, W, H) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font; g.lineJoin = 'round'; for (const [blur, line, c] of [[34, 7, colour], [14, 5, colour], [0, 3, '#fff']]) { g.shadowColor = colour; g.shadowBlur = blur; g.lineWidth = line; g.strokeStyle = c; g.strokeText(text, W / 2, H / 2 + 4, W - 40); } });
}
