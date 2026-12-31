// The heavy end of the police: a helicopter and a SWAT truck. Built here rather than loaded, so they cost nothing to fetch.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const NAVY = 0x15265a, WHITE = 0xe9ecee, DARK = 0x14161c, STEEL = 0x8d959c, GOLD = 0xd8a63a;
const C = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z);

// Gathers pieces by material, then turns each lot into one mesh
function bench(into, mats) {
	const lots = {};
	const add = (lot, geo, hex, at) => {
		const g = geo.index ? geo.toNonIndexed() : geo; if (at) g.applyMatrix4(at.isMatrix4 ? at : new THREE.Matrix4().makeTranslation(...at));
		if (hex !== undefined) { C.set(hex); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
		for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
		(lots[lot] ??= []).push(g);
	};
	const tube = (lot, pts, r, hex, n = 14) => add(lot, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, 7), hex);
	const box = (lot, x, y, z, w, h, d, hex, rx = 0, ry = 0, rz = 0) => add(lot, new THREE.BoxGeometry(w, h, d), hex, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
	const finish = () => { for (const [k, l] of Object.entries(lots)) { const m = new THREE.Mesh(mergeGeometries(l), mats[k]); m.castShadow = !mats[k].transparent; m.receiveShadow = true; into.add(m); } };
	return { add, tube, box, finish };
}
const paint = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .25, envMapIntensity: 1.3 }), trim = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .5 });
const glass = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, metalness: .75, envMapIntensity: 2.2, emissive: 0x123f4a, emissiveIntensity: .8 }), lamp = () => new THREE.MeshBasicMaterial({ vertexColors: true });

function lettering(text, w, h, font, colour = '#fff') {
	const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = colour; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, c.height / 2 + 4, 500);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { geo: new THREE.PlaneGeometry(w, h), mat: new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }) };
}
const letter = (into, L, x, y, z, ry) => { const m = new THREE.Mesh(L.geo, L.mat); m.position.set(x, y, z); m.rotation.y = ry; into.add(m); return m; };

// Nose toward +z. Returns what needs to move
export function helicopter(air) {
	const b = bench(air, { paint: paint(), trim: trim(), glass: glass(), lamp: lamp() });
	// The hull: ovals strung along its length. [z, middle, half width, up, down]
	const hull = [[2.42, -.34, .04, .04, .04], [2.30, -.33, .34, .24, .22], [2.02, -.28, .60, .50, .40], [1.60, -.18, .78, .78, .54], [1.10, -.08, .88, .93, .64], [.45, -.02, .92, .98, .70], [-.30, 0, .90, .96, .68], [-1.0, .06, .78, .84, .56], [-1.6, .18, .52, .56, .38], [-2.1, .28, .30, .32, .24], [-3.2, .36, .20, .21, .18], [-4.6, .46, .13, .14, .12], [-5.0, .49, .05, .05, .05]], N = 28;
	const ring = ([z, y, w, u, d]) => Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (v) => Math.sign(v) * Math.abs(v) ** .82; return V(q(c) * w, y + q(s) * (s > 0 ? u : d), z); });
	const R = hull.map(ring), skin = { paint: [[], []], glass: [[], []] };
	for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < 3; k++) for (let j = 0; j < N; j++) {
		// Each strip cut in three, so the windows and the stripe have clean edges
		const at = (t, n) => R[i][n % N].clone().lerp(R[i + 1][n % N], t), p = [at(k / 3, j), at((k + 1) / 3, j), at((k + 1) / 3, j + 1), at(k / 3, j + 1)], m = p.reduce((a, q) => a.add(q), V(0, 0, 0)).multiplyScalar(.25), up = Math.sin((j + .5) / N * Math.PI * 2), side = Math.abs(Math.cos((j + .5) / N * Math.PI * 2));
		const pane = m.z > 1.02 && m.z < 2.12 && up > -.05 && up < .93 && side > .14 || m.z > 1.75 && m.z < 2.25 && up < -.35 && up > -.8 || (m.z > .15 && m.z < .85 || m.z > -.75 && m.z < -.05) && up > .12 && up < .72;
		const [pos, col] = skin[pane ? 'glass' : 'paint']; C.set(pane ? 0x2a5a6c : up > -.12 || m.z < -4.3 ? up > -.12 && up < .03 ? GOLD : m.z < -3.9 ? NAVY : WHITE : NAVY);
		for (const q of [p[0], p[2], p[1], p[0], p[3], p[2]]) { pos.push(q.x, q.y, q.z); col.push(C.r, C.g, C.b); }
	}
	for (const [k, [pos, col]] of Object.entries(skin)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
		// Smooth all round: point every normal out from the spine
		const n = new Float32Array(pos.length); for (let i = 0; i < pos.length; i += 3) { const z = pos[i + 2]; let h = 0; while (h < hull.length - 2 && hull[h + 1][0] > z) h++; const a = hull[h], c = hull[h + 1], t = (z - a[0]) / (c[0] - a[0]), y = a[1] + (c[1] - a[1]) * t, w = a[2] + (c[2] - a[2]) * t, slope = (c[2] - a[2]) / (a[0] - c[0]), v = V(pos[i] / Math.max(w, .05), (pos[i + 1] - y) / Math.max(w, .05), 0).normalize(); v.z = THREE.MathUtils.clamp(slope, -1.6, 1.6); v.normalize(); n.set([v.x, v.y, v.z], i); }
		g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); b.add(k, g); }
	// Engine and mast
	b.add('paint', new THREE.SphereGeometry(1, 20, 12).scale(.44, .34, 1.15), NAVY, [0, 1.02, -.35]); b.add('trim', new THREE.CylinderGeometry(.09, .13, .62, 12), STEEL, [0, 1.42, -.1]); b.add('trim', new THREE.CylinderGeometry(.21, .24, .12, 14), DARK, [0, 1.62, -.1]);
	for (const s of [-1, 1]) { b.tube('trim', [[.22 * s, 1.08, -.9], [.34 * s, 1.2, -1.2], [.46 * s, 1.34, -1.36]], .1, DARK, 8); b.box('trim', .4 * s, 1.02, .1, .05, .26, .5, DARK); }
	// Skids
	for (const s of [-1, 1]) { b.tube('trim', [[.98 * s, -1.02, 2.0], [1.02 * s, -1.24, 1.72], [1.02 * s, -1.26, .8], [1.02 * s, -1.26, -1.5]], .05, STEEL, 18); for (const z of [.95, -.72]) b.tube('trim', [[.3 * s, -.62, z], [.72 * s, -.78, z], [1.02 * s, -1.25, z]], .042, STEEL, 8); b.box('trim', .98 * s, -.80, .1, .22, .035, 1.5, DARK);
		// Fins, tail and its little wings
		b.box('paint', .52 * s, .42, -3.75, .92, .05, .42, WHITE); b.box('paint', .98 * s, .46, -3.78, .05, .42, .5, NAVY); }
	b.box('paint', 0, 1.02, -4.86, .07, 1.35, .52, NAVY, -.42); b.box('paint', 0, 1.42, -5.06, .075, .3, .5, GOLD, -.42); b.box('paint', 0, .12, -4.72, .06, .6, .36, NAVY, .45);
	// The searchlight, a camera ball, and a winch nobody's used
	b.add('trim', new THREE.SphereGeometry(.2, 14, 10), DARK, [0, -.86, 1.35]); b.add('trim', new THREE.CylinderGeometry(.24, .2, .34, 16).rotateX(.5), DARK, [.55, -.92, .85]); b.add('lamp', new THREE.CircleGeometry(.21, 16).rotateX(Math.PI / 2 + .5), 0xfff4cf, [.55, -1.08, .94]);
	b.finish();
	for (const [L, y, z, w] of [[lettering('POLICE', 1.55, .42, '900 italic 128px "Arial Black", Arial', '#101d40'), .40, -1.02, 0], [lettering('AIR 1', .62, .2, '900 120px Arial', '#101d40'), .44, -3.0, 1]]) for (const s of [-1, 1]) letter(air, L, s * (w ? .215 : .80), y, z, s * Math.PI / 2 + (w ? 0 : -s * -.16));
	const rotor = new THREE.Group(); air.add(rotor); rotor.position.set(0, 1.66, -.1);
	const r = bench(rotor, { trim: trim() }); for (const k of [0, 1]) { r.box('trim', 0, .02, 0, 9.4, .035, .27, 0x23262e, 0, k * Math.PI / 2); for (const s of [-1, 1]) r.box('trim', ...(k ? [0, .022, s * 4.45] : [s * 4.45, .022, 0]), .5, .038, .275, 0xd8a63a, 0, k * Math.PI / 2); } r.add('trim', new THREE.SphereGeometry(.17, 12, 8), STEEL); r.finish();
	// What spinning blades leave in the air
	const disc = (R1, a) => new THREE.Mesh(new THREE.RingGeometry(R1 * .12, R1, 48), new THREE.MeshBasicMaterial({ color: 0xbfc8dc, transparent: true, opacity: a, depthWrite: false, side: THREE.DoubleSide })), blur = disc(4.7, .07); blur.rotation.x = -Math.PI / 2; blur.position.y = .03; rotor.add(blur);
	const tail = new THREE.Group(); air.add(tail); tail.position.set(.17, .56, -4.84); const t = bench(tail, { trim: trim() }); for (const k of [0, 1]) t.box('trim', 0, 0, 0, .03, k ? 1.5 : .1, k ? .1 : 1.5, 0x2a2e38); t.finish(); const wash = disc(.76, .12); wash.rotation.y = Math.PI / 2; tail.add(wash);
	const light = (hex, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.075, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(3) })); m.position.set(x, y, z); air.add(m); return m; };
	const lights = [light(0xff2020, .98, .72, -3.78), light(0x20ff60, -.98, .72, -3.78), light(0xffffff, 0, 1.72, -5.2), light(0xff2020, 0, -.78, -.2)];
	return { rotor, tail, lights };
}

// Lying along x, cab at -x, as the roadblock wants it
export function swat(van) {
	const b = bench(van, { paint: paint(), trim: trim(), glass: glass(), lamp: lamp() }), W = 2.26;
	const side = (pts, w, hex, lot = 'paint', bevel = .06) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 }); b.add(lot, g, hex, [0, 0, -w / 2 + bevel]); };
	side([[2.92, .62], [2.92, 2.38], [-1.5, 2.38], [-2.0, 2.20], [-2.42, 1.52], [-2.92, 1.36], [-2.92, .62]], W, NAVY);
	side([[2.96, .56], [2.96, .86], [-2.96, .86], [-2.96, .56]], W + .06, DARK, 'trim', .04); side([[2.7, 2.38], [2.7, 2.47], [-1.3, 2.47], [-1.44, 2.38]], W - .4, 0x1a2a52, 'paint', .03);
	// A white band with a gold line, the length of it
	for (const s of [-1, 1]) { b.box('paint', .72, 1.62, s * (W / 2 + .002), 4.36, .74, .012, WHITE); b.box('paint', .72, 1.20, s * (W / 2 + .003), 4.36, .05, .014, GOLD);
		for (const x of [1.0, 2.1]) { b.box('glass', x, 2.14, s * (W / 2 + .004), .7, .2, .02, 0x2a5a6c); b.box('trim', x, 2.14, s * (W / 2 + .012), .72, .02, .02, STEEL); }
		b.add('glass', new THREE.ExtrudeGeometry(new THREE.Shape([[-1.5, 1.5], [-1.5, 2.14], [-1.86, 2.10], [-2.24, 1.5]].map((p) => new THREE.Vector2(...p))), { depth: .02, bevelEnabled: false }), 0x2a5a6c, [0, 0, s * (W / 2 + .003) - .01]);
		b.box('trim', -1.42, 1.4, s * (W / 2 + .02), .2, .04, .05, STEEL); b.box('trim', -2.05, 1.72, s * (W / 2 + .16), .08, .34, .22, DARK); b.box('trim', .2, .48, s * (W / 2 - .02), 2.1, .07, .26, DARK);
		for (const x of [-1.95, 1.85]) { const at = (z) => new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, .50, s * z); b.add('trim', new THREE.CylinderGeometry(.62, .62, .06, 24), 0x07080b, at(W / 2 - .01)); b.add('trim', new THREE.CylinderGeometry(.50, .50, .32, 24), 0x0b0c0f, at(W / 2 - .06)); b.add('trim', new THREE.CylinderGeometry(.27, .29, .34, 16), STEEL, at(W / 2 - .05)); b.add('trim', new THREE.CylinderGeometry(.09, .09, .38, 8), DARK, at(W / 2 - .05)); }
		b.add('lamp', new THREE.CircleGeometry(.13, 16).rotateY(-Math.PI / 2), 0xfff0c4, [-2.995, 1.06, s * .82]); b.box('lamp', 2.99, 1.05, s * .92, .02, .22, .12, 0xc81a14); b.box('lamp', -2.985, .84, s * .84, .02, .08, .26, 0xff8a20); }
	b.box('glass', -2.285, 1.905, 0, .03, .70, W - .34, 0x2a5a6c, 0, 0, -.56); b.box('trim', -2.30, 1.915, 0, .03, .72, .05, DARK, 0, 0, -.56);
	b.box('trim', -3.0, 1.06, 0, .03, .3, 1.2, DARK); for (let i = 0; i < 5; i++) b.box('trim', -3.02, .95 + i * .055, 0, .02, .018, 1.16, STEEL);
	// Ram bar, rear doors, hatch and aerial
	for (const y of [.72, 1.12]) b.tube('trim', [[-3.02, y, -1.02], [-3.24, y, -.7], [-3.26, y, 0], [-3.24, y, .7], [-3.02, y, 1.02]], .045, DARK); for (const z of [-.62, .62]) b.box('trim', -3.24, .92, z, .07, .5, .07, DARK);
	b.box('trim', 2.99, 1.55, 0, .02, 1.5, .03, DARK); for (const z of [-.5, .5]) b.box('glass', 2.995, 1.95, z, .02, .3, .5, 0x2a5a6c); b.box('trim', 3.12, .56, 0, .3, .08, 1.9, STEEL);
	b.add('trim', new THREE.CylinderGeometry(.36, .4, .12, 18), DARK, [1.2, 2.53, 0]); b.tube('trim', [[2.4, 2.4, -.8], [2.42, 3.0, -.8], [2.5, 3.5, -.8]], .012, DARK, 6); b.box('trim', -1.08, 2.53, 0, .42, .06, 1.9, DARK);
	b.finish();
	const L = lettering('S.W.A.T.', 2.5, .62, '900 italic 118px "Arial Black", Arial', '#101d40'); for (const s of [-1, 1]) letter(van, L, .8, 1.62, s * (W / 2 + .012), s > 0 ? 0 : Math.PI);
	const flash = [[-.62, 0xff1f1a], [.62, 0x2a5cff]].map(([z, hex]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.3, .17, .72), new THREE.MeshBasicMaterial({ color: hex })); m.position.set(-1.08, 2.64, z); m.userData.hex = hex; van.add(m); return m; });
	return { flash };
}

// Light through wet air: bright along the edges of the cone you look through, gone by the ground
export const beamM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
	vertexShader: 'varying float h;varying vec3 n,v;void main(){h=uv.y;n=normalize(mat3(modelMatrix)*vec3(normal.x,0.,normal.z));vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
	fragmentShader: 'varying float h;varying vec3 n,v;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(vec3(1.,.95,.78)*f*(.05+.30*h*h),1.);}' });
export const spotM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
	fragmentShader: 'varying vec2 u;void main(){float r=length(u);gl_FragColor=vec4(vec3(1.,.95,.78)*(smoothstep(1.,.72,r)*.20+smoothstep(.95,.85,r)*smoothstep(.72,.88,r)*.08),1.);}' });
