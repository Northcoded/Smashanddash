// Three ways the town could look. Each is one function that makes any building from its footprint, so the whole place changes at once.
// ?town=sunset, ?town=hard or ?town=neon
import * as THREE from 'three';
import * as K from './kit.js';
import { shared } from '../materials.js';

const { R, pick, box, inst, unit, pane, mat, darkM, metalM, wallMat, glassM, cv } = K;
const rng = (a, b) => a + R() * (b - a);
// Lit things pale into the daylight: `day` is what's left of them at noon
const lit = (m, day) => { m.onBeforeCompile = (h) => { h.uniforms.uNight = shared.uNight; h.fragmentShader = 'uniform float uNight;\n' + h.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight*=mix(${day.toFixed(2)},1.,smoothstep(0.,.8,uNight));\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'lit' + day; return m; };
const glow = (hex, k = 2.4) => lit(new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) }), .32);
const NEON = { pink: glow(0xff2f7d, 2.6), cyan: glow(0x25d5ff, 2.2), amber: glow(0xff9a2e, 2.4), violet: glow(0x8a4dff, 2.6), mint: glow(0x2dffb0, 1.8), red: glow(0xff3324, 2.6), white: glow(0xffe2b8, 1.6) };
const RGB = { pink: 0xff4f9a, cyan: 0x4fd6ff, amber: 0xffa44a, violet: 0x9a6bff, mint: 0x5cffc0, red: 0xff5a40, white: 0xffd9a0 };

// Rooms with somebody home: curtains, blinds, a lamp, a telly. A few of each, so no two neighbours match
const rooms = (tints) => tints.map((t, i) => {
	const map = cv(256, 192, (g, w, h) => {
		const G = g.createRadialGradient(w * (.3 + i % 3 * .2), h * .35, 6, w * .5, h * .5, w * .75); G.addColorStop(0, t[0]); G.addColorStop(.5, t[1]); G.addColorStop(1, t[2]); g.fillStyle = G; g.fillRect(0, 0, w, h);
		g.fillStyle = 'rgba(20,12,10,.55)'; g.fillRect(w * .08 + i * 9, h * .62, w * .3, h * .38); g.fillRect(w * .62, h * .7, w * .24, h * .3); g.fillRect(w * .70, h * .22, w * .13, h * .2);
		if (i % 3 === 0) { g.fillStyle = t[3]; for (let x = 0; x < 5; x++) { g.fillRect(x * 9, 0, 7, h); g.fillRect(w - 8 - x * 9, 0, 7, h); } }
		if (i % 3 === 1) { g.fillStyle = 'rgba(30,20,16,.35)'; for (let y = 0; y < h * .6; y += 9) g.fillRect(0, y, w, 4); }
	});
	return lit(new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.15, 1.15, 1.15) }), .22);
});
const HOME = rooms([['#ffe2a6', '#e8a04e', '#7a3c1c', '#c98a52'], ['#ffd08a', '#d98238', '#62301a', '#b0603c'], ['#fff0cc', '#e6bd7c', '#80552e', '#d8b080'], ['#ffc27a', '#b9602f', '#4a2416', '#8e4030'], ['#bfe6ff', '#4b86b8', '#1c2f4e', '#5f88a8']]);
const OFFICE = rooms([['#eafff6', '#9fd8c4', '#38605a', '#8fb8ac'], ['#f2f6ff', '#a6bede', '#3a4c6e', '#94a8c8'], ['#fff3d6', '#e6c184', '#7a5a34', '#caa878'], ['#e4fff0', '#86c9a4', '#2c5644', '#7fb096']]);
const night = mat(0x10141c, null, {}), dimGlass = new THREE.MeshStandardMaterial({ color: 0x0c1420, roughness: .12, metalness: .6, envMapIntensity: 1.6 });
// Tall signs that stand out from the wall, lettered down their length
const blades = ['MOTEL', 'VIDEO', 'BAR', 'PIZZA', 'HOTEL', 'CLUB', 'LIQUOR', 'DINER'].map((word, i) => { const c = Object.keys(RGB)[i % 6], hex = '#' + RGB[c].toString(16).padStart(6, '0'); return { c, n: word.length, m: lit(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.7, 1.7), map: cv(128, 96 * word.length + 48, (g, w, h) => { g.fillStyle = '#0d0b14'; g.fillRect(0, 0, w, h); g.strokeStyle = hex; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#fff'; g.shadowColor = hex; g.shadowBlur = 22; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 86px Arial Narrow, Arial'; for (let k = 0; k < word.length; k++) { g.fillStyle = hex; g.fillText(word[k], w / 2, 72 + k * 96); g.fillStyle = 'rgba(255,255,255,.65)'; g.fillText(word[k], w / 2, 72 + k * 96); } }) }), .5) }; });

// The walk round the outside: calls each(face) with the tools to put things on it
function faces([x0, x1, z0, z1], street, each) {
	const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
	for (const [fx, fz, ry, len, side] of [[x1, cz, Math.PI / 2, d, 'e'], [x0, cz, -Math.PI / 2, d, 'w'], [cx, z1, 0, w, 'n'], [cx, z0, Math.PI, w, 's']]) {
		const f = [Math.sin(ry), Math.cos(ry)], t = [f[1], -f[0]], at = (u, out, y) => [fx + t[0] * u + f[0] * out, y, fz + t[1] * u + f[1] * out];
		each({ len, ry, side, front: street.includes(side), at, bit: (m, u, y, out, sx, sy, sz) => { inst('u' + m.uuid, unit, m, ...at(u, out, y), ry, sx, sy, sz); knob(...at(u, out, y), ry, sx, sy, sz, f); }, card: (m, u, y, out, sx, sy) => inst('p' + m.uuid, pane, m, ...at(u, out, y), ry, sx, sy) });
	}
}
const lamp = (F, u, c, power = .8, r = 7) => { const [x, , z] = F.at(u, 2.4, 0); K.lights.push({ x, z, r, color: RGB[c] ?? c, power }); };
const name = (F, u, y, w, sign = null) => K.signs.push({ pos: new THREE.Vector3(...F.at(u, .5, y)), yaw: F.ry, w, h: w * .25, pick: sign ?? Math.floor(R() * 16), base: new THREE.Vector3(), tall: .01 }) && knob(...F.at(u, .5, y), F.ry, w, w * .25, .24);
// What's in the window is what it says over the door. Signs by number, from signs.js; glass by how green it is, which windows.js reads
const TRADES = [[5, 6, 9, 13, 15], [11], [14, 9, 10], [0, 1, 4, 7, 8], [12, 2, 3]], FRONTS = TRADES.map((_, k) => K.shopGlass(.505 + k * .05));
let traded = 7; const trade = () => { traded = (traded * 48271) % 2147483647; const kind = [0, 3, 2, 0, 4, 3, 1, 2, 3, 4][traded % 10]; traded = (traded * 48271) % 2147483647; return { kind, sign: TRADES[kind][traded % TRADES[kind].length] }; };
// Flat ones, over the shops. Anyone who lands on one slides off the front, eventually
const canopy = (F, w, deep, y) => { const [x, , z] = F.at(0, 0, 0), [x1, , z1] = F.at(0, 1, 0), [x2, , z2] = F.at(1, 0, 0); K.awnings.push({ x, z, nx: x1 - x, nz: z1 - z, tx: x2 - x, tz: z2 - z, half: w / 2, deep, y, drop: 0, thick: .2 }); };
// Everything that sticks out of a building or stands on its roof, so a flying body hits it. out: which way a ledge sheds people
export const knobs = [], hung = [];
const knob = (x, y, z, ry, a, b, c, out) => {
	const [, mid] = [a, b, c].sort((p, q) => p - q); if (Math.min(a, b, c) < .15 || mid < .2 || Math.abs(x) > 92 || Math.abs(z) > 108) return;
	if (Math.abs(Math.sin(ry)) > .5) [a, c] = [c, a];
	knobs.push(Object.assign(new THREE.Box3(new THREE.Vector3(x - a / 2, y - b / 2, z - c / 2), new THREE.Vector3(x + a / 2, y + b / 2, z + c / 2)), { out }));
};
const solid = (x0, x1, z0, z1, h) => K.boxes.push(new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, h + .2, z1)));
// Up top. You see a lot of it from here, so it's worth a look: felt with ponds on it, and a few proper things to sit on it
for (const m of K.roofMs) m.color.multiplyScalar(2.1);
const hutM = wallMat('stucco', 0xb9a99e, .75), skyM = lit(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .86, .42) }), .25), acM = mat(0xaab0b4), ductM = metalM, tarM = mat(0x2a2830);
function roof(x0, x1, z0, z1, h, floor, lip, n = 2) {
	const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = own(Math.round(cx * 31 + cz * 17 + h * 7)), top = h + .11, one = (l) => l[Math.floor(r() * l.length)];
	box(w - .5, .1, d - .5, one(K.roofMs), cx, h + .06, cz);
	for (const [a, b, c, e] of [[cx, z0 + .16, w, .32], [cx, z1 - .16, w, .32], [x0 + .16, cz, .32, d], [x1 - .16, cz, .32, d]]) { box(c, .72, e, lip, a, h + .36, b); knob(a, h + .4, b, 0, c, .82, e); box(c + .1, .09, e + .1, metalM, a, h + .76, b); }
	for (let i = 0; i < n; i++) { rng(0, 1); rng(0, 1); rng(0, 1); }   // keeps the rest of the town where it was
	if (Math.abs(cx) > 90 || Math.abs(cz) > 110) return;
	// Everything gets its own patch, so nothing overlaps
	const cols = Math.max(1, Math.floor((w - 2) / 4.6)), rows = Math.max(1, Math.floor((d - 2) / 4.6)), spots = Array.from({ length: cols * rows }, (_, i) => [x0 + 1 + (w - 2) * ((i % cols) + .5) / cols, z0 + 1 + (d - 2) * (Math.floor(i / cols) + .5) / rows]).sort(() => r() - .5);
	const put = { ac(a, b) {
		const q = 1.25 + r() * .5; bit(acM, a, top + .18 + q * .36, b, q * 1.45, q * .72, q); for (const s of [-1, 1]) bit(tarM, a, top + .09, b + s * q * .38, q * 1.5, .18, .14);
		for (let v = 0; v < 5; v++) for (const s of [-1, 1]) bit(darkM, a, top + .30 + q * .12 * (v + .4), b + s * (q / 2 + .01), q * 1.2, .035, .03);
		for (const s of [-1, 1]) { inst('fan', fanG, darkM, a + s * q * .36, top + .20 + q * .72, b, 0, q * .29, .06, q * .29); for (let k = 0; k < 2; k++) bit(acM, a + s * q * .36, top + .25 + q * .72, b, q * .54, .02, .07, k * 1.57 + .6); }
	}, sky(a, b) { bit(tarM, a, top + .16, b, 2.0, .32, 3.0); for (const k of [-1, 0, 1]) { bit(skyM, a, top + .34, b + k * .94, 1.72, .05, .82); bit(metalM, a, top + .37, b + k * .94, .05, .05, .84); } },
	hut(a, b) { box(2.5, 2.2, 2.3, hutM, a, top + 1.1, b); knob(a, top + 1.1, b, 0, 2.5, 2.2, 2.3); bit(tarM, a, top + 2.25, b, 2.7, .1, 2.5); bit(darkM, a, top + .98, b + 1.17, .95, 1.9, .06); bit(K.roofLampM, a, top + 2.05, b + 1.24, .34, .14, .16); K.pool(a, top + .02, b + 2.1, 6.5); },
	duct(a, b) { const l = 2.4 + r() * 1.2; bit(ductM, a, top + .42, b, .5, .42, l); bit(ductM, a, top + .24, b - l * .42, .56, .36, .56); bit(ductM, a, top + .62, b + l * .42, .56, .8, .56); bit(darkM, a, top + .8, b + l * .42 + .29, .42, .3, .03); },
	pipes(a, b) { for (let i = 0; i < 3; i++) { const q = .8 + r() * .7, u = a + (i - 1) * .8, v = b + (r() - .5) * 1.4; inst('fan', fanG, metalM, u, top + q / 2, v, 0, .09, q, .09); knob(u, top + q / 2, v, 0, .2, q, .2); inst('fan', fanG, darkM, u, top + q + .05, v, 0, .17, .12, .17); } } }, order = [one(['hut', 'sky']), 'ac', one(['sky', 'duct']), 'pipes', 'ac', 'duct'];
	spots.slice(0, Math.max(2, Math.ceil(spots.length * .55))).forEach(([a, b], i) => put[order[i % order.length]](a, b));
}
const fanG = new THREE.CylinderGeometry(1, 1, 1, 14), bit = (m, x, y, z, a, b, c, ry = 0) => { inst('u' + m.uuid, unit, m, x, y, z, ry, a, b, c); knob(x, y, z, ry, a, b, c); };

const PASTEL = [0xffc9bd, 0xfff0d6, 0xbfe8df, 0xffd9a8, 0xf6f2ec, 0xc9d8f2, 0xffb8c4];
function sunset(x0, x1, z0, z1, floors, o) {
	const f = Math.min(3, Math.max(1, floors - 1)), G = 4.4, H = 3.3, h = G + (f - 1) * H, W = wallMat('stucco', pick(PASTEL), .82), trim = wallMat('stucco', 0xfffaf0, 1.0), c = pick(['pink', 'cyan', 'pink', 'violet', 'mint', 'amber']), c2 = c === 'cyan' ? 'pink' : 'cyan';
	box(x1 - x0, h, z1 - z0, W, (x0 + x1) / 2, h / 2 + .1, (z0 + z1) / 2); solid(x0, x1, z0, z1, h); roof(x0, x1, z0, z1, h + .1, wallMat('stucco', 0x9a94a0, .5), W, 1 + (R() < .5));
	const deco = R() < .6;
	faces([x0, x1, z0, z1], o.street ?? '', (F) => {
		const L = F.len, side = !F.front;
		for (let k = 1; k < f; k++) {
			const y = G + (k - 1) * H + 1.75, n = Math.max(1, Math.floor((L - 2) / 4.4)), s = (L - 1.6) / n;
			for (let i = 0; i < n; i++) { if (side && i % 2) continue; const u = -L / 2 + .8 + (i + .5) * s, w = s - 1.1, lit = R() < .62; F.bit(trim, u, y, .02, w + .2, 1.75, .14); F.card(lit ? pick(HOME) : dimGlass, u, y, .1, w, 1.5); for (const v of [-.5, -.17, .17, .5]) F.bit(trim, u + v * w, y, .11, .07, 1.5, .05); F.bit(trim, u, y, .11, w, .06, .05); }
			// The ledge that runs right round, with a tube of light under its lip
			F.bit(trim, 0, y + 1.12, .28, L + .5, .16, .62); if (!side) F.bit(NEON[c], 0, y + 1.0, .56, L + .3, .055, .055);
		}
		F.bit(trim, 0, h + .62, .1, L + .3, .22, .34);
		if (side) return;
		F.bit(NEON[c2], 0, h + .46, .3, L, .06, .06);
		// Shops: glass wall to wall under one flat canopy
		const n = Math.max(1, Math.round(L / 8)), s = L / n;
		for (let i = 0; i < n; i++) { const u = -L / 2 + (i + .5) * s; const shop = trade(); F.card(FRONTS[shop.kind], u, 1.85, .05, s - .9, 2.8); for (const v of [-.5, -.18, .18, .5]) F.bit(metalM, u + v * (s - .9), 1.85, .08, .08, 2.8, .1); F.bit(W, u, .3, .1, s - .9, .5, .14); name(F, u, 4.02, Math.min(4.6, s * .62), shop.sign); lamp(F, u, i % 2 ? c : 'white', .5); }
		inst('u' + trim.uuid, unit, trim, ...F.at(0, .95, 3.42), F.ry, L - .3, .2, 1.9); canopy(F, L - .3, 1.9, 3.52); F.bit(NEON[c], 0, 3.42, 1.93, L - .3, .07, .07); F.bit(NEON.white, 0, 3.3, .8, L * .8, .03, .16);
		if (deco && L > 9) {   // the stepped tower over the door
			for (const [w, up, out] of [[3.2, .9, .2], [2.2, 1.9, .34], [1.1, 3.1, .5]]) F.bit(trim, 0, (h + up + 3.5) / 2, out / 2, w, h + up - 3.5, out);
			for (const v of [-.62, .62]) F.bit(NEON[c], v, (h + 3 + 4.6) / 2, .4, .06, h + 3 - 4.6, .06);
		} else { const b = pick(blades), hh = b.n * .72 + .35, y = Math.max(3.9 + hh / 2, h + .6 - hh * .2), u = L * .5 - 1.2; blade(F, b, u, y, hh); lamp(F, u, b.c, .7, 6); }
	});
	return h;
}
function blade(F, b, u, y, hh) { const w = .96, [x, , z] = F.at(u, .3 + w / 2, 0); box(...(Math.abs(Math.sin(F.ry)) > .5 ? [w, hh, .2] : [.2, hh, w]), darkM, x, y, z); knob(x, y, z, F.ry, .24, hh, w); for (const s of [-1, 1]) { const [px, , pz] = F.at(u + s * .115, .3 + w / 2, 0); inst('bl' + b.m.uuid, pane, b.m, px, y, pz, F.ry + s * Math.PI / 2, w, hh); } }

const STONE = [['c1', 0xd9d6d0, 4.2], ['b6', 0xb9b0aa, 3.0], ['c1', 0xaeb8c2, 4.0], ['p1', 0xd8cdbb, 2.3], ['c1', 0xc7b9a6, 3.8], ['p4', 0xa9b2b8, 2.6]];
function hard(x0, x1, z0, z1, floors, o) {
	const f = floors, G = 5, H = 3.7, h = G + (f - 1) * H, W = wallMat(...pick(STONE)), base = wallMat('c1', 0x8b8f95, 2.6), slab = wallMat('c1', 0xd6d2c8, 4), steel = mat(0x1d2024);
	box(x1 - x0, h, z1 - z0, W, (x0 + x1) / 2, h / 2 + .1, (z0 + z1) / 2); solid(x0, x1, z0, z1, h); roof(x0, x1, z0, z1, h + .1, wallMat('c1', 0x55575a, 1.1), slab, 2);
	faces([x0, x1, z0, z1], o.street ?? '', (F) => {
		const L = F.len, n = Math.max(2, Math.round(L / 4.1)), s = L / n;
		for (let i = 0; i <= n; i++) if (F.front || i % 2 === 0) F.bit(W, -L / 2 + i * s, (h + G) / 2 - .4, .14, .72, h - G + .8, .42);   // piers, all the way up
		for (let k = 1; k < f; k++) { const y = G + (k - 1) * H + 1.85, busy = R() < .55;
			for (let i = 0; i < n; i++) { const u = -L / 2 + (i + .5) * s, w = s - .95; if (!F.front && (i + k) % 3) continue; const lit = R() < (busy ? .85 : .4); F.card(lit ? pick(R() < .88 ? HOME.slice(0, 4) : OFFICE) : dimGlass, u, y, .04, w, 2.35); for (const v of [-.5, -.167, .167, .5]) F.bit(steel, u + v * w, y, .07, .07, 2.35, .09); for (const v of [-.5, .12, .5]) F.bit(steel, u, y + v * 2.35, .07, w, .07, .09); F.bit(slab, u, y - 1.3, .16, w + .2, .2, .36); } }
		F.bit(slab, 0, h + .2, .22, L + .5, .55, .62);
		if (!F.front) { if (R() < .5) F.bit(base, 0, 2.2, .06, L, 4.3, .14); return; }
		F.bit(base, 0, 4.62, .16, L + .2, .75, .5);
		const m = Math.max(1, Math.round(L / 7.2)), q = L / m;
		for (let i = 0; i < m; i++) { const u = -L / 2 + (i + .5) * q; for (const v of [-.5, .5]) F.bit(base, u + v * q, 2.2, .14, .9, 4.3, .46); if (R() < .22) { F.bit(metalM, u, 2.05, .06, q - 1, 3.9, .1); for (let y = .4; y < 3.9; y += .32) F.bit(steel, u, y, .12, q - 1, .04, .05); continue; }
			F.card(glassM, u, 1.95, .05, q - 1, 3.1); F.bit(steel, u, .3, .1, q - 1, .55, .16); F.bit(steel, u, 3.6, .1, q - 1, .3, .2); for (const v of [-.5, -.16, .18, .5]) F.bit(steel, u + v * (q - 1), 1.95, .1, .09, 3.2, .12); name(F, u, 4.62, Math.min(4.2, q * .6)); lamp(F, u, R() < .75 ? 'white' : pick(['red', 'cyan', 'mint']), .85); }
	});
	if (f > 2 && R() < .5) { // A hoarding up on the roof, lit from below
		const s = /e/.test(o.street) ? 1 : /w/.test(o.street) ? -1 : 0; if (s) { const x = s > 0 ? x1 - 1 : x0 + 1, z = (z0 + z1) / 2, w = Math.min(9, z1 - z0 - 2); for (const e of [-1, 0, 1]) box(.14, 2, .14, darkM, x, h + 1.4, z + e * w * .4); box(.2, 3.6, w, darkM, x, h + 3.9, z); inst('ad' + ads.length, pane, ads[Math.floor(R() * ads.length)], x + s * .12, h + 3.9, z, s * Math.PI / 2, w - .3, 3.3); } }
	return h;
}
const ads = [['#c8321e', '#ffe9c4', 'BIG AL’S', 'TYRES • TOWING • ADVICE'], ['#12384a', '#ffd34d', 'COLD ONES', 'OPEN TILL WE’RE NOT'], ['#e8b63c', '#1b1a1e', 'CALL LENNY', 'HE’S A LAWYER, MOSTLY']].map(([a, b, t, u]) => new THREE.MeshBasicMaterial({ color: new THREE.Color(.95, .95, .95), map: cv(1024, 384, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.textAlign = 'center'; g.font = '900 170px Arial Narrow, Arial'; g.fillText(t, w / 2, 210, 940); g.font = '700 62px Arial'; g.fillText(u, w / 2, 315, 900); }) }));

function neon(x0, x1, z0, z1, floors, o) {
	const f = floors + 1, G = 4.4, H = 3.2, h = G + (f - 1) * H, W = pick([wallMat('panel', 0x5a6478, 1.1), wallMat('c1', 0x4a4f62, 1.2), wallMat('panel', 0x6a5a70, 1.0), wallMat('c1', 0x59616a, 1.3)]), rail = mat(0x1a1d26), c = pick(['pink', 'cyan', 'violet', 'red', 'amber', 'mint']), c2 = pick(['cyan', 'pink', 'amber']);
	box(x1 - x0, h, z1 - z0, W, (x0 + x1) / 2, h / 2 + .1, (z0 + z1) / 2); solid(x0, x1, z0, z1, h); roof(x0, x1, z0, z1, h + .1, wallMat('c1', 0x3c4048, 1), rail, 2);
	const band = R() < .5;
	faces([x0, x1, z0, z1], o.street ?? '', (F) => {
		const L = F.len, n = Math.max(2, Math.round(L / 2.9)), s = L / n;
		for (let k = 1; k < f; k++) { const y = G + (k - 1) * H + 1.55, tint = R() < .5 ? OFFICE : HOME, open = R() < .6;
			for (let i = 0; i < n; i++) { if (!F.front && (i + k) % 3) continue; const u = -L / 2 + (i + .5) * s, w = s - (band ? .12 : .8); F.card(R() < (open ? .85 : .25) ? pick(tint) : dimGlass, u, y, .05, w, band ? 1.9 : 2.2); F.bit(rail, u - s / 2, y, .08, band ? .1 : .5, 2.3, .16); }
			F.bit(rail, 0, y - 1.35, .12, L + .1, .5, .3); }
		F.bit(rail, 0, h + .5, .14, L + .3, .5, .36);
		if (!F.front) return;
		F.bit(NEON[c], 0, h + .5, .36, L, .09, .09); for (const e of [-1, 1]) F.bit(NEON[c], e * (L / 2 - .1), (h + G) / 2, .3, .08, h - G, .08);
		const m = Math.max(1, Math.round(L / 6)), q = L / m;
		for (let i = 0; i < m; i++) { const u = -L / 2 + (i + .5) * q; F.card(glassM, u, 1.85, .05, q - .5, 3); for (const v of [-.5, 0, .5]) F.bit(rail, u + v * (q - .5), 1.85, .09, .12, 3.1, .14); F.bit(rail, u, .25, .1, q, .45, .18); name(F, u, 3.95, Math.min(5, q * .8)); lamp(F, u, i % 2 ? c : c2, 1); }
		F.bit(rail, 0, 3.45, .6, L, .16, 1.2); F.bit(NEON[c2], 0, 3.36, 1.18, L, .06, .06);
		const many = Math.max(1, Math.floor(L / 8)); for (let i = 0; i < many; i++) { const b = pick(blades), hh = b.n * .8 + .4, u = -L / 2 + (i + .85) * L / many; blade(F, b, u, Math.min(h - hh / 2 + .8, 4.6 + hh / 2 + R() * 2), hh); lamp(F, u, b.c, .8, 6); }
	});
	return h;
}

// The skyline: pale beachfront blocks, a slab for every floor, stepping in near the top, with a crown of light
const white = mat(0xb9b2c4), core = new THREE.MeshStandardMaterial({ color: 0x141a30, roughness: .25, metalness: .5 });
function highrise(x0, x1, z0, z1, floors) {
	const f = Math.round(floors * .62), H = 3.5, h = f * H, c = pick(['pink', 'cyan', 'violet', 'pink', 'amber']), from = Math.floor(f * .72); solid(x0, x1, z0, z1, h);
	for (const [a, b, inset] of [[0, from, 0], [from, f, 3]]) {
		const X0 = x0 + inset, X1 = x1 - inset, Z0 = z0 + inset, Z1 = z1 - inset, w = X1 - X0, d = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, tall = (b - a) * H;
		inst('core', unit, core, cx, a * H + tall / 2, cz, 0, w - 1.6, tall, d - 1.6);
		for (let k = a + 1; k <= b; k++) inst('slab', unit, white, cx, k * H, cz, 0, w, .42, d);
		for (const s of [-1, 1]) for (const e of [-1, 1]) inst('slab', unit, white, cx + s * (w / 2 - .5), a * H + tall / 2, cz + e * (d / 2 - .5), 0, 1, tall, 1);
		faces([X0 + .75, X1 - .75, Z0 + .75, Z1 - .75], '', (F) => { const n = Math.floor(F.len / 3.4), s = F.len / n; for (let k = a; k < b; k++) for (let i = 0; i < n; i++) if (R() < .42) F.card(pick(R() < .85 ? HOME : OFFICE), -F.len / 2 + (i + .5) * s, k * H + 1.85, .06, s - .5, 2.3); });
		faces([X0, X1, Z0, Z1], '', (F) => F.bit(NEON[c], 0, b * H + .1, .06, F.len, .28, .12));
	}
	inst('slab', unit, white, (x0 + x1) / 2, h + 3, (z0 + z1) / 2, 0, 1.2, 6, (z1 - z0) * .4); inst('u' + NEON[c].uuid, unit, NEON[c], (x0 + x1) / 2, h + 6.1, (z0 + z1) / 2, 0, 1.3, .3, (z1 - z0) * .4 + .1);
	return h;
}

// What the shops you can rob wear, so they belong to the same street. Everything hangs on `on`, which lifts away with the roof.
// Drawn facing +Z: w wide, its face at z, h to the top of the wall
export function dress(on, w, h, z, a = 'pink', b = 'cyan') {
	const add = (m, sx, sy, sz, x, y, zz) => { const o = new THREE.Mesh(unit, m); o.scale.set(sx, sy, sz); o.position.set(x, y, zz); on.add(o); if (Math.min(sx, sy, sz) > .2) hung.push(o); };
	add(NEON[a], w + .1, .09, .09, 0, h + .12, z + .08); add(NEON[b], w + .1, .07, .07, 0, h - 1.75, z + .1);
	for (const s of [-1, 1]) { add(cream, 1.5, 3, .5, s * (w / 2 - .7), h + .2, z - .1); add(cream, .8, 4.6, .6, s * (w / 2 - .7), h + .6, z - .05); add(NEON[a], .08, 4.4, .08, s * (w / 2 - .7), h + .6, z + .3); }
}
const cream = new THREE.MeshStandardMaterial({ color: 0xe9dccb, roughness: .7 });

// Palms along the kerb, for the coast. Real fronds: a rib with leaflets down both sides, live ones up top, dead ones hanging under them
const own = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function crown(seed) {
	const r = own(seed), P = [], C = [], A = new THREE.Vector3(), B = new THREE.Vector3(), L = new THREE.Vector3(), T = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3();
	const tri = (a, b, c, k) => { P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); C.push(...k[0], ...k[1], ...k[2]); };
	const frond = (yaw, rise, droop, long, dead) => {
		const at = (t, o) => { const out = .10 + long * t * (1 - .12 * t); return o.set(Math.sin(yaw) * out, rise * t - droop * t * t, Math.cos(yaw) * out); }, n = dead ? 11 : 19, warm = r() * .5;
		const tone = (k, tip) => dead ? [.30 * k, .20 * k, .10 * k] : [(.075 + .10 * tip + .05 * warm) * k, (.185 + .10 * tip) * k, (.050 + .015 * tip) * k];
		S.set(Math.cos(yaw), 0, -Math.sin(yaw));
		for (let i = 0; i < 6; i++) { at(i / 6, A); at((i + 1) / 6, B); const w = .035 * (1 - i / 7), a = A.clone().addScaledVector(S, w), b = A.clone().addScaledVector(S, -w), c = tone(1.5, .5); tri(a, B.clone(), b, [c, c, c]); }
		for (let i = 1; i <= n; i++) for (const s of [-1, 1]) {
			const t = i / (n + .6), size = (dead ? .34 : .74) * Math.sin(Math.PI * Math.min(1, t * .80 + .16)) * (.88 + r() * .24); at(t, A); at(Math.min(1, t + .04), B); T.subVectors(B, A).normalize();
			// Leaflets sweep forward and hang from the rib, more toward the end
			L.copy(S).multiplyScalar(s).addScaledVector(T, .55 + t * .6).addScaledVector(Y, -.28 - t * .5 - r() * .16).normalize().multiplyScalar(size);
			const w = long * .030, a = A.clone().addScaledVector(T, -w), b = A.clone().addScaledVector(T, w), m = a.clone().add(b).multiplyScalar(.5).addScaledVector(L, .5).addScaledVector(Y, .05), e = A.clone().add(L), k = .62 + r() * .5, x = tone(k * .75, 0), y = tone(k, .4), z = tone(k * 1.15, 1);
			tri(a, b, m, [x, x, y]); tri(a, m, e, [x, y, z]); tri(m, b, e, [y, x, z]);
		}
	};
	for (let i = 0; i < 9; i++) frond(i * 2.4 + r() * .4, 1.75 + r() * .5, 1.7 + r() * .5, 2.1 + r() * .4);
	for (let i = 0; i < 9; i++) frond(i * 2.4 + 1 + r() * .4, .75 + r() * .4, 2.0 + r() * .5, 2.7 + r() * .4);
	for (let i = 0; i < 7; i++) frond(i * .9 + r() * .4, -.2, 1.5 + r() * .5, .95 + r() * .3, true);
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals();
	// Light them as one round head rather than a thousand flat blades
	const n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < n.count; i++) { A.fromBufferAttribute(n, i); if (A.y < 0) A.negate(); B.fromBufferAttribute(p, i).setY(p.getY(i) + 1.6).normalize(); A.lerp(B, .6).normalize(); n.setXYZ(i, A.x, A.y, A.z); }
	return g;
}
const BEND = .62;
function trunk() {
	// Old leaf scars all the way up: each ring flares, then steps in
	const rings = 30, around = 10, P = [], C = [], I = []; for (let i = 0; i <= rings * 2; i++) { const t = Math.floor(i / 2 + (i % 2 ? .5 : 0)) / rings, y = Math.min(1, t), w = (.115 + .075 * (1 - y) ** 3 + (y > .93 ? .05 : 0)) * (i % 2 ? 1.13 : .95), k = i % 2 ? .30 : .16; for (let j = 0; j <= around; j++) { const a = j / around * Math.PI * 2; P.push(Math.cos(a) * w + BEND * y * y, y, Math.sin(a) * w); C.push(k * 1.12, k * .92, k * .72); } }
	for (let i = 0; i < rings * 2; i++) for (let j = 0; j < around; j++) { const a = i * (around + 1) + j, b = a + around + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
	const g = new THREE.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
const crowns = [crown(11), crown(29), crown(53)], trunkG = trunk(), leafM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58, side: THREE.DoubleSide, envMapIntensity: .7 }), barkM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
leafM.onBeforeCompile = (h) => {
	Object.assign(h.uniforms, { uTime: shared.uTime });
	h.vertexShader = 'uniform float uTime;\n' + h.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
		float away=length(position.xz),beat=uTime*1.5+instanceMatrix[3].x*.7+instanceMatrix[3].z*.4;transformed.y+=sin(beat+position.x*1.3+position.z*1.7)*.055*away;transformed.x+=sin(beat*.7+position.y)*.035*away;`);
	// Both faces take the light the same way
	h.fragmentShader = h.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
		// A lamp a metre away turns green leaves into limeade. Real ones go olive
		.replace('#include <opaque_fragment>', 'outgoingLight/=1.+1.5*max(outgoingLight.r,outgoingLight.g);outgoingLight=mix(vec3(dot(outgoingLight,vec3(.3,.59,.11))),outgoingLight,.66);\n#include <opaque_fragment>');
}; leafM.customProgramCacheKey = () => 'frond';
export function palm(x, z) {
	const h = rng(6.2, 8.4), lean = rng(-.25, .25), turn = lean * 12 + x, i = Math.abs(Math.floor(h * 97)) % 3; inst('trunk', trunkG, barkM, x, .1, z, turn, 1, h, 1);
	inst('crown' + i, crowns[i], leafM, x + Math.cos(turn) * BEND, h + .05, z - Math.sin(turn) * BEND, turn * 3, 1, 1, 1); K.trunks.push([x, z, .5, .5]); knob(x, h / 2, z, 0, .34, h, .34);
}

export const TOWNS = { sunset, hard, neon };
export function makeTown(which) { const f = TOWNS[which]; return (x0, x1, z0, z1, floors, style, o = {}) => floors > 8 && which === 'sunset' ? highrise(x0, x1, z0, z1, floors) : floors > 8 || o.plain && which !== 'hard' && Math.abs((x0 + x1) / 2) > 110 ? K.building(x0, x1, z0, z1, floors, style, o) : f(x0, x1, z0, z1, floors, o); }
