import { basis, tilt, yawHead, swing } from './motion.js';
// The body everyone shares: fifteen points joined by bones. A walk, a tumble and getting back up all come down to
// moving those points, so anyone can go from one to another at any moment without a jump. The skin is stretched over
// the bones on the graphics card, and each kind of outfit is drawn in one go.
import * as THREE from 'three';
import { asset } from './phone.js';
import { shared, NOISE, TOGETHER } from '../materials.js';
import { FACES, FACE_GLSL } from './faces.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const HEAD = 0, NECK = 1, SHL = 2, SHR = 3, ELL = 4, ELR = 5, HAL = 6, HAR = 7, HIL = 8, HIR = 9, KNL = 10, KNR = 11, FOL = 12, FOR = 13, WAIST = 14, POINTS = 15;
// Where each point sits on someone standing still, facing +Z. Left is +X.
export const REST = [[0, 1.70, 0], [0, 1.50, 0], [.185, 1.42, 0], [-.185, 1.42, 0], [.197, 1.14, 0], [-.197, 1.14, 0], [.205, .87, 0], [-.205, .87, 0], [.095, .92, 0], [-.095, .92, 0], [.10, .50, 0], [-.10, .50, 0], [.10, .08, 0], [-.10, .08, 0], [0, 1.16, 0]];
// Bones: hips, chest, head, upper arms, forearms, thighs, shins, feet, and whatever they're holding up
const B = { HIPS: 0, CHEST: 1, HEAD: 2, UAL: 3, UAR: 4, FAL: 5, FAR: 6, THL: 7, THR: 8, SHL: 9, SHR: 10, FTL: 11, FTR: 12, HELD: 13 }, BONES = 14, INFO = 6, WIDE = INFO + BONES * 3;
const PIVOT = [[0, .92, 0], [0, 1.42, 0], REST[NECK], REST[SHL], REST[SHR], REST[ELL], REST[ELR], REST[HIL], REST[HIR], REST[KNL], REST[KNR], REST[FOL], REST[FOR], REST[HAR]];

// ---- Shapes
const TOP = 0, LEGS = 1, SKIN = 2, HAIR = 3, SHOE = 4, INNER = 5, WHITE = 6, DARK = 7, LIP = 8, BROLLY = 9, GOLD = 10, NAVY = 11, PHOTO = 12;
// Things only some people have, each a yes or no
export const HAS = { short: 1, long: 2, bun: 3, cap: 4, beanie: 5, brim: 6, bald: 7, tie: 8, phone: 9, bag: 10, brolly: 11, case: 12, beard: 13, glasses: 14, mask: 15, police: 16, tash: 17, face: 18, bracelet: 19 };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// only: just these add-ons, by their HAS number, for the detailed people who bring their own body
function body(kind, only) {
	const out = [], coat = kind === 'coat', hood = kind === 'hoodie', dog = kind === 'hotdog', cop = kind === 'cop';
	// on: which bone, or a function giving [bone, second bone, how much of the second]. fat: how much it swells on a big person
	const add = (geo, slot, on, { has = 0, fat = 0 } = {}) => {
		if (only && !only.includes(has)) return;
		const n = geo.attributes.position.count, p = geo.attributes.position, bone = new Float32Array(n * 3), part = new Float32Array(n * 3);
		for (let i = 0; i < n; i++) {
			const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
			bone.set(typeof on === 'function' ? on(x, y, z) : [on, on, 0], i * 3);
			part.set([slot, has, typeof fat === 'function' ? fat(x, y, z) : fat], i * 3);
		}
		geo.deleteAttribute('uv');
		geo.setAttribute('bone', new THREE.BufferAttribute(bone, 3)); geo.setAttribute('part', new THREE.BufferAttribute(part, 3));
		out.push(geo);
	};
	// Round enough from where the camera sits, and no rounder
	const few = (n) => Math.max(5, Math.round(n * .62));
	const lathe = (pts, sx = 1, sz = 1, seg = 14, x = 0, z = 0) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, .0005), y)), few(seg) + 1).scale(sx, 1, sz).translate(x, 0, z);
	const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 12, b = 9) => new THREE.SphereGeometry(r, few(a), Math.max(4, Math.round(b * .62))).scale(sx, sy, sz).translate(x, y, z);
	const block = (w, h, d, x, y, z, rx = 0, rz = 0) => new THREE.BoxGeometry(w, h, d, 1, h > .2 ? 4 : 1, 1).rotateX(rx).rotateZ(rz).translate(x, y, z);
	const spine = (x, y) => [B.HIPS, B.CHEST, ss(.94, 1.26, y)], belly = (x, y, z) => ss(.8, 1.0, y) * ss(1.42, 1.18, y) * (1.1 + (z > 0 ? 1.4 : .2) * Math.abs(z) / .13);

	// A curved oval in front of the face, for somebody's photo
	{
		const g = new THREE.PlaneGeometry(1, 1, 10, 10), p = g.attributes.position;
		for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2.86, y = 1.7155 + p.getY(i) * .265, w = Math.max(.45, Math.pow(Math.max(0, 1 - Math.abs(p.getY(i) * 2) ** 2.8), 1 / 2.8)); p.setXYZ(i, Math.sin(a) * .1045 * w, y, Math.cos(a) * .127 * (.35 + .65 * w) + (dog ? .215 : 0)); }
		g.computeVertexNormals(); add(g, PHOTO, dog ? spine : B.HEAD, { has: HAS.face });
	}
	if (dog) {
		// Somebody's nephew, dressed as lunch
		const bun = (s) => { const g = new THREE.CapsuleGeometry(.23, 1.02, 7, 16).scale(.78, 1, 1.15).translate(s * .17, 1.33, -.03); return g; };
		for (const s of [-1, 1]) add(bun(s), TOP, spine);
		add(new THREE.CapsuleGeometry(.155, 1.36, 8, 16).translate(0, 1.36, .15), INNER, spine);
		const zig = []; for (let i = 0; i <= 13; i++) zig.push(new THREE.Vector3((i % 2 ? 1 : -1) * .07, .74 + i * .1, .305 - (i > 7 && i < 10 ? .02 : 0)));
		add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zig), 40, .022, 5), HAIR, spine);
		add(ball(.10, 0, 1.70, .235, .95, 1.1, .75), SKIN, spine);
		for (const s of [-1, 1]) { add(ball(.02, s * .036, 1.725, .305), WHITE, spine); add(ball(.011, s * .036, 1.725, .322), DARK, spine); }
		add(ball(.026, 0, 1.655, .30, 1.2, .5, .6), LIP, spine);
	} else {
		if (coat) {
			// Long coat: the skirt swings with the knees
			const skirt = (x, y) => y > .95 ? spine(x, y) : [B.HIPS, x > 0 ? B.THL : B.THR, ss(.96, .5, y) * .8 * ss(0, .09, Math.abs(x))];
			add(lathe([[.001, .545], [.235, .55], [.245, .57], [.225, .72], [.198, .92], [.172, 1.08], [.182, 1.2], [.2, 1.32], [.19, 1.41], [.12, 1.475], [.065, 1.5]], 1, .72, 20), TOP, skirt, { fat: belly });
			add(lathe([[.186, 1.03], [.19, 1.05], [.186, 1.09]], 1, .72, 18), DARK, spine, { fat: belly });
			add(block(.012, .82, .02, .0, 1.0, .142, -.06), DARK, skirt, { fat: belly });
		} else {
			add(lathe([[.17, .815], [.196, .825], [.2, .88], [.19, .98], [.188, 1.08], [.206, 1.22], [.212, 1.33], [.196, 1.415], [.125, 1.478], [.065, 1.5]], 1, .68, 20), TOP, spine, { fat: belly });
			add(lathe([[.001, .79], [.1, .795], [.165, .84], [.176, .92], [.17, .97]], 1, .7, 16), LEGS, B.HIPS, { fat: belly });
			add(lathe([[.180, .862], [.186, .872], [.186, .9], [.180, .91]], 1, .7, 18), DARK, B.HIPS, { fat: belly });
		}
		// Shirt and lapels, collar, hood
		if (!hood && !cop) {
			add(block(.10, .30, .02, 0, 1.31, .137, .07), coat ? INNER : WHITE, spine, { fat: belly });
			for (const s of [-1, 1]) add(block(.052, .30, .016, s * .072, 1.315, .143, .07, s * .17), TOP, spine, { fat: belly });
			add(block(.034, .27, .012, 0, 1.30, .152, .07), kind==='crew'?INNER:LIP, spine, { has: HAS.tie, fat: belly });
		}
		if (cop) {
			add(block(.03, .27, .012, 0, 1.30, .146, .06), DARK, spine, { fat: belly }); add(ball(.024, .09, 1.35, .142, 1, 1.2, .4), GOLD, spine, { fat: belly });
			for (const [x, z, w] of [[-.17, .03, .06], [.17, .03, .06], [.09, .125, .05], [-.09, .125, .05]]) add(block(w, .10, .05, x, .86, z), DARK, B.HIPS, { fat: belly });
			add(block(.026, .30, .026, -.2, .74, -.02), DARK, B.HIPS);
		}
		if (hood) { add(ball(.125, 0, 1.475, -.085, 1.2, .62, .85), TOP, B.CHEST); add(block(.26, .13, .03, 0, 1.0, .132, -.04), TOP, spine, { fat: belly }); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.006, .006, .16, 5).translate(s * .035, 1.35, .15), WHITE, B.CHEST); }
		else add(new THREE.TorusGeometry(.078, .026, 5, 10).rotateX(Math.PI / 2 - .22).translate(0, 1.495, 0), cop ? NAVY : TOP, B.CHEST);
		// Neck and head, a touch larger than life so they read from up high
		const h = (g) => g.translate(0, -1.5, 0).scale(1.12, 1.1, 1.12).translate(0, 1.472, 0), face = (g, slot, o) => add(h(g), slot, B.HEAD, o);
		add(new THREE.CylinderGeometry(.052, .062, .13, 10).translate(0, 1.535, 0), SKIN, (x, y) => [B.CHEST, B.HEAD, ss(1.48, 1.59, y)]);
		face(lathe([[.001, 1.578], [.042, 1.584], [.067, 1.612], [.084, 1.66], [.093, 1.71], [.094, 1.752], [.084, 1.80], [.054, 1.838], [.001, 1.851]], .92, 1.08, 16), SKIN);
		face(ball(.034, 0, 1.612, .052, 1.05, .7, .8), SKIN); face(ball(.0165, 0, 1.692, .100, .85, 1.25, 1.1), SKIN);
		for (const s of [-1, 1]) {
			face(ball(.022, s * .088, 1.70, -.002, .5, 1.2, .9, 8, 6), SKIN);
			face(ball(.0165, s * .034, 1.722, .0845, 1.2, .95, .6, 9, 7), WHITE); face(ball(.0095, s * .034, 1.722, .0935, 1, 1, .6, 7, 6), DARK);
			face(block(.036, .0085, .012, s * .036, 1.749, .0885, 0, -s * .1), HAIR);
			face(new THREE.TorusGeometry(.024, .0035, 3, 9).translate(s * .036, 1.722, .101), DARK, { has: HAS.glasses });
		}
		face(ball(.023, 0, 1.643, .080, 1.2, .32, .5), LIP); face(block(.050, .014, .010, 0, 1.647, .108), WHITE);
		face(ball(.05, 0, 1.622, .050, 1.15, .72, .82), HAIR, { has: HAS.beard });
		face(ball(.03, 0, 1.660, .088, 1.45, .42, .55), HAIR, { has: HAS.tash });
		// Hair and hats. Seen from above, this is most of what tells people apart
		const cap = () => lathe([[.099, 1.725], [.104, 1.765], [.098, 1.81], [.07, 1.853], [.03, 1.872], [.001, 1.876]], .94, 1.1, 16, 0, -.012), back = (sy, y, z) => ball(.092, 0, y, z, .98, sy, .62);
		for (const has of [HAS.short, HAS.long, HAS.bun]) { face(cap(), HAIR, { has }); face(back(.85, 1.725, -.052), HAIR, { has }); face(ball(.05, .02, 1.838, .062, 1.4, .5, .9), HAIR, { has }); }
		face(lathe([[.001, 1.40], [.05, 1.41], [.085, 1.46], [.098, 1.58], [.102, 1.72], [.09, 1.80]], 1, .52, 14, 0, -.066), HAIR, { has: HAS.long });
		face(ball(.05, 0, 1.845, -.07), HAIR, { has: HAS.bun });
		face(lathe([[.097, 1.67], [.101, 1.70], [.099, 1.735], [.092, 1.75]], .95, 1.0, 14, 0, -.018), HAIR, { has: HAS.bald });
		face(lathe([[.100, 1.745], [.107, 1.752], [.106, 1.79], [.088, 1.845], [.045, 1.872], [.001, 1.878]], .97, 1.1, 16, 0, -.006), LIP, { has: HAS.cap }); face(new THREE.CylinderGeometry(.088, .092, .010, 16, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.35).rotateX(.12).translate(0, 1.758, .068), LIP, { has: HAS.cap });
		face(lathe([[.101, 1.70], [.111, 1.708], [.112, 1.75], [.105, 1.76], [.104, 1.80], [.08, 1.862], [.03, 1.89], [.001, 1.893]], .97, 1.09, 16, 0, -.008), LIP, { has: HAS.beanie });
		face(lathe([[.001, 1.752], [.185, 1.742], [.19, 1.752], [.112, 1.765], [.104, 1.80], [.094, 1.862], [.06, 1.876], [.001, 1.862]], .95, 1.12, 20), LIP, { has: HAS.brim }); face(lathe([[.113, 1.765], [.116, 1.77], [.110, 1.795]], .95, 1.12, 18), DARK, { has: HAS.brim });
		// Robbers' balaclava, with the eyes left open
		if (kind === 'crew') face(ball(.022, 0, 1.643, .103, 1.2, .4, .5), LIP);
		face(lathe([[.05, 1.55], [.075, 1.605], [.092, 1.655], [.099, 1.70], [.101, 1.755], [.092, 1.81], [.06, 1.85], [.001, 1.864]], .94, 1.12, 18), LIP, { has: HAS.mask }); face(ball(.05, 0, 1.722, .066, 1.45, .42, .82), SKIN, { has: HAS.mask });
		for (const s of [-1, 1]) { face(ball(.0185, s * .036, 1.722, .100, 1.15, .95, .6, 9, 7), WHITE, { has: HAS.mask }); face(ball(.0105, s * .036, 1.722, .111, 1, 1, .6, 7, 6), DARK, { has: HAS.mask }); }
		// Police cap: wide flat top, shiny peak
		face(lathe([[.101, 1.755], [.104, 1.79], [.142, 1.825], [.146, 1.838], [.12, 1.856], [.001, 1.862]], .97, 1.08, 20), NAVY, { has: HAS.police }); face(new THREE.CylinderGeometry(.085, .1, .012, 16, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.15).rotateX(.25).translate(0, 1.762, .062), DARK, { has: HAS.police }); face(ball(.018, 0, 1.808, .118, 1, 1.1, .4), GOLD, { has: HAS.police });
	}
	for (const s of [1, -1]) {
		const L = s > 0, U = L ? B.UAL : B.UAR, F = L ? B.FAL : B.FAR, T = L ? B.THL : B.THR, K = L ? B.SHL : B.SHR, X = L ? B.FTL : B.FTR;
		const arm = (x, y) => y > 1.26 ? [U, B.CHEST, ss(1.38, 1.5, y) * .45] : [U, F, ss(1.21, 1.07, y)];
		add(lathe([[.001, .893], [.05, .895], [.052, .93], [.055, 1.02], [.058, 1.12], [.061, 1.2], [.067, 1.32], [.070, 1.385], [.062, 1.435], [.036, 1.462], [.001, 1.468]], 1, 1.08, 12, s * .192), dog ? DARK : TOP, arm, { fat: .55 });
		if (!dog) add(lathe([[.0535, .893], [.056, .9], [.056, .925], [.0535, .93]], 1, 1, 12, s * .2), kind === 'jacket' ? INNER : TOP, F);
		if(kind==='crew') {
			add(lathe([[.058,.89],[.059,.94]],1,1,12,s*.2),WHITE,F,{has:HAS.tie});
			if(!L) add(lathe([[.062,.89],[.063,.93]],1,1,12,s*.2),GOLD,F,{has:HAS.bracelet});
		}
		// Hand: palm, curled fingers, thumb
		const glove = kind === 'crew' ? DARK : dog ? WHITE : SKIN;
		add(ball(.046, s * .204, .852, .004, .62, 1.05, .95, 10, 8), glove, F); add(ball(.04, s * .200, .806, .010, .62, .95, .95, 10, 7), glove, F); add(ball(.018, s * .186, .842, .042, .8, 1.7, .9, 7, 6), glove, F);
		const leg = (x, y) => y > .74 ? [T, B.HIPS, ss(.78, .94, y) * .6] : [T, K, ss(.57, .43, y)];
		add(lathe(coat ? [[.001, .10], [.036, .105], [.052, .25], [.056, .34], [.054, .44], [.06, .52], [.07, .66], [.078, .84], [.001, .88]] : [[.001, .085], [.062, .088], [.06, .12], [.063, .30], [.066, .45], [.072, .56], [.086, .72], [.097, .84], [.085, .91], [.001, .94]], 1, 1.04, 12, s * .1), coat ? DARK : dog ? DARK : LEGS, leg, { fat: .6 });
		// Shoe: sole, toe, heel
		add(new THREE.CapsuleGeometry(.05, .15, 3, 7).rotateX(Math.PI / 2).scale(.98, .62, 1).translate(s * .1, .058, .045), SHOE, X); add(ball(.05, s * .1, .085, -.012, .9, .85, 1.05, 10, 7), SHOE, X); add(new THREE.CapsuleGeometry(.052, .16, 2, 7).rotateX(Math.PI / 2).scale(1, .22, 1).translate(s * .1, .018, .045), DARK, X);
	}
	// Things in hand
	if (!cop && !dog) {
		add(block(.07, .14, .012, -.196, .79, .05, .25), DARK, B.FAR, { has: HAS.phone }); add(block(.058, .118, .004, -.196, .7885, .0435, .25), WHITE, B.FAR, { has: HAS.phone });
		add(block(.17, .30, .30, .215, .60, .01), BROLLY, B.FAL, { has: HAS.bag }); for (const z of [-.05, .07]) add(new THREE.TorusGeometry(.055, .006, 4, 10, Math.PI).rotateY(Math.PI / 2).translate(.215, .75, z), BROLLY, B.FAL, { has: HAS.bag });
		if (kind === 'crew') add(block(.24, .1, .55, .255, .58, .01), WHITE, B.FAL, { has: HAS.case });
		add(block(kind === 'crew' ? .22 : .10, .33, .50, .235, .60, .01), DARK, B.FAL, { has: HAS.case }); add(new THREE.TorusGeometry(.045, .010, 5, 10, Math.PI).rotateY(Math.PI / 2).translate(.215, .775, .01), DARK, B.FAL, { has: HAS.case });
		const hx = REST[HAR][0], hy = REST[HAR][1];
		add(brolly().translate(hx, hy, 0), BROLLY, B.HELD, { has: HAS.brolly }); add(new THREE.CylinderGeometry(.010, .010, 1.0, 6).translate(hx, hy + .42, 0), DARK, B.HELD, { has: HAS.brolly });
	}
	return mergeGeometries(out);
}

// ---- Detailed people. Each is one textured model already standing like REST and tied to the same bones, so everything below that moves a body moves theirs.
// Hats and hair come off, faces still go to rubber, and a photo still fits over the front.
export const MADE = {};
// How far eyes come out in a scream: 0 stays in the head, 1 pops, 2 leaves on stalks. Remembered
const POPS = ['normal', 'popping', 'ridiculous'];
export const eyes = {
	uPop: { value: 1 }, get name() { return POPS[this.uPop.value]; },
	next() { this.uPop.value = (this.uPop.value + 1) % POPS.length; try { localStorage.setItem('eyes', this.name); } catch { /* private window */ } },
};
try { const i = POPS.indexOf(localStorage.getItem('eyes')); if (i >= 0) eyes.uPop.value = i; } catch { /* nothing kept */ }
const TEXTURED = 13, UNLESS_BALD = 31, NO_CAP = 30;
export async function loadPeople(names = ['silas', 'vern', 'rafe', 'perry', 'merrow', 'koski', 'yuppie', 'boss', 'tourist']) {
	const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), from = new GLTFLoader();
	await Promise.all(names.map(async (name) => { const g = await from.loadAsync(asset(`${name}.glb`)); let far; g.scene.traverse((o) => { if (o.isMesh && o.name.endsWith('_far')) far = o.geometry.index; }); g.scene.traverse((o) => { if (o.isMesh && !o.name.endsWith('_far')) MADE[name] = { geo: o.geometry, far, mat: o.material, ...o.userData, cop: name === 'merrow' || name === 'koski', street: ['yuppie', 'boss', 'tourist'].includes(name) }; }); }));
}
function madeBody(kind, low) {
	const { geo, eyes, mouth, dome, sh, cop, street, far } = MADE[kind], out = [], n = geo.attributes.position.count;
	const base = new THREE.BufferGeometry(); base.setIndex(Array.from((low ? far : geo.index).array));
	const f32 = (a, size) => { const v = new Float32Array(a.count * size); for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) v[i * size + k] = a.getComponent(i, k); return new THREE.BufferAttribute(v, size); };
	base.setAttribute('position', f32(geo.attributes.position, 3)); base.setAttribute('normal', f32(geo.attributes.normal, 3)); base.setAttribute('uv', f32(geo.attributes.uv, 2));
	base.setAttribute('bon', f32(geo.attributes.skinIndex, 4)); base.setAttribute('wgt', f32(geo.attributes.skinWeight, 4)); base.setAttribute('part', f32(geo.attributes._part, 3)); out.push(base);
	// Everything else is made here. grow: which feature it swells with, 1 left eye, 2 right eye, 3 mouth
	const tie = (g, get) => { const c = g.attributes.position.count, bon = new Float32Array(c * 4), wgt = new Float32Array(c * 4), part = new Float32Array(c * 3); for (let i = 0; i < c; i++) { const [a, b, w, q] = get(i); bon.set([a, b, 0, 0], i * 4); wgt.set([1 - w, w, 0, 0], i * 4); part.set(q, i * 3); } g.setAttribute('bon', new THREE.BufferAttribute(bon, 4)); g.setAttribute('wgt', new THREE.BufferAttribute(wgt, 4)); g.setAttribute('part', new THREE.BufferAttribute(part, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c * 2), 2)); g.deleteAttribute('bone'); out.push(g); };
	const face = (g, slot, grow = 0, has = 0) => tie(g, () => [B.HEAD, B.HEAD, 0, [slot, has, grow]]), ball = (r, [x, y, z], sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z);
	eyes.forEach((e, i) => { face(ball(.021, [e[0], e[1], e[2] - .004], 1.05, 1, .8), WHITE, i + 1); face(ball(.0085, [e[0], e[1], e[2] + .012]), DARK, i + 1); });
	face(ball(.026, [mouth[0], mouth[1] - .012, mouth[2] - .012], 1.05, 1, .5), LIP, 3); face(new THREE.BoxGeometry(.034, .008, .012).translate(mouth[0], mouth[1] + .008, mouth[2]), WHITE, 3);
	// What's under the hat, or the hair: a skull, flat underneath so it stays inside the face
	const skull = new THREE.SphereGeometry(1, 24, 16), at = skull.attributes.position; for (let i = 0; i < at.count; i++) if (at.getY(i) < 0) at.setY(i, at.getY(i) * .25);
	face(skull.scale(dome[3], dome[4], dome[5]).translate(dome[0], dome[1], dome[2]), cop ? HAIR : SKIN, 0, cop ? NO_CAP : HAS.bald);
	// A photo, and whatever's in hand
	const extras = body(cop ? 'cop' : street ? 'jacket' : 'crew', cop ? [HAS.face] : street ? [HAS.face, HAS.case, HAS.phone, HAS.bag, HAS.brolly] : [HAS.face, HAS.case]).toNonIndexed(), bone = extras.attributes.bone, part = extras.attributes.part, pos = extras.attributes.position;
	for (let i = 0; i < pos.count; i++) if (bone.getX(i) !== B.HEAD) pos.setX(i, pos.getX(i) + (bone.getX(i) === B.FAL ? sh : -sh));
	const parts = Float32Array.from(part.array); tie(extras, (i) => [bone.getX(i), bone.getY(i), bone.getZ(i), [parts[i * 3], parts[i * 3 + 1], 0]]);
	return mergeGeometries(out.map((g) => g.index ? g.toNonIndexed() : g));
}
export function brolly() {
	const top = [], under = [];
	for (let i = 0; i < 8; i++) { const a = i / 7 * 1.3, r = .002 + Math.sin(a) * .60, y = .98 - (1 - Math.cos(a)) * .36; top.push(new THREE.Vector2(r, y)); under.push(new THREE.Vector2(r, y - .012)); }
	return new THREE.LatheGeometry([...under, ...top.reverse()], 8);
}

// ---- Poses. q says how the body is held; the points come out in the person's own space, facing +Z.
const V = new Float64Array(POINTS * 3);
const put = (p, i, x, y, z) => { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; };
// legs: [swing forward, out, knee]. arms: [swing forward, out, elbow, inward]. Left first.
export function pose(q, out = V) {
	const { lean = 0, roll = 0, twist = 0, sway = 0, hipTurn = 0, legs, arms } = q;
	const cl = Math.cos(lean), sl = Math.sin(lean), cr = Math.cos(roll), sr = Math.sin(roll), ux = -sr * cl, uy = cl * cr, uz = sl;
	const ch = Math.cos(hipTurn), sh = Math.sin(hipTurn), ct = Math.cos(twist), st = Math.sin(twist);
	let low = 1e9;
	for (const s of [0, 1]) {
		const k = s ? -1 : 1, hx = sway + k * .095 * ch, hz = -k * .095 * sh, [a, o, n] = legs[s], a2 = a - n, so = Math.sin(o) * k, co = Math.cos(o);
		const kx = hx + so * .42 + k * .005, ky = -Math.cos(a) * co * .42, kz = hz + Math.sin(a) * .42, fx = kx + so * .42, fy = ky - Math.cos(a2) * co * .42, fz = kz + Math.sin(a2) * .42;
		put(out, HIL + s, hx, 0, hz); put(out, KNL + s, kx, ky, kz); put(out, FOL + s, fx, fy, fz);
		low = Math.min(low, fy, ky);
	}
	const y = q.hip ?? .08 - low;
	for (const i of [HIL, HIR, KNL, KNR, FOL, FOR]) out[i * 3 + 1] += y;
	// The back curves rather than tipping like a plank
	const half = lean * .55, wx = sway - sr * Math.cos(half) * .24, wy = y + Math.cos(half) * cr * .24, wz = Math.sin(half) * .24; put(out, WAIST, wx, wy, wz);
	const nx = wx + ux * .34, ny = wy + uy * .34, nz = wz + uz * .34, cx = nx - ux * .08, cy = ny - uy * .08, cz = nz - uz * .08;
	put(out, NECK, nx, ny, nz);
	const p = q.headPitch ?? 0, hl = lean * .55 + p; put(out, HEAD, nx + ux * .2, ny + Math.cos(hl) * .2, nz + Math.sin(hl) * .2);
	for (const s of [0, 1]) {
		const k = s ? -1 : 1, sx = cx + k * .185 * ct * cr, sy = cy + k * .185 * sr, sz = cz - k * .185 * st, [a, o, e, inn] = arms[s], w = Math.cos(o);
		let dx = Math.sin(o) * k, dy = -Math.cos(a) * w, dz = Math.sin(a) * w;
		const ex = sx + dx * .28 + k * .008, ey = sy + dy * .28, ez = sz + dz * .28;
		const b = a + e; dx = Math.sin(o - inn) * k; const w2 = Math.cos(o - inn); dy = -Math.cos(b) * w2; dz = Math.sin(b) * w2;
		put(out, SHL + s, sx, sy, sz); put(out, ELL + s, ex, ey, ez); put(out, HAL + s, ex + dx * .27, ey + dy * .27, ez + dz * .27);
	}
	return out;
}
// From someone's own space to the street
export function place(local, out, x, y, z, yaw, size) {
	const c = Math.cos(yaw) * size, s = Math.sin(yaw) * size;
	for (let i = 0; i < POINTS * 3; i += 3) { const a = local[i], b = local[i + 2]; out[i] = x + a * c + b * s; out[i + 1] = y + local[i + 1] * size; out[i + 2] = z - a * s + b * c; }
}

// ---- Points to bones. Matrices are columns X, Y, Z.
const sub = (p, a, b) => [p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]];
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1e-6; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function frameOf(side, up) { const y = unit(up), d = dot(side, y), x = unit([side[0] - y[0] * d, side[1] - y[1] * d, side[2] - y[2] * d]), z = cross(x, y); return [x, y, z]; }
export const torso = (p) => { const c = [(p[HIL * 3] + p[HIR * 3]) / 2, (p[HIL * 3 + 1] + p[HIR * 3 + 1]) / 2, (p[HIL * 3 + 2] + p[HIR * 3 + 2]) / 2]; return { at: c, up: [p[3] - c[0], p[4] - c[1], p[5] - c[2]] }; };
// These scratch frames are consumed synchronously by writeBone before reuse.
const upper=basis(), lower=basis(), upright=tilt(basis(),.06);
function writeBone(buf, o, b, R, p, i, size, wide = 0) {
	const v = PIVOT[b], vx = v[0] + (v[0] < 0 ? -wide : wide), k = o + (INFO + b * 3) * 4, [X, Y, Z] = R;
	for (let r = 0; r < 3; r++) { const a = X[r] * size, c = Y[r] * size, d = Z[r] * size; buf[k + r * 4] = a; buf[k + r * 4 + 1] = c; buf[k + r * 4 + 2] = d; buf[k + r * 4 + 3] = p[i * 3 + r] - (a * vx + c * v[1] + d * v[2]); }
}
const mid = new Float64Array(3), broad = new Float64Array(POINTS * 3);
function bones(buf, o, p, { size, headYaw = 0, headNod = 0, toeL = 0, toeR = 0, up = 1 }, made, lost = 0) {
	const { at } = torso(p), hips = frameOf(sub(p, HIL, HIR), [p[WAIST * 3] - at[0], p[WAIST * 3 + 1] - at[1], p[WAIST * 3 + 2] - at[2]]), chest = frameOf(sub(p, SHL, SHR), sub(p, NECK, WAIST)), down = chest[1].map((n) => -n), hipDown = hips[1].map((n) => -n);
	mid.set(at); writeBone(buf, o, B.HIPS, hips, mid, 0, size);
	mid.set([(p[SHL * 3] + p[SHR * 3]) / 2, (p[SHL * 3 + 1] + p[SHR * 3 + 1]) / 2, (p[SHL * 3 + 2] + p[SHR * 3 + 2]) / 2]); writeBone(buf, o, B.CHEST, chest, mid, 0, size);
	let h = frameOf(chest[0], sub(p, HEAD, NECK)); if (headYaw) h = yawHead(h, headYaw); if (headNod) h = tilt(h, headNod);
	writeBone(buf, o, B.HEAD, h, p, NECK, size);
	// Broad shoulders and hips carry the limbs out with them, and a big belly keeps the arms off it
	const sh = made?.sh ?? 0, hp = made?.hp ?? 0;
	if (made) {
		broad.set(p);
		const hang = made.splay ? Math.max(0, -(chest[1][0] * (p[HAL * 3] - p[SHL * 3]) + chest[1][1] * (p[HAL * 3 + 1] - p[SHL * 3 + 1]) + chest[1][2] * (p[HAL * 3 + 2] - p[SHL * 3 + 2])) / (.55 * size)) : 0, hangR = made.splay ? Math.max(0, -(chest[1][0] * (p[HAR * 3] - p[SHR * 3]) + chest[1][1] * (p[HAR * 3 + 1] - p[SHR * 3 + 1]) + chest[1][2] * (p[HAR * 3 + 2] - p[SHR * 3 + 2])) / (.55 * size)) : 0;
		for (const [i, X, by] of [[SHL, chest[0], sh], [ELL, chest[0], sh + made.splay * hang * .7], [HAL, chest[0], sh + made.splay * hang], [SHR, chest[0], -sh], [ELR, chest[0], -sh - made.splay * hangR * .7], [HAR, chest[0], -sh - made.splay * hangR], [HIL, hips[0], hp], [KNL, hips[0], hp], [FOL, hips[0], hp], [HIR, hips[0], -hp], [KNR, hips[0], -hp], [FOR, hips[0], -hp]]) for (let k = 0; k < 3; k++) broad[i * 3 + k] += X[k] * by * size;
		p = broad;
	}
	for (const s of [0, 1]) {
		const a = unit(sub(p, ELL + s, SHL + s)), b = unit(sub(p, HAL + s, ELL + s)), A = swing(chest, down, a, upper), F = swing(A, a, b, lower);
		writeBone(buf, o, B.UAL + s, A, p, SHL + s, size, sh); writeBone(buf, o, B.FAL + s, F, p, ELL + s, lost === s + 1 ? size * .001 : size, sh);   // gone from the elbow
		const c = unit(sub(p, KNL + s, HIL + s)), d = unit(sub(p, FOL + s, KNL + s)), T = swing(hips, hipDown, c, upper), K = swing(T, c, d, lower);
		writeBone(buf, o, B.THL + s, T, p, HIL + s, size, hp); writeBone(buf, o, B.SHL + s, K, p, KNL + s, size, hp); writeBone(buf, o, B.FTL + s, tilt(K, s ? toeR : toeL), p, FOL + s, size, hp);
	}
	writeBone(buf, o, B.HELD, up ? upright : h, p, HAR, size, sh);
}

// Somebody sat in a car, from the knees up. The head's at the origin, so whoever's seating them just says where it goes
export function seated(name, q, size = .92) {
	const made = MADE[name], src = made.geo, w = new Float64Array(POINTS * 3), buf = new Float32Array(WIDE * 4); place(pose({ hip: 0, ...q }), w, 0, 0, 0, 0, size); bones(buf, 0, w, { size }, made);
	const { position: P, normal: N, uv: T, skinIndex: J, skinWeight: W } = src.attributes, n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), low = new Uint8Array(n);
	for (let i = 0; i < n; i++) {
		let shin = 0; const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), c = N.getZ(i);
		for (let k = 0; k < 4; k++) { const t = W.getComponent(i, k), j = J.getComponent(i, k); if (!t) continue; if (j >= B.SHL && j <= B.FTR) shin += t; const o = (INFO + j * 3) * 4; for (let r = 0; r < 3; r++) { const e = o + r * 4; pos[i * 3 + r] += t * (buf[e] * x + buf[e + 1] * y + buf[e + 2] * z + buf[e + 3]); nor[i * 3 + r] += t * (buf[e] * a + buf[e + 1] * b + buf[e + 2] * c); } }
		for (let r = 0; r < 3; r++) pos[i * 3 + r] -= w[HEAD * 3 + r]; low[i] = shin > .5 ? 1 : 0;
	}
	const idx = [], I = src.index.array; for (let i = 0; i < I.length; i += 3) if (!(low[I[i]] && low[I[i + 1]] && low[I[i + 2]])) idx.push(I[i], I[i + 1], I[i + 2]);
	const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => T.getComponent(i >> 1, i & 1)), 2)); g.normalizeNormals(); return g;
}

// ---- Drawing
const COLOURS = ['top', 'legs', 'skin', 'hair', 'shoe', 'inner'];
export class Figures {
	// room: how many of each kind there can be, as { jacket: 30, ... }. outlined: kinds that glow through walls, with their colour
	constructor(scene, room, outlined = {}) {
		const total = Object.values(room).reduce((a, b) => a + b, 0);
		this.data = new Float32Array(WIDE * total * 4);
		this.tex = new THREE.DataTexture(this.data, WIDE, total, THREE.RGBAFormat, THREE.FloatType);
		this.free = 0; this.groups = [];
		const uBody = { value: this.tex };
		const head = `uniform sampler2D uBody;attribute float who;attribute vec3 bone,part;
			vec4 bodyAt(int x){return texelFetch(uBody,ivec2(x,int(who+.5)),0);}
			vec3 onBone(vec4 p,float b){int x=${INFO}+int(b+.5)*3;return vec3(dot(bodyAt(x),p),dot(bodyAt(x+1),p),dot(bodyAt(x+2),p));}
			vec3 skinned(vec3 p,float w){vec4 q=vec4(p,w);vec3 a=onBone(q,bone.x);return bone.z<.002?a:mix(a,onBone(q,bone.y),bone.z);}
			vec3 fleshed(vec3 p,vec3 n){int has=int(part.y+.5);if(has>0&&((int(bodyAt(0).w+.5)>>has)&1)==0)return vec3(0.,1.,0.);
				// Rubber face: the whole head swells, eyes on stalks, eyebrows gone, jaw on the chest
				float Y=bodyAt(4).w;int all=int(bodyAt(0).w+.5);
				// Wearing somebody's photo: their own features go, and the head is big enough to see who it is
				if(((all>>${HAS.face})&1)==1){int s=int(part.x+.5);bool hd=bone.x>1.5&&bone.x<2.5;
					if(hd&&(s==8&&has==0||(s==6||s==7)&&(has==0||has==${HAS.mask}||has==${HAS.glasses})||has==${HAS.beard}||has==${HAS.tash}))return vec3(0.,1.7,0.);
					if(s==12){if(p.y>1.752&&(all&${(1 << 4) | (1 << 5) | (1 << 6) | (1 << 16)})!=0)p.xz*=.80;p.y-=.05*Y*smoothstep(1.68,1.59,p.y);if(!hd){vec3 c=vec3(0.,1.70,.25);p=c+(p-c)*(1.25+.35*Y);}}
					if(hd&&has==${HAS.mask}&&p.z>0.)p.xz*=.86;
					if(hd){vec3 c=vec3(0.,1.56,0.);p=c+(p-c)*(1.38+.42*Y);}
					return p+n*vec3(1.,.25,1.)*part.z*bodyAt(1).w*.075;}
				if(int(part.x+.5)==6&&p.y<1.69&&bone.x>1.5&&bone.x<2.5){vec3 c=vec3(0.,1.655,.085);p=c+(p-c)*Y;p.y-=.030*Y;}if(Y>.01){int s=int(part.x+.5);bool hd=bone.x>1.5&&bone.x<2.5;
					if(s==8&&has==0){vec3 c=hd?vec3(0.,1.643,.08):vec3(0.,1.655,.30);p=c+(p-c)*vec3(1.+.75*Y,1.+4.6*Y,1.-.35*Y);p+=vec3(0.,-.004,.012)*Y;}
					else if(hd&&(s==6||s==7)&&p.z>.07&&p.y>1.70&&p.y<1.75){vec3 c=vec3(p.x<0.?-.035:.035,1.722,.09);p=c+(p-c)*(1.+(s==6?1.15:.5)*Y);p+=vec3(0.,.010,s==6?.012:.026)*Y;}
					else if(hd&&s==3&&has==0)p+=vec3(0.,.034,.006)*Y;
					else if(hd&&s!=6&&p.z>0.)p.y-=.062*Y*smoothstep(1.665,1.615,p.y);
					if(hd){vec3 c=vec3(0.,1.56,0.);p=c+(p-c)*(1.+.45*Y);}}
				return p+n*vec3(1.,.25,1.)*part.z*bodyAt(1).w*.075;}\n`;
		// The same, for the detailed ones: four bones a point, and features placed to suit each face
		const headMade = `uniform sampler2D uBody;uniform vec3 uEyeL,uEyeR,uMouth,uNeck;uniform vec4 uPic;uniform float uPop;attribute float who;attribute vec4 bon,wgt;attribute vec3 part;
			vec4 bodyAt(int x){return texelFetch(uBody,ivec2(x,int(who+.5)),0);}
			vec3 onBone(vec4 p,float b){int x=${INFO}+int(b+.5)*3;return vec3(dot(bodyAt(x),p),dot(bodyAt(x+1),p),dot(bodyAt(x+2),p));}
			vec3 skinned(vec3 p,float w){vec4 q=vec4(p,w);vec3 a=onBone(q,bon.x)*wgt.x;if(wgt.y>.002)a+=onBone(q,bon.y)*wgt.y;if(wgt.z>.002)a+=onBone(q,bon.z)*wgt.z;if(wgt.w>.002)a+=onBone(q,bon.w)*wgt.w;return a;}
			vec3 fleshed(vec3 p,vec3 n){int has=int(part.y+.5),all=int(bodyAt(0).w+.5),s=int(part.x+.5);
				if(has==${UNLESS_BALD}?((all>>${HAS.bald})&1)==1:has==${NO_CAP}?((all>>${HAS.police})&1)==1:has>0&&((all>>has)&1)==0)return vec3(0.,1.,0.);
				float Y=bodyAt(4).w,hw=dot(step(abs(bon-2.),vec4(.5)),wgt);bool face=((all>>${HAS.face})&1)==1;
				if(s==12){p.y-=.05*Y*smoothstep(1.68,1.59,p.y);p=vec3(uPic.x+p.x*uPic.w*.90,uPic.y-.012+(p.y-1.7155)*uPic.w*.84,uPic.z+(p.z-.127)*uPic.w);}
				else if(s==${TEXTURED}){if(face&&hw>.5){float a=clamp((p.x-uPic.x)/(.1045*uPic.w),-1.,1.),z=uPic.z-.127*uPic.w*(1.-sqrt(1.-a*a)*.65-.35)-.026;if(abs(p.y-uPic.y)<.15*uPic.w)p.z=min(p.z,max(z,uPic.z-.13*uPic.w));}
					p.y-=.050*Y*part.z;}
				else if(part.z>.5){if(face)return vec3(uNeck.x,uNeck.y+.1,0.);vec3 c=part.z<1.5?uEyeL:part.z<2.5?uEyeR:uMouth;float k=part.z>2.5?smoothstep(.04,.45,Y):mix(.74,1.,smoothstep(0.,.6,Y));   // the same eyes all the time, so nobody swaps faces when they shout
					p=part.z>2.5?c+(p-c)*vec3(k*(1.+.5*Y),k*(.6+1.5*Y),k)-vec3(0.,.012,-.002)*Y:c+(p-c)*k*min(uPop,1.)*(.8+.8*Y)*(1.+.3*max(uPop-1.,0.))-vec3(0.,0.,.012*(1.-k))+vec3(part.z<1.5?-.013:.013,.006,.075)*max(uPop-1.,0.)*k*Y;}
				return mix(p,uNeck+(p-uNeck)*(face?1.20+.42*Y:1.+.45*Y),hw);}\n`;
		const patch = (m, look, made) => {
			const suit = made && { uPop: eyes.uPop, uEyeL: { value: new THREE.Vector3(...made.eyes[0]) }, uEyeR: { value: new THREE.Vector3(...made.eyes[1]) }, uMouth: { value: new THREE.Vector3(...made.mouth) }, uNeck: { value: new THREE.Vector3(...made.neck) }, uPic: { value: new THREE.Vector4(...made.face) }, uTone: { value: new THREE.Color(made.skin) }, uLocks: { value: new THREE.Color(made.hair) }, uVary: { value: new THREE.Vector2(made.street ? 1 : 0, made.street || made.cop ? 1 : 0) } };
			m.userData.suit = suit;
			m.onBeforeCompile = (s) => {
				Object.assign(s.uniforms, shared, FACES, { uBody }, suit);
				s.vertexShader = (made ? headMade : head) + (look && made ? 'varying vec3 vTone,vLocks,vTop,vLegs;varying float vHairy,vSkinny;\n' : '') + (look ? 'varying vec3 vC,vP,vW;varying vec3 vInfo;varying float vBl;\n' : '') + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=normalize(skinned(objectNormal,0.));')
					.replace('#include <begin_vertex>', `vec3 transformed=skinned(fleshed(position,normal),1.);${look ? `
						float S=part.x;int k=int(S+.5);vC=k<6?bodyAt(k).rgb:k==6?vec3(.80):k==7?vec3(.018):k==10?vec3(.75,.52,.14):vec3(.018,.028,.062);
						float seed=fract(bodyAt(3).w);vBl=floor(bodyAt(3).w)/8.;if(k==8)vC=part.x>7.5&&int(part.y+.5)>=${HAS.cap}&&int(part.y+.5)!=${HAS.tie}?bodyAt(5).rgb:int(part.y+.5)==${HAS.tie}?(seed<.35?vec3(.35,.03,.03):seed<.6?vec3(.03,.06,.20):seed<.8?vec3(.42,.28,.05):vec3(.04)):mix(bodyAt(2).rgb*vec3(.72,.42,.40),vec3(.012,.001,.002),bodyAt(4).w);if(k==9)vC=seed<.3?vec3(.02,.021,.026):seed<.5?vec3(.33,.03,.02):seed<.7?vec3(.03,.08,.19):seed<.85?vec3(.45,.33,.09):vec3(.07,.18,.10);
						vP=position;vW=transformed;vInfo=vec3(S,bodyAt(2).w,seed);if(k==12){vC=bodyAt(2).rgb;vInfo=vec3(S,bodyAt(5).w,bodyAt(4).w);}` : ''}${look && made ? `vTone=bodyAt(2).rgb;vLocks=bodyAt(3).rgb;vTop=bodyAt(0).rgb;vLegs=bodyAt(1).rgb;vHairy=int(part.y+.5)==${UNLESS_BALD}?1.:0.;vSkinny=dot(step(abs(bon-2.),vec4(.5))*2.+step(abs(bon-5.5),vec4(.6)),wgt);` : ''}`);
				if (look) s.fragmentShader = `${made ? 'varying vec3 vTone,vLocks,vTop,vLegs;varying float vHairy,vSkinny;uniform vec3 uTone,uLocks;uniform vec2 uVary;' : ''}varying vec3 vC,vP,vW;varying vec3 vInfo;varying float vBl;uniform float uTime,uNight,uHeat;${NOISE}${TOGETHER}${FACE_GLSL}` + s.fragmentShader.replace('#include <color_fragment>', `${made ? `if(vInfo.x<12.5)diffuseColor.rgb=vC;else if(uVary.y>.5){
						// One model, many people: everyone has their own skin and hair, and nobody on the street bought the same suit
						vec3 t=diffuseColor.rgb;float l=dot(t,vec3(.30,.59,.11)),like=smoothstep(.955,.985,dot(normalize(t+1e-4),normalize(uTone)))*smoothstep(.02,.07,l)*(vSkinny>.35?1.:smoothstep(.985,.996,dot(normalize(t+1e-4),normalize(uTone))));
						if(vHairy>.5){vec3 k=vLocks/max(uLocks,vec3(.02));float g=dot(k,vec3(.3,.59,.11));t*=mix(vec3(1.),clamp(mix(vec3(g),k,.3),vec3(.25),vec3(1.9)),uVary.x);}else{
							// Jacket and trousers each get a real cloth colour. Hair, shoes, skin and a white shirt stay as painted
							if(uVary.x>.5&&vSkinny<1.5){float hi=max(t.r,max(t.g,t.b)),lo=min(t.r,min(t.g,t.b)),shirt=smoothstep(.50,.72,l)*(1.-smoothstep(.10,.28,hi-lo)),cloth=smoothstep(.10,.15,vP.y)*(1.-smoothstep(1.44,1.50,vP.y))*(1.-like)*(1.-shirt);
								vec3 dye=mix(vLegs,vTop,smoothstep(.92,.97,vP.y));dye=mix(vec3(dot(dye,vec3(.3,.59,.11))),dye,.8);t=mix(t,dye*clamp(.30+l*2.6,.3,1.7),cloth*.9);}
							t*=mix(vec3(1.),clamp(vTone/uTone,vec3(.30),vec3(1.5)),like);}
						diffuseColor.rgb=t;}` : 'diffuseColor.rgb*=vC;'}float isFace=0.;
					if(vInfo.x>11.5&&vInfo.x<12.5){vec4 f=faceAt(vP.xy,vInfo.y,vInfo.z);if(f.a<=0.)discard;diffuseColor.rgb=mix(vC,f.rgb,f.a);isFace=1.;}
					// Cloth: stripes, checks and knits, and creases that gather where it bends
					float fine=smoothstep(.02,.006,fwidth(vP.y)),S=vInfo.x,w=vInfo.y;
					if(S<1.5){if(S<.5){if(w>.5&&w<1.5)diffuseColor.rgb*=mix(1.,.45,step(.5,fract(vP.y*13.)));else if(w>1.5&&w<2.5)diffuseColor.rgb*=(.55+.45*step(.35,fract(vP.y*11.)))*(.6+.4*step(.35,fract((vP.x+vP.z)*11.)));}
						float f=(n2(vec2(vP.x*9.+vP.z*7.,vP.y*26.))-.5)*(exp(-pow((vP.y-1.14)*6.,2.))+exp(-pow((vP.y-.5)*7.,2.))+.35)+(n2(vec2((vP.x+vP.z)*30.,vP.y*7.))-.5)*.5;diffuseColor.rgb*=1.+f*.5*mix(.5,1.,fine);}
					else if(S>2.5&&S<3.5)diffuseColor.rgb*=.75+.5*n2(vec2(vP.x*70.,vP.z*40.+vP.y*12.));
					// What they've been through. Soaks in from the collar down, in spots and runs
					if(vBl>.01){float b=n2(vec2(vP.x*9.+vInfo.z*31.,vP.y*5.+vP.z*9.))*.55+n2(vec2(vP.x*27.,vP.y*17.+vP.z*21.+vInfo.z*9.))*.45,most=vBl*(.55+.35*exp(-pow((vP.y-1.42)*2.6,2.)));${made ? 'b=mix(b,n2(vec2(vP.x*61.+vP.z*47.,vP.y*38.)),.22);float wet=smoothstep(1.-most,1.-most+.10,b+.08);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.004,.005)*(.55+1.1*sqrt(dot(diffuseColor.rgb,vec3(.33)))),wet*.93);' : 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.005,.006),smoothstep(1.-most,1.-most+.05,b+.12)*(isFace>.5?.75:.95));'}}`)
					.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
					// Street light finds them the same way it finds the walls, and catches their edges
					{vec3 near=spill(vW);float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
					totalEmissiveRadiance+=(diffuseColor.rgb*.95+.012)*near*2.2+diffuseColor.rgb*uNight*vec3(.10,.105,.14)+rim*(near*.30+uNight*vec3(.035,.045,.075))*(1.-isFace)+diffuseColor.rgb*isFace*(.10+.16*uNight);}`);
				if (look) s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif(uHeat>.5)gl_FragColor.rgb=vec3(1.6);');
			};
			m.customProgramCacheKey = () => 'figure' + (look ? 1 : 0) + (made ? 'made' : '');
			return m;
		};
		const skin = patch(new THREE.MeshStandardMaterial({ roughness: .8 }), true), depth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false), far = patch(new THREE.MeshDistanceMaterial(), false);
		for (const [kind, n] of Object.entries(room)) {
			const made = MADE[kind], geo = made ? madeBody(kind) : body(kind), who = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
			geo.setAttribute('who', who);
			// Close up, or from across the street: the same person in fewer triangles. Outlines only ever need the second
			const count = () => new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage), whoFar = made && count(), whoAll = made ? count() : who, geoFar = made && madeBody(kind, true).setAttribute('who', whoFar);
			const geoAll = made ? new THREE.BufferGeometry().copy(geoFar).setAttribute('who', whoAll) : geo;
			const make = (mat, shape = geo) => { const m = new THREE.InstancedMesh(shape, mat, n); for (let i = 0; i < n; i++) m.setMatrixAt(i, new THREE.Matrix4()); m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); return m; };
			const own = made && patch(new THREE.MeshStandardMaterial({ map: made.mat.map, normalMap: made.mat.normalMap, roughnessMap: made.mat.roughnessMap, roughness: 1 }), true, made);
			const mesh = make(own ?? skin), g = { kind, made, mesh, who, first: this.free, room: n, used: 0, list: [] };
			mesh.customDepthMaterial = made ? patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false, made) : depth; mesh.customDistanceMaterial = made ? patch(new THREE.MeshDistanceMaterial(), false, made) : far; mesh.castShadow = mesh.receiveShadow = true; mesh.renderOrder = 2;
			if (made) { const far = make(own, geoFar); far.customDepthMaterial = mesh.customDepthMaterial; far.customDistanceMaterial = mesh.customDistanceMaterial; far.castShadow = far.receiveShadow = true; far.renderOrder = 2; Object.assign(g, { far, whoFar, whoAll }); }
			if (outlined[kind] !== undefined) {
				const m = new THREE.ShaderMaterial({ uniforms: { uBody, ...own?.userData.suit, color: { value: new THREE.Color(outlined[kind]).multiplyScalar(1.5) } }, depthFunc: THREE.GreaterDepth, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
					vertexShader: (made ? headMade : head) + 'varying vec3 n,v;void main(){vec4 p=viewMatrix*vec4(skinned(fleshed(position,normal),1.),1.);n=normalize(mat3(viewMatrix)*skinned(normal,0.));v=normalize(-p.xyz);gl_Position=projectionMatrix*p;vec4 q=projectionMatrix*vec4(p.xy,min(p.z+3.,-1.5),1.);gl_Position.z=q.z/q.w*gl_Position.w;}',
					fragmentShader: 'uniform vec3 color;varying vec3 n,v;void main(){float e=pow(1.-clamp(abs(dot(n,v)),0.,1.),1.4);gl_FragColor=vec4(color*(.75+1.1*e),mix(.62,1.,e));}' });
				g.ghost = make(m, geoAll); g.ghost.renderOrder = 1; g.ghost.layers.set(1);
			}
			this.free += n; this.groups.push(g);
		}
	}

	// Someone new. look: { top, legs, skin, hair, shoe, inner, has: [names], girth, cloth, seed }
	add(kind, look) {
		const g = this.groups.find((q) => q.kind === look.body) ?? this.groups.find((q) => q.kind === kind), row = g.first + g.used++;
		const f = { row, g, at: row * WIDE * 4, p: new Float64Array(POINTS * 3), size: look.size ?? 1, hidden: false, look, made: g.made }; if (g.made && !g.made.street) Object.assign(look, { skin: g.made.cop ? look.skin : g.made.skin, hair: g.made.hair });
		const c = new THREE.Color();
		COLOURS.forEach((k, i) => { c.set(look[k] ?? 0x888888); this.data.set([c.r, c.g, c.b, 0], f.at + i * 4); });
		this.data[f.at + 7] = look.girth ?? 0; this.data[f.at + 11] = look.cloth ?? 0; this.data[f.at + 15] = look.seed ?? Math.random();
		f.has = new Set(look.has ?? []); this.wear(f); g.list.push(f);
		return f;
	}
	// Somebody's photo, by number, and the colour to make the rest of them. No number takes it off
	photo(f, n, tone) {
		const c = new THREE.Color(f.look.skin ?? 0x888888), on = n !== undefined; this.data.set(on ? tone : [c.r, c.g, c.b], f.at + 8); this.data[f.at + 23] = n ?? 0;
		f.look.has = f.look.has.filter((h) => h !== 'face'); f.has.delete('face'); if (on) { f.look.has.push('face'); f.has.add('face'); } this.wear(f);
	}
	// How much blood is on them, 0 to 1. Rides along with the number that picks their patterns
	stain(f, much) { const o = f.at + 15; this.data[o] = this.data[o] % 1 + Math.floor(Math.max(0, Math.min(1, much)) * 8); }
	// After taking something off or putting it on
	wear(f) { let m = 0; for (const h of f.has) m |= 1 << HAS[h]; this.data[f.at + 3] = m; }

	// Draws whoever can be seen. extras: how the head and toes are held
	begin() { for (const g of this.groups) g.n = g.m = 0; }
	show(f, extras) { this.data[f.at + 19] = f.yell ?? 0; bones(this.data, f.at, f.p, extras, f.made, f.lost); const g = f.g, e = this.eye, p = f.p;
		if (!g.far) { g.who.array[g.n++] = f.row; return; }
		const e2 = e ? Math.hypot(p[0] - e.x, p[1] - e.y, p[2] - e.z) * e.wide : 0;
		g.whoAll.array[g.n + g.m] = f.row; if (e2 > 6) g.whoFar.array[g.m++] = f.row; else g.who.array[g.n++] = f.row; }
	end() {
		for (const g of this.groups) for (const [m, n] of [[g.mesh, g.n], [g.far, g.m], [g.ghost, g.n + g.m]]) if (m) { m.count = n; m.visible = n > 0 && !(this.plain && m === g.ghost); }
		for (const g of this.groups) { g.who.needsUpdate = true; if (g.far) g.whoFar.needsUpdate = g.whoAll.needsUpdate = true; }
		this.tex.needsUpdate = true;
	}
}
