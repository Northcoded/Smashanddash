// The bits themselves, each its own model on its own socket. What bolts to the bonnet goes when the bonnet goes.
// Car space: +Z is forward, wheels on y = 0, metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = new THREE.Color(), metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .92, roughness: .24, envMapIntensity: 1.5 }), plain = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .1, roughness: .55 });
class Bits {
	constructor() { this.lots = new Map(); }
	add(m, g, hex) { g = g.index ? g.toNonIndexed() : g; C.set(hex); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); if (!this.lots.has(m)) this.lots.set(m, []); this.lots.get(m).push(g); return this; }
	box(m, hex, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) { return this.add(m, new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), hex); }
	// A tube through these points
	tube(m, hex, r, ...p) { const q = p.map((a) => new THREE.Vector3(...a)); return this.add(m, new THREE.TubeGeometry(q.length > 2 ? new THREE.CatmullRomCurve3(q, false, 'catmullrom', .12) : new THREE.LineCurve3(...q), q.length > 2 ? 28 : 1, r, 10), hex); }
	can(m, hex, r, l, x, y, z, axis = 'y') { const g = new THREE.CylinderGeometry(r, r, l, 20); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return this.add(m, g.translate(x, y, z), hex); }
	build() { const g = new THREE.Group(); for (const [m, l] of this.lots) { const k = new THREE.Mesh(mergeGeometries(l), m); k.castShadow = k.receiveShadow = true; k.renderOrder = 2; g.add(k); } return g; }
}
const face = (w, h, W, H, draw, basic) => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d'), W, H); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(basic, basic, basic) }) : new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .5, roughness: .38, metalness: .25, side: THREE.DoubleSide })); m.castShadow = !basic; m.receiveShadow = !basic; m.renderOrder = 2; return m; };
const words = (g, t, x, y, font, ink, wide) => { g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font; g.fillText(t, x, y, wide); };

const make = {
	ram() {
		const b = new Bits(), S = 0x3a3d42, z = 2.50;
		for (const s of [-1, 1]) { b.tube(metal, S, .05, [s * .46, .34, z - .30], [s * .46, .32, z], [s * .46, .98, z + .03], [s * .42, 1.03, z - .10]); b.tube(metal, S, .042, [s * .46, .44, z], [s * .80, .50, z - .04], [s * .93, .62, z - .22], [s * .93, .74, z - .40]); b.tube(metal, S, .042, [s * .46, .80, z + .02], [s * .78, .80, z - .03], [s * .92, .70, z - .22]); b.box(plain, 0xffb52e, s * .46, .62, z + .065, .07, .16, .03); }
		for (const y of [.44, .62, .80]) b.tube(metal, S, .038, [-.46, y, z + .01], [.46, y, z + .01]); b.tube(metal, S, .05, [-.46, .99, z + .02], [.46, .99, z + .02]);
		b.box(metal, 0x8a8f95, 0, .30, z - .02, 1.30, .17, .05, -.35); for (let i = 0; i < 9; i++) b.box(plain, i % 2 ? 0x17181b : 0xffc21c, -.58 + i * .145, .30, z + .012, .075, .15, .012, -.35, 0, 0);
		const g = b.build(); for (const s of [-1, 1]) { b.lots.clear(); const l = new Bits().can(metal, 0xb9bec3, .105, .09, s * .24, 1.10, z - .02, 'z').build(); g.add(l); const lens = new THREE.Mesh(new THREE.CircleGeometry(.088, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.1, 1.5) })); lens.position.set(s * .24, 1.10, z + .03); g.add(lens); } return g;
	},
	blower() {
		const b = new Bits(), A = 0xc9ced3, y = .93, z = 1.42; b.box(plain, 0x111215, 0, y - .01, z, .62, .05, .92); b.box(metal, 0xd1342a, 0, y + .08, z, .40, .15, .74); for (let i = 0; i < 7; i++) b.box(metal, 0xe9edf0, 0, y + .162, z - .30 + i * .10, .42, .014, .022); b.box(metal, A, 0, y + .22, z - .02, .34, .10, .56);
		b.box(metal, 0xe6eaee, 0, y + .36, z + .02, .46, .20, .44, -.12); b.box(plain, 0x08080a, 0, y + .375, z + .245, .38, .12, .02, -.12); for (const x of [-.10, 0, .10]) b.box(metal, 0xff6a2a, x, y + .375, z + .252, .016, .12, .02, -.12);
		b.can(metal, 0x3c4045, .11, .05, 0, y + .10, z + .44, 'z').can(metal, 0x3c4045, .075, .05, 0, y + .27, z + .40, 'z').box(plain, 0x0b0b0c, 0, y + .185, z + .44, .12, .2, .03);
		for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.tube(metal, 0xd9dde1, .034, [s * .20, y + .05, z - .27 + i * .18], [s * .40, y + .07, z - .29 + i * .18], [s * .52, y + .16, z - .40 + i * .18]); return b.build();
	},
	rack() {
		const b = new Bits(), y = 1.37, a = -.94, f = -.02; for (const s of [-1, 1]) { b.tube(metal, 0x23252a, .018, [s * .56, y + .09, a], [s * .56, y + .09, f]); for (const z of [a + .1, f - .1]) b.tube(metal, 0x23252a, .018, [s * .54, y - .03, z], [s * .56, y + .09, z]); } for (let i = 0; i < 6; i++) b.tube(metal, 0x23252a, .014, [-.56, y + .09, a + i * .184], [.56, y + .09, a + i * .184]);
		const q = y + .10; b.box(plain, 0x7a3f22, -.27, q + .11, -.30, .48, .21, .34, 0, .08).box(plain, 0xd6a04a, -.27, q + .11, -.30, .49, .215, .04, 0, .08).box(plain, 0x2c6a73, .25, q + .09, -.26, .44, .17, .38, 0, -.10).box(plain, 0xe9dcc0, .25, q + .09, -.26, .45, .175, .035, 0, -.10).box(plain, 0x8a1f2c, -.18, q + .29, -.34, .42, .15, .30, 0, -.16);
		// The good chair, upside down
		const X = .17, Z = -.68; b.box(plain, 0xb5452c, X, q + .10, Z, .56, .16, .46).box(plain, 0xc9553a, X, q + .24, Z + .05, .40, .12, .36).box(plain, 0xb5452c, X, q + .02, Z - .25, .56, .46, .12, .5); for (const s of [-1, 1]) for (const k of [-1, 1]) b.can(plain, 0x3a1f0e, .022, .30, X + s * .22, q + .44, Z + k * .17 + .04); b.box(plain, 0x4a6a2c, -.32, q + .10, -.72, .36, .18, .36, 0, .2);
		for (const z of [-.22, -.50, -.80]) b.tube(plain, 0xe8c95a, .010, [-.57, y + .09, z], [-.44, q + .24, z], [0, q + .40, z], [.42, q + .28, z], [.57, y + .09, z]); return b.build();
	},
	nitro() {
		const b = new Bits(), B = 0x1f6fe0, y = 1.04, z = -1.86; for (const s of [-1, 1]) { b.can(metal, B, .115, .62, s * .17, y, z, 'z'); b.add(metal, new THREE.SphereGeometry(.115, 18, 10).translate(s * .17, y, z - .31), B); b.add(metal, new THREE.SphereGeometry(.115, 18, 10).translate(s * .17, y, z + .31), B); b.can(metal, 0xe3c04c, .035, .10, s * .17, y, z + .45, 'z'); b.box(plain, 0xffffff, s * .17, y + .108, z, .10, .018, .34); b.tube(metal, 0xc9ced3, .014, [s * .17, y, z + .48], [s * .30, y - .02, z + .52], [s * .62, y - .10, z + .40]); }
		for (const k of [-.18, .18]) b.box(metal, 0x2a2d31, 0, y - .07, z + k, .62, .10, .05); for (const s of [-1, 1]) b.can(metal, 0xaeb4b9, .062, .34, s * .46, .31, -2.36, 'z'); return b.build();
	},
	oil() {
		const b = new Bits(), z = -2.69; for (const s of [-1, 1]) b.tube(metal, 0x24262a, .03, [s * .42, .40, z + .1], [s * .42, .36, -2.1]); b.box(metal, 0x24262a, 0, .44, z, 1.36, .05, .44).box(metal, 0x24262a, 0, .44, z + .30, .9, .05, .3); for (const s of [-1, 1]) { const x = s * .34; b.can(plain, s > 0 ? 0xc4501c : 0x2c3034, .235, .62, x, .78, z); for (const y of [.56, .78, 1.0]) b.can(metal, 0x1a1b1e, .245, .025, x, y, z); b.can(metal, 0x1a1b1e, .225, .01, x, 1.095, z); b.tube(metal, 0x8c9297, .03, [x, .50, z - .20], [x, .40, z - .30], [x, .24, z - .32]); } b.tube(metal, 0x24262a, .022, [-.62, .92, z + .12], [-.62, .94, z - .26], [.62, .94, z - .26], [.62, .92, z + .12]); const g = b.build();
		const d = face(.34, .22, 256, 160, (c, w, h) => { c.fillStyle = '#ffc21c'; c.fillRect(0, 0, w, h); words(c, 'CHIP', w / 2, 52, '900 62px Arial Black,Arial', '#17181b', 230); words(c, 'FAT', w / 2, 112, '900 62px Arial Black,Arial', '#17181b', 230); }); d.position.set(.34, .78, z - .248); d.rotation.y = Math.PI; g.add(d); return g;
	},
	// One for a door. The left and the right get different signs
	plates(side) {
		const g = new THREE.Group(), x = side * .075;
		const a = side > 0 ? face(.60, .60, 256, 256, (c, w) => { const r = w / 2; c.beginPath(); for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * Math.PI * 2; c.lineTo(r + Math.cos(t) * r * .99, r + Math.sin(t) * r * .99); } c.closePath(); c.fillStyle = '#b3121a'; c.fill(); c.lineWidth = 34; c.strokeStyle = '#fff'; c.stroke(); words(c, 'STOP', r, r + 4, '900 84px Arial Narrow,Arial', '#fff', 190); })
			: face(.66, .66, 256, 256, (c, w) => { c.translate(w / 2, w / 2); c.rotate(Math.PI / 4); c.fillStyle = '#17181b'; c.fillRect(-88, -88, 176, 176); c.fillStyle = '#ff9a1f'; c.fillRect(-82, -82, 164, 164); c.rotate(-Math.PI / 4); words(c, 'DUCKS', 0, -18, '900 44px Arial Black,Arial', '#17181b', 150); words(c, 'CROSSING', 0, 26, '900 30px Arial Black,Arial', '#17181b', 150); });
		const b = face(.66, .20, 384, 116, (c, w, h) => { c.fillStyle = '#eef0ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#12633a'; c.fillRect(6, 6, w - 12, h - 12); words(c, side > 0 ? 'NO PARKING' : 'PALM AVE', w / 2, h / 2 + 3, '900 56px Arial Narrow,Arial', '#fff', 350); });
		a.position.set(x, .03, -.36); b.position.set(x * .9, -.20, -.80); a.rotation.set(0, side * Math.PI / 2, .07); b.rotation.set(0, side * Math.PI / 2, -.05); g.add(a, b); const k = new Bits(); for (const [y, z] of [[.25, -.36], [-.19, -.36], [-.20, -.55], [-.20, -1.05]]) k.can(metal, 0xd9dde1, .016, .02, x + side * .008, y, z, 'x'); g.add(k.build()); return g;
	},
	belts() {
		const g = new THREE.Group(), d = face(.33, .33, 256, 256, (c, w) => { c.translate(w / 2, w / 2); c.rotate(Math.PI / 4); c.fillStyle = '#17181b'; c.fillRect(-90, -90, 180, 180); c.fillStyle = '#ffd21c'; c.fillRect(-83, -83, 166, 166); c.rotate(-Math.PI / 4); words(c, 'VERN', 0, -34, '900 46px Arial Black,Arial', '#17181b', 150); words(c, 'ON', 0, 4, '900 30px Arial Black,Arial', '#17181b', 150); words(c, 'BOARD', 0, 40, '900 40px Arial Black,Arial', '#17181b', 150); });
		d.position.set(.34, 1.17, -1.13); d.rotation.set(-.98, Math.PI, 0, 'YXZ'); d.rotation.x = .98 - Math.PI / 2 + .62; g.add(d); const b = new Bits(); for (const s of [-1, 1]) b.box(plain, 0xff7a1a, s * .36, .86, -2.02, .05, .30, .012, -.5).box(metal, 0xd9dde1, s * .36, .99, -2.06, .07, .06, .016, -.5); g.add(b.build()); return g;
	},
	taxi() {
		const g = new THREE.Group(), b = new Bits().box(plain, 0x17181b, 0, 1.385, -.13, .56, .03, .17); g.add(b.build()); const draw = (c, w, h) => { c.fillStyle = '#ffd34a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#17181b' : '#fff'; c.fillRect(i * w / 16, h - 18, w / 16, 9); c.fillStyle = i % 2 ? '#fff' : '#17181b'; c.fillRect(i * w / 16, h - 9, w / 16, 9); } words(c, 'TAXI', w / 2, h / 2 - 6, '900 84px Arial Black,Arial', '#17181b', 270); };
		for (const s of [0, 1]) { const f = face(.50, .19, 320, 122, draw, 1.55); f.position.set(0, 1.485, -.13 + (s ? -.062 : .062)); f.rotation.y = s * Math.PI; g.add(f); } const core = new THREE.Mesh(new THREE.BoxGeometry(.505, .192, .12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, .95, .25) })); core.position.set(0, 1.485, -.13); g.add(core); return g;
	},
	// Slid over each wheel
	tyres() { const g = new THREE.Group(), b = new Bits(), r = .385, w = .30; b.add(plain, new THREE.CylinderGeometry(r, r, w, 28, 1, true).rotateZ(Math.PI / 2), 0x121315); for (const s of [-1, 1]) { b.add(plain, new THREE.RingGeometry(.215, r, 28).rotateY(s * Math.PI / 2).translate(s * w / 2, 0, 0), 0x17181a); b.add(plain, new THREE.RingGeometry(.285, .315, 28).rotateY(s * Math.PI / 2).translate(s * (w / 2 + .003), 0, 0), 0xe9e4d6); } for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; for (const s of [-1, 1]) b.add(plain, new THREE.BoxGeometry(.13, .035, .05).rotateY(s * .45).translate(s * .078, r + .012, 0).rotateX(a + s * .08), 0x0e0f10); } g.add(b.build()); return g; },
};

export function makeParts(car) {
	const d = car.body80.userData, g = car.body80, on = {}, flames = [];
	const fix = (id, part, parent, home) => { if (home) part.position.copy(home).negate(); part.visible = false; parent.add(part); (on[id] ??= []).push(part); return part; };
	fix('ram', make.ram(), g); fix('blower', make.blower(), d.panels?.hood ?? g); fix('rack', make.rack(), d.panels?.roof ?? g); fix('taxi', make.taxi(), d.panels?.roof ?? g); fix('nitro', make.nitro(), d.panels?.trunk ?? g); fix('oil', make.oil(), g); fix('belts', make.belts(), g);
	d.doors.slice(0, 2).forEach((h) => fix('plates', make.plates(Math.sign(h.userData.home?.x ?? h.position.x) || 1), h)); d.wheels.forEach((w) => fix('tyres', make.tyres(), w));
	// Blue fire from the back, while it's shoving
	const M = new THREE.MeshBasicMaterial({ color: new THREE.Color(.7, 1.6, 4), transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }), H = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3.4), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
	for (const s of [-1, 1]) for (const [m, r, l] of [[M, .13, 1.15], [H, .065, .6]]) { const f = new THREE.Mesh(new THREE.ConeGeometry(r, l, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -l / 2), m); f.position.set(s * .46, .31, -2.54); f.visible = false; f.layers.set(1); f.renderOrder = 7; g.add(f); flames.push(f); }
	return {
		// has: a set of ids. try_: one more, just to look at
		show(has, try_) { for (const id in on) for (const p of on[id]) p.visible = has.has(id) || id === try_; },
		burn(k, t) { flames.forEach((f, i) => { f.visible = k > 0; if (k > 0) f.scale.set(1, 1, k * (.8 + .3 * Math.sin(t * 61 + i * 2))); }); },
		all: on,
	};
}
