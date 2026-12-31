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
		each({ len, ry, side, front: street.includes(side), at, bit: (m, u, y, out, sx, sy, sz) => inst('u' + m.uuid, unit, m, ...at(u, out, y), ry, sx, sy, sz), card: (m, u, y, out, sx, sy) => inst('p' + m.uuid, pane, m, ...at(u, out, y), ry, sx, sy) });
	}
}
const lamp = (F, u, c, power = .8, r = 7) => { const [x, , z] = F.at(u, 2.4, 0); K.lights.push({ x, z, r, color: RGB[c] ?? c, power }); };
const name = (F, u, y, w) => K.signs.push({ pos: new THREE.Vector3(...F.at(u, .5, y)), yaw: F.ry, w, h: w * .25, pick: Math.floor(R() * 16), base: new THREE.Vector3(), tall: .01 });
const solid = (x0, x1, z0, z1, h) => K.boxes.push(new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, h, z1)));
// Up top. Tidy: a couple of big plain things, not a scrapyard
function roof(x0, x1, z0, z1, h, floor, lip, n = 2) {
	const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
	box(w - .5, .1, d - .5, floor, cx, h + .06, cz);
	for (const [a, b, c, e] of [[cx, z0 + .16, w, .32], [cx, z1 - .16, w, .32], [x0 + .16, cz, .32, d], [x1 - .16, cz, .32, d]]) box(c, .72, e, lip, a, h + .36, b);
	for (let i = 0; i < n; i++) { const q = rng(1.3, 2.1), a = rng(x0 + 2.4, x1 - 2.4), b = rng(z0 + 2.4, z1 - 2.4); box(q * 1.5, q * .7, q, metalM, a, h + .1 + q * .35, b); box(q * 1.2, .06, q * .7, darkM, a, h + .13 + q * .7, b); }
}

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
		for (let i = 0; i < n; i++) { const u = -L / 2 + (i + .5) * s; F.card(glassM, u, 1.85, .05, s - .9, 2.8); for (const v of [-.5, -.18, .18, .5]) F.bit(metalM, u + v * (s - .9), 1.85, .08, .08, 2.8, .1); F.bit(W, u, .3, .1, s - .9, .5, .14); name(F, u, 4.02, Math.min(4.6, s * .62)); lamp(F, u, i % 2 ? c : 'white', .5); }
		F.bit(trim, 0, 3.42, .95, L - .3, .2, 1.9); F.bit(NEON[c], 0, 3.42, 1.93, L - .3, .07, .07); F.bit(NEON.white, 0, 3.3, .8, L * .8, .03, .16);
		if (deco && L > 9) {   // the stepped tower over the door
			for (const [w, up, out] of [[3.2, .9, .2], [2.2, 1.9, .34], [1.1, 3.1, .5]]) F.bit(trim, 0, (h + up + 3.5) / 2, out / 2, w, h + up - 3.5, out);
			for (const v of [-.62, .62]) F.bit(NEON[c], v, (h + 3 + 4.6) / 2, .4, .06, h + 3 - 4.6, .06);
		} else { const b = pick(blades), hh = b.n * .72 + .35, y = Math.max(3.9 + hh / 2, h + .6 - hh * .2), u = L * .5 - 1.2; blade(F, b, u, y, hh); lamp(F, u, b.c, .7, 6); }
	});
	return h;
}
function blade(F, b, u, y, hh) { const w = .96, [x, , z] = F.at(u, .3 + w / 2, 0); box(...(Math.abs(Math.sin(F.ry)) > .5 ? [w, hh, .2] : [.2, hh, w]), darkM, x, y, z); for (const s of [-1, 1]) { const [px, , pz] = F.at(u + s * .115, .3 + w / 2, 0); inst('bl' + b.m.uuid, pane, b.m, px, y, pz, F.ry + s * Math.PI / 2, w, hh); } }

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
	const add = (m, sx, sy, sz, x, y, zz) => { const o = new THREE.Mesh(unit, m); o.scale.set(sx, sy, sz); o.position.set(x, y, zz); on.add(o); };
	add(NEON[a], w + .1, .09, .09, 0, h + .12, z + .08); add(NEON[b], w + .1, .07, .07, 0, h - 1.75, z + .1);
	for (const s of [-1, 1]) { add(cream, 1.5, 3, .5, s * (w / 2 - .7), h + .2, z - .1); add(cream, .8, 4.6, .6, s * (w / 2 - .7), h + .6, z - .05); add(NEON[a], .08, 4.4, .08, s * (w / 2 - .7), h + .6, z + .3); }
}
const cream = new THREE.MeshStandardMaterial({ color: 0xe9dccb, roughness: .7 });

// Palms along the kerb, for the coast
const palmG = Array.from({ length: 13 }, (_, i) => {
	const long = i % 3 ? 3 : 2.3, g = new THREE.PlaneGeometry(1, 1, 2, 7), p = g.attributes.position, up = i % 3 ? .75 : 1.5;
	for (let k = 0; k < p.count; k++) { const t = p.getY(k) + .5, x = p.getX(k) * 2, w = .52 * Math.sin(Math.PI * Math.min(1, t * .86 + .1)); p.setXYZ(k, x * w * .5, up * t - 2.3 * t * t - Math.abs(x) * .16, .12 + long * t * (1 - .16 * t)); }
	g.computeVertexNormals(); return g.rotateY(i * 2.4);
});
const leafM = new THREE.MeshStandardMaterial({ color: 0x2c5a34, roughness: .6, side: THREE.DoubleSide }), barkM = mat(0x7a6248);
export function palm(x, z) { const h = rng(6.2, 8.4), lean = rng(-.25, .25); for (let i = 0; i < 6; i++) inst('trunk', trunkG, barkM, x + lean * (i / 6) ** 2 * 3, h * (i + .5) / 6, z, i, 1.25 - i * .09, h / 6 + .05, 1.25 - i * .09); palmG.forEach((g, i) => inst('palm' + i, g, leafM, x + lean * 3, h + .1, z, x, 1, 1, 1)); K.trunks.push([x, z, .5, .5]); }
const trunkG = new THREE.CylinderGeometry(.13, .15, 1, 9);

export const TOWNS = { sunset, hard, neon };
export function makeTown(which) { const f = TOWNS[which]; return (x0, x1, z0, z1, floors, style, o = {}) => floors > 8 && which === 'sunset' ? highrise(x0, x1, z0, z1, floors) : floors > 8 || o.plain && which !== 'hard' && Math.abs((x0 + x1) / 2) > 110 ? K.building(x0, x1, z0, z1, floors, style, o) : f(x0, x1, z0, z1, floors, o); }
