// The bits themselves, each its own model on its own socket. What bolts to the bonnet goes when the bonnet goes.
// Car space: +Z is forward, wheels on y = 0, metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Years outdoors: scratches, runs and grime, so nothing looks fresh out of a box. One for colour, one for how dull it is
const wear = (rough) => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); let k = 11; const R = () => (k = k * 16807 % 2147483647) / 2147483647; g.fillStyle = rough ? '#8c8c8c' : '#f2efe9'; g.fillRect(0, 0, 512, 512);
	for (let i = 0; i < 90; i++) { const x = R() * 512, y = R() * 512, q = 20 + R() * 90, G = g.createRadialGradient(x, y, 0, x, y, q); G.addColorStop(0, rough ? `rgba(235,235,235,${.10 + R() * .22})` : `rgba(58,42,28,${.05 + R() * .16})`); G.addColorStop(1, 'rgba(90,80,70,0)'); g.fillStyle = G; g.fillRect(x - q, y - q, q * 2, q * 2); }
	for (let i = 0; i < 26; i++) { const x = R() * 512, y = R() * 300, h = 60 + R() * 190, G = g.createLinearGradient(0, y, 0, y + h); G.addColorStop(0, rough ? 'rgba(240,240,240,.35)' : 'rgba(50,34,20,.28)'); G.addColorStop(1, 'rgba(50,34,20,0)'); g.fillStyle = G; g.fillRect(x, y, 2 + R() * 7, h); }
	for (let i = 0; i < 260; i++) { g.strokeStyle = rough ? `rgba(40,40,40,${R() * .5})` : `rgba(${R() < .5 ? '255,252,245' : '40,32,26'},${R() * .35})`; g.lineWidth = .5 + R() * 1.1; const x = R() * 512, y = R() * 512, a = R() * 6.3, l = 6 + R() * 46; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!rough) t.colorSpace = THREE.SRGBColorSpace; return t; };
const worn = wear(false), dull = wear(true), C = new THREE.Color();
const metal = new THREE.MeshStandardMaterial({ vertexColors: true, map: worn, roughnessMap: dull, bumpMap: dull, bumpScale: .6, metalness: .86, roughness: .72, envMapIntensity: 1.1 }), plain = new THREE.MeshStandardMaterial({ vertexColors: true, map: worn, roughnessMap: dull, bumpMap: dull, bumpScale: .6, metalness: .05, roughness: 1.15, envMapIntensity: .7 });
class Bits {
	constructor() { this.lots = new Map(); }
	add(m, g, hex) { g = g.index ? g.toNonIndexed() : g; C.set(hex); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (!this.lots.has(m)) this.lots.set(m, []); this.lots.get(m).push(g); return this; }
	box(m, hex, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) { return this.add(m, new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), hex); }
	// The same with its corners taken off, which is how things are made
	soft(m, hex, x, y, z, w, h, d, r = .02, rx = 0, ry = 0, rz = 0) { return this.add(m, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), hex); }
	bolt(x, y, z, axis = 'y', r = .012) { return this.can(metal, 0x8d9296, r, .014, x, y, z, axis); }
	// A tube through these points
	tube(m, hex, r, ...p) { const q = p.map((a) => new THREE.Vector3(...a)); return this.add(m, new THREE.TubeGeometry(q.length > 2 ? new THREE.CatmullRomCurve3(q, false, 'catmullrom', .12) : new THREE.LineCurve3(...q), q.length > 2 ? 28 : 1, r, 10), hex); }
	can(m, hex, r, l, x, y, z, axis = 'y') { const g = new THREE.CylinderGeometry(r, r, l, 20); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return this.add(m, g.translate(x, y, z), hex); }
	build() { const g = new THREE.Group(); for (const [m, l] of this.lots) { const k = new THREE.Mesh(mergeGeometries(l), m); k.castShadow = k.receiveShadow = true; k.renderOrder = 2; g.add(k); } return g; }
}
const face = (w, h, W, H, draw, basic) => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d'), W, H); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(basic, basic, basic) }) : new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .5, roughness: .38, metalness: .25, side: THREE.DoubleSide })); m.castShadow = !basic; m.receiveShadow = !basic; m.renderOrder = 2; return m; };
const words = (g, t, x, y, font, ink, wide) => { g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font; g.fillText(t, x, y, wide); };

const make = {
	ram() {
		const b = new Bits(), S = 0x24262a, z = 2.47;
		// Two uprights bolted to the chassis, a hoop across, and a wing each side to guard the lamps
		for (const s of [-1, 1]) { b.soft(metal, S, s * .40, .60, z - .03, .035, .60, .15, .012); b.soft(metal, S, s * .40, .46, z - .20, .03, .12, .30, .01); for (const y of [.42, .50]) b.bolt(s * .422, y, z - .24, 'x'); b.tube(metal, S, .030, [s * .41, .84, z + .02], [s * .66, .84, z - .01], [s * .86, .80, z - .14], [s * .88, .62, z - .20], [s * .80, .47, z - .10], [s * .41, .47, z + .02]); }
		b.tube(metal, S, .034, [-.40, .88, z], [-.38, .98, z - .03], [0, 1.00, z - .04], [.38, .98, z - .03], [.40, .88, z]); for (const y of [.55, .73]) b.tube(metal, S, .024, [-.40, y, z + .03], [0, y, z + .05], [.40, y, z + .03]);
		b.soft(metal, 0x3a3d41, 0, .34, z - .02, 1.16, .13, .05, .012, -.30); for (const s of [-1, 1]) { b.soft(plain, 0x0e0f10, s * .40, .60, z + .055, .045, .42, .02, .008); b.bolt(s * .5, .345, z + .012, 'z'); }
		const g = b.build(); for (const s of [-1, 1]) { const l = new Bits(); l.can(metal, 0x1b1c1f, .078, .07, s * .20, 1.085, z - .05, 'z'); l.soft(metal, S, s * .20, 1.02, z - .05, .03, .06, .03, .006); l.add(metal, new THREE.TorusGeometry(.076, .009, 8, 24).translate(s * .20, 1.085, z - .012), 0xa5aaae); g.add(l.build()); const lens = new THREE.Mesh(new THREE.CircleGeometry(.070, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.5, 1.1) })); lens.position.set(s * .20, 1.085, z - .010); g.add(lens); } return g;
	},
	blower() {
		const b = new Bits(), A = 0x9a9fa3, y = .90, z = 1.36;
		// Blower case with its ribs, the drive at the front, and a scoop with three throats
		b.soft(plain, 0x0c0d0e, 0, y + .01, z, .46, .05, .74, .02); b.soft(metal, A, 0, y + .10, z, .30, .15, .56, .05); for (let i = 0; i < 9; i++) b.soft(metal, 0xb4b9bd, 0, y + .105, z - .24 + i * .06, .325, .135, .014, .005);
		b.soft(metal, 0x6e7377, 0, y + .195, z - .01, .25, .05, .40, .015);
		const p = new THREE.Shape(); p.moveTo(-.20, 0); p.lineTo(.17, 0); p.quadraticCurveTo(.215, .01, .22, .05); p.lineTo(.215, .125); p.quadraticCurveTo(.19, .155, .12, .15); p.quadraticCurveTo(-.10, .135, -.21, .045); p.closePath();
		b.add(plain, new THREE.ExtrudeGeometry(p, { depth: .30, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -.15).rotateY(-Math.PI / 2).translate(0, y + .22, z + .01), 0xb9bdbf);
		for (const x of [-.095, 0, .095]) { b.add(metal, new THREE.TorusGeometry(.040, .007, 8, 22).translate(x, y + .305, z + .252), 0xc4c8cb); b.can(plain, 0x020202, .036, .012, x, y + .305, z + .248, 'z'); b.soft(metal, 0xb3a06a, x, y + .305, z + .256, .068, .006, .006, .002); }
		b.can(metal, 0x777c80, .072, .035, 0, y + .115, z + .325, 'z').can(metal, 0x777c80, .05, .035, 0, y - .02, z + .325, 'z'); for (const s of [-1, 1]) b.tube(plain, 0x101113, .010, [s * .070, y + .115, z + .325], [s * .049, y - .02, z + .325]); b.add(plain, new THREE.TorusGeometry(.072, .010, 8, 20, Math.PI).translate(0, y + .115, z + .325), 0x101113);
		b.tube(metal, 0x8a4a1c, .009, [.15, y + .16, z - .1], [.22, y + .12, z - .16], [.215, y + .03, z - .24]); return b.build();
	},
	rack() {
		const b = new Bits(), y = 1.36, a = -.96, f = -.02, K = 0xa9adaf, q = y + .075;
		for (const s of [-1, 1]) { b.tube(plain, K, .012, [s * .52, y + .13, a], [s * .52, y + .13, f]); b.tube(plain, K, .012, [s * .52, y + .06, a], [s * .52, y + .06, f]); for (let i = 0; i < 4; i++) b.tube(plain, K, .009, [s * .52, y + .05, a + i * .313], [s * .52, y + .13, a + i * .313]); for (const z of [a + .12, f - .12]) b.soft(plain, K, s * .52, y + .015, z, .05, .09, .06, .012); } for (const z of [a, f]) b.tube(plain, K, .012, [-.52, y + .13, z], [.52, y + .13, z]); for (let i = 0; i < 8; i++) b.soft(plain, K, 0, y + .06, a + .04 + i * .125, 1.03, .012, .03, .004);
		// A proper old suitcase: rounded, piped edge, belts, a handle and two catches
		const suitcase = (hex, x, yy, z, w, h, d, turn) => { const B = new Bits(), dark = new THREE.Color(hex).multiplyScalar(.45).getHex(); B.soft(plain, hex, 0, h / 2, 0, w, h, d, .035); B.soft(plain, dark, 0, h / 2, 0, w + .008, .018, d + .008, .008); for (const s of [-1, 1]) { B.soft(plain, 0x3a2112, s * w * .28, h / 2, 0, .035, h + .010, d + .010, .01); B.soft(metal, 0xa8905a, s * w * .28, h / 2, d / 2 + .010, .045, .032, .008, .004); for (const t of [-1, 1]) for (const u of [0, 1]) B.soft(metal, 0x8c7a4e, s * (w / 2 - .022), .022 + u * (h - .044), t * (d / 2 - .022), .050, .050, .050, .020); } B.tube(plain, 0x2c190d, .011, [-.06, h / 2 + .01, d / 2 + .005], [-.05, h / 2 + .01, d / 2 + .04], [.05, h / 2 + .01, d / 2 + .04], [.06, h / 2 + .01, d / 2 + .005]);
			for (const [m, l] of B.lots) for (const g of l) { g.rotateY(turn).translate(x, yy, z); if (!b.lots.has(m)) b.lots.set(m, []); b.lots.get(m).push(g); } };
		suitcase(0xa85c2c, -.20, q, -.27, .58, .19, .38, .05); suitcase(0x3f8794, -.17, q + .195, -.29, .48, .15, .32, -.10); suitcase(0xd0b47a, .32, q, -.28, .34, .24, .40, .03);
		// The chair, on its back
		const W = 0xa8703c, X = .12, Z = -.72; b.soft(plain, W, X, q + .035, Z, .42, .035, .40, .012); b.soft(plain, 0x7d1f22, X, q + .012, Z, .38, .03, .36, .014); for (const s of [-1, 1]) for (const k of [-1, 1]) b.tube(plain, W, .016, [X + s * .17, q + .05, Z + k * .16], [X + s * .20, q + .44, Z + k * .19]); for (const s of [-1, 1]) b.tube(plain, W, .010, [X + s * .185, q + .25, Z - .175], [X + s * .185, q + .25, Z + .175]); b.tube(plain, W, .010, [X - .185, q + .29, Z + .178], [X + .185, q + .29, Z + .178]);
		// A rolled-up rug
		b.can(plain, 0x9c3136, .075, .86, -.36, q + .078, -.56 - .02, 'z'); for (const k of [-.25, .2]) b.add(plain, new THREE.TorusGeometry(.077, .007, 6, 20).translate(-.36, q + .078, -.58 + k), 0xcbb78a);
		for (const z of [-.16, -.38]) b.tube(plain, 0xb59a5c, .007, [-.52, y + .13, z], [-.46, q + .20, z], [-.38, q + .352, z], [.06, q + .352, z], [.16, q + .25, z], [.48, q + .245, z], [.52, y + .13, z]); b.tube(plain, 0xb59a5c, .007, [-.52, y + .13, -.72], [-.36, q + .16, -.72], [-.08, q + .065, -.72], [.34, q + .06, -.72], [.52, y + .13, -.72]); return b.build();
	},
	nitro() {
		const b = new Bits(), B = 0x1f5fc0, y = 1.045, z = -1.80, r = .078, L = .25; const prof = [[0, -L], [r * .7, -L], [r, -L + .025], [r, L - .07], [r * .86, L - .03], [r * .45, L], [r * .34, L + .035], [0, L + .035]].map((p) => new THREE.Vector2(...p));
		for (const s of [-1, 1]) { const x = s * .12; b.add(plain, new THREE.LatheGeometry(prof, 28).rotateX(Math.PI / 2).translate(x, y, z), B); b.can(metal, 0xa08a4c, .020, .05, x, y, z + L + .055, 'z'); b.soft(metal, 0xa08a4c, x, y + .03, z + L + .06, .03, .045, .03, .006); b.can(metal, 0x7b2420, .024, .012, x, y + .060, z + L + .06); b.tube(metal, 0x85898d, .008, [x, y, z + L + .08], [x * .6, y - .01, z + L + .14], [s * .03, y - .055, z + L + .17]);
			for (const k of [-.15, .12]) { b.add(metal, new THREE.TorusGeometry(r + .004, .006, 6, 24).scale(1, 1, 3).translate(x, y, z + k), 0x9fa4a8); b.soft(metal, 0x2a2c30, x, y - r - .012, z + k, .13, .05, .035, .006); b.bolt(x + .055, y - r + .016, z + k); b.bolt(x - .055, y - r + .016, z + k); } }
		b.soft(metal, 0x2a2c30, 0, y - .105, z - .01, .42, .012, .46, .004); for (const s of [-1, 1]) b.can(metal, 0x6d7175, .038, .16, s * .50, .31, -2.38, 'z').can(plain, 0x050505, .031, .004, s * .50, .31, -2.462, 'z');
		const g = b.build(); for (const s of [-1, 1]) { const d = face(.15, .085, 256, 144, (c, w, h) => { c.fillStyle = '#d9d4c4'; c.fillRect(0, 0, w, h); words(c, 'N₂O', w / 2, 52, '900 64px Arial Black,Arial', '#12386e', 220); words(c, 'DENTAL USE ONLY', w / 2, 112, '700 24px Arial,sans-serif', '#7b2420', 236); }); d.position.set(s * .12, y + r + .002, z - .02); d.rotation.set(-Math.PI / 2, 0, Math.PI); g.add(d); } return g;
	},
	oil() {
		const b = new Bits(), z = -2.60, y = .48, K = 0x202226, r = .150, h = .40;
		// A carrier off the bumper, with two dented tins strapped on
		b.soft(metal, K, 0, y, z, .82, .03, .34, .008); for (const s of [-1, 1]) { b.soft(metal, K, s * .32, y - .03, z + .18, .05, .05, .30, .01); b.soft(metal, K, s * .395, y + .15, z + .145, .03, .32, .03, .006); } b.tube(metal, K, .013, [-.40, y + .30, z + .15], [-.40, y + .29, z - .165], [.40, y + .29, z - .165], [.40, y + .30, z + .15]);
		const tin = [[0, 0], [r - .008, 0], [r, .012], [r - .006, .022], [r - .006, h * .31], [r, h * .335], [r - .006, h * .36], [r - .006, h * .64], [r, h * .665], [r - .006, h * .69], [r - .006, h - .022], [r, h - .012], [r - .008, h], [r - .018, h - .010], [0, h - .010]].map((p) => new THREE.Vector2(...p));
		for (const s of [-1, 1]) { const x = s * .19, hex = s > 0 ? 0x8a3d1c : 0x3b4a3c; b.add(plain, new THREE.LatheGeometry(tin, 32).translate(x, y + .015, z - .005), hex); b.can(metal, 0x77797a, .026, .018, x + .07, y + h + .012, z + .03); b.add(plain, new THREE.TorusGeometry(r + .003, .006, 6, 30).scale(1, 1, 2.6).rotateX(Math.PI / 2).translate(x, y + .24, z - .005), 0x17120c); b.can(metal, 0x8d9296, .016, .05, x, y + .06, z - r - .02, 'z'); b.tube(metal, 0x8d9296, .012, [x, y + .06, z - r - .04], [x, y + .02, z - r - .06], [x, y - .10, z - r - .05]); }
		const g = b.build(), d = face(.17, .12, 256, 180, (c, w, H) => { c.fillStyle = '#d8b04a'; c.fillRect(0, 0, w, H); c.strokeStyle = '#2b1d10'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, H - 20); words(c, 'CHIP FAT', w / 2, 72, '900 46px Arial Black,Arial', '#2b1d10', 210); words(c, 'USED. VERY USED', w / 2, 128, '700 25px Arial,sans-serif', '#2b1d10', 210); }); d.position.set(.19, y + .15, z - r - .004); d.rotation.y = Math.PI; d.rotation.z = -.04; g.add(d); return g;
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
	// From up here a true-to-life scoop is a speck. Everything's a size up, grown from where it bolts on
	const big = { blower: [1.45, 0, .90, 1.36], rack: [1.24, 0, 1.36, -.50], taxi: [1.7, 0, 1.37, -.13], nitro: [1.5, 0, .95, -1.80], oil: [1.28, 0, .44, -2.40], ram: [1.06, 0, .55, 2.3] };
	const fix = (id, part, parent, home) => {
		if (big[id]) { const [k, x, y, z] = big[id]; part.scale.setScalar(k); part.position.set(x, y, z).multiplyScalar(1 - k); } if (home) part.position.copy(home).negate(); part.visible = false; parent.add(part); (on[id] ??= []).push(part); return part; };
	fix('ram', make.ram(), g); fix('blower', make.blower(), d.panels?.hood ?? g); fix('rack', make.rack(), d.panels?.roof ?? g); fix('taxi', make.taxi(), d.panels?.roof ?? g); fix('nitro', make.nitro(), d.panels?.trunk ?? g); fix('oil', make.oil(), g); fix('belts', make.belts(), g);
	d.doors.slice(0, 2).forEach((h) => fix('plates', make.plates(Math.sign(h.userData.home?.x ?? h.position.x) || 1), h)); d.wheels.forEach((w) => fix('tyres', make.tyres(), w));
	// Blue fire from the back, while it's shoving
	const M = new THREE.MeshBasicMaterial({ color: new THREE.Color(.7, 1.6, 4), transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }), H = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3.4), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
	for (const s of [-1, 1]) for (const [m, r, l] of [[M, .13, 1.15], [H, .065, .6]]) { const f = new THREE.Mesh(new THREE.ConeGeometry(r, l, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -l / 2), m); f.position.set(s * .50, .31, -2.47); f.visible = false; f.layers.set(1); f.renderOrder = 7; g.add(f); flames.push(f); }
	return {
		// has: a set of ids. try_: one more, just to look at
		show(has, try_) { for (const id in on) for (const p of on[id]) p.visible = has.has(id) || id === try_; const both = (has.has('rack') || try_ === 'rack') && (has.has('taxi') || try_ === 'taxi'); for (const p of on.taxi) p.position.z = -.13 * (1 - big.taxi[0]) + (both ? .30 : 0); },
		burn(k, t) { flames.forEach((f, i) => { f.visible = k > 0; if (k > 0) f.scale.set(1, 1, k * (.8 + .3 * Math.sin(t * 61 + i * 2))); }); },
		all: on,
	};
}
