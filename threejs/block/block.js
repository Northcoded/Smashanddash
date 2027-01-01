import {response} from './response.js';
import {premises} from './premises.js';
import {jobs,nextJob,heatFor} from './spree.js';
import { obstructed, queued } from './paths.js';
import { mechanicalDamage, paneFor } from './destruction.js';
import { makeGarage } from './garage.js';
import { Walls } from './walls.js';
import { rushEntrance, splitPatrol, regroupCommand, patrol, plan, driverFor, steerLoan, findLoan, releaseLoan } from './patrol.js';
import { Director } from './radio/director.js';
import { Radio } from './radio/player.js';
import { replay } from './replay.js';
import { Blood } from './blood.js';
import { FrameWindow, Reflections, Resolution, frameTime, pixelRatio } from './pacing.js';
import { material, surfaces } from './chaos.js';
import { stalls, setDress, street } from './street.js';
import { Guidance, freezeTime } from './feedback.js';
import { detachableParts, contactShadows } from './damage.js';
// The city block: a playable slice of the new look. Grab a bag, lose the cops, make the drop.
// Every drop moves on to a different time of day and weather.
import { Controls } from './controls.js';
import { Heist, names } from './heist.js';
import { CURB, MID, distance } from './layout.js';
import { makeStore } from './store.js';
import { events, emit, point } from './events.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPhysics, RAPIER } from '../physics.js';
import { Look } from '../look.js';
import { TIMES } from '../presets.js';
import { shared, NOISE, TOGETHER } from '../materials.js';
import { bakeContact, bakeGlow } from '../ground.js';
import { buildSigns, signGlow } from './signs.js';
import { Effects } from '../effects.js';
import { Car } from '../car.js';
import { ChaseCamera } from '../camera.js';
import { addXray } from '../xray.js';
import { KeptShadows, CardTimer, steadyShadowMaterials } from '../faster.js';
import { GROUP, interactionGroups } from '../groups.js';
import * as K from './kit.js';
import { car80, Fleet, materials, kinds } from './cars80.js';
import { Faces } from './faces.js';
import { DriveSound } from './drive-sound.js';
import { Auditions } from './auditions.js';
import { SoundKit } from './sound-kit.js';
import { Springs } from './springs.js';
import { bend, Route, soon, street as roadName } from './route.js';
import { makeCargo } from './cargo.js';
import { off as between } from './director.js';
import { hung, knobs, makeTown, palm, TOWNS, trunks, upright } from './town.js';
import { hero, loadCars } from './getaway.js';
import { eyes, loadPeople } from './figure.js';
import { HAULS } from './haul.js';
import { Voices } from './voices.js';
import { Banter, whereabouts, side } from './banter.js';
import { People } from './people.js';
import { Mist } from './mist.js';
import { Blast } from './blast.js';
import { Birds } from './birds.js';
import { Rain } from './rain.js';
import { makeShow } from './show.js';
import { Mods, upgrades } from './upgrades.js';
import { draw as deal } from './twists.js';
import { HEAT, Hustle, keen, LINK, names as tricks, reward, stay } from './hustle.js';
import { makeParts } from './parts.js';
import { makePick } from './pick.js';
import { wetRoad } from './wetroad.js';
import { TyreMarks } from './tyres.js';
import { phone, zoomFor } from './phone.js';
import { Touch } from './touch.js';

const { R, pick, put, box, wall, inst, unit, mat, darkM, metalM, S } = K;
const saved = { get town() { try { return localStorage.getItem('chosen-town'); } catch { return null; } }, set town(v) { try { localStorage.setItem('chosen-town', v); } catch { /* private window */ } } };
const TOWN = new URLSearchParams(location.search).get('town') ?? saved.town ?? 'sunset', building = TOWNS[TOWN] ? makeTown(TOWN) : K.building;
const params = new URLSearchParams(location.search), low = params.get('q') === 'low' || phone;
const classic = params.get('mode') === 'classic';
const $ = (id) => document.getElementById(id);

// ---- The looks. One per drop, in this order. wet: 0 to 1, how soaked the street is.
const LOOKS = [
	// The show's own night: black sky, street lamps, and whatever the cops bring with them
	['patrol', 'ON PATROL', { ...TIMES.night, skyTop: 0x04060c, skyMid: 0x0b1020, horizon: 0x3b2a30, fog: 0x10131c, fogDensity: .0052, sun: 0xbcd2ff, sunIntensity: .6, sunDir: [-16, 26, 14], skyLight: 0x5570a8, groundLight: 0x2b2622, fill: .72, env: .44, exposure: 1.46, shafts: .03, night: 1, reflect: .85, rain: false, bloom: .3, wet: .72, cool: [-.004, .006, .014], warm: [.014, .006, -.006], vivid: .16, deep: .035, snap: .6 }],
	['noon', 'HARD DAYLIGHT', { ...TIMES.day, skyTop: 0x1f78dc, skyMid: 0x86c4f2, horizon: 0xdcefff, fog: 0xa9cdec, fogDensity: .0032, sun: 0xfff0d2, sunIntensity: 10.5, sunDir: [21, 19, -13], skyLight: 0x8fc2ff, groundLight: 0xc2a884, fill: 1.6, env: .5, exposure: 1.05, shafts: .3, bloom: .1, reflect: 0, wet: 0, cool: [-.006, .004, .018], warm: [.014, .006, -.012], vivid: .42, deep: .025, snap: .55 }],
	['gold', 'SUNDOWN', { ...TIMES.dusk, skyTop: 0x2f6fd0, skyMid: 0xe9b490, horizon: 0xffdca6, fog: 0xc0aeb8, fogDensity: .0034, sun: 0xffc98a, sunIntensity: 10, sunDir: [-20, 13, 20], skyLight: 0x86b2ff, groundLight: 0x8a8078, fill: 1.4, env: .6, exposure: 1.02, shafts: .8, night: .5, bloom: .18, reflect: .5, wet: .55, cool: [-.006, .004, .022], warm: [.018, .006, -.012], vivid: .42, deep: .03, snap: .55 }],
	['grey', 'STORM ROLLING IN', { ...TIMES.day, skyTop: 0x66717e, skyMid: 0x98a2a8, horizon: 0xc2c4bd, fog: 0x99a3a8, fogDensity: .0055, sun: 0xdfe6ea, sunIntensity: 2.6, sunDir: [-14, 26, -9], skyLight: 0xb4c2cf, groundLight: 0x6c6a64, fill: 1.35, env: .65, exposure: 1.05, shafts: 0, night: .3, bloom: .16, reflect: .7, rain: true, wet: .9, cool: [-.008, .004, .02], warm: [.012, .004, -.008], vivid: .4, deep: .035, snap: .6 }],
	['wet', 'RAINY NIGHT', { ...TIMES.night, skyTop: 0x0b0d33, skyMid: 0x43206e, horizon: 0xff5c7c, fog: 0x2a1640, fogDensity: .0036, sun: 0x8fc0ff, sunIntensity: 1.5, sunDir: [-16, 26, 14], skyLight: 0x6f8cff, groundLight: 0x3c2a5c, fill: 1.12, env: .55, exposure: 1.38, shafts: .04, night: 1, reflect: .95, rain: true, bloom: .28, wet: 1, cool: [-.012, .008, .03], warm: [.012, .003, -.008], vivid: .5, deep: .04, snap: .65 }],
];
for (const [k, , t] of LOOKS) TIMES[k] = t;

// ---- Setting up
const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
const quality = phone ? 'phone' : params.get('q') || 'normal';
const resolution = new Resolution(phone ? 34 : 52), reflections = new Reflections();
const ceiling = () => pixelRatio(innerWidth,innerHeight,devicePixelRatio,quality);
let SHARPEST = ceiling();
let sharp = SHARPEST;
renderer.setPixelRatio(sharp);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 1, 900);
camera.layers.enable(1); camera.zoom = zoomFor(camera.aspect); camera.updateProjectionMatrix();
const look = new Look(renderer, scene, camera, { low });
// EffectComposer was given an already scaled render target. Size passes
// in physical pixels only, including on initial load and fractional DPRs.
look.composer.setPixelRatio(1);
if (quality !== 'high') look.sun.shadow.mapSize.setScalar(low ? 1024 : 2048);
look.sun.shadow.camera.layers.enable(1);
scene.add(K.stage);
const world = await createPhysics();
world.timestep = 1 / 60;
const effects = new Effects(scene);

// ---- Streets: two avenues and two cross streets making a loop round the middle block
const H = 9.2, SW = 4.2, AX = 38, SZ = 52, END = 92;
const lotM = K.ground('asphalt', 0xe2dfda, .62, 1), walkM = K.ground('walk', 0xf4eee6, 1.6, 0);
const fixed = (x, y, z, w, h, d, groups) => world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setFriction(.8).setCollisionGroups(groups ?? interactionGroups(GROUP.WORLD, 15)));
fixed(0, -1, 0, 700, 2, 700);
{ const g = new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 700 / 3, u.getY(i) * 700 / 3); put(g, lotM, 0, 0, 0, 0, false); }
const kerbM = K.ground('walk', 0xd8d4cc, 1.9, 0);
const spans = (a, h) => [[-160, -a - h], [-a + h, a - h], [a + h, 160]];
for (const [x0, x1] of spans(AX, H)) for (const [z0, z1] of spans(SZ, H)) {
	const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
	wall(w, .15, d, walkM, cx, .075, cz).castShadow = false;
	for (const [a, b, c, e] of [[cx, z0, w, .3], [cx, z1, w, .3], [x0, cz, .3, d], [x1, cz, .3, d]]) wall(c, .17, e, kerbM, a, .085, b).castShadow = false;
	// Kerbs hold up people's things, but cars ride over them
	fixed(cx, .075, cz, w, .15, d, interactionGroups(GROUP.WORLD, GROUP.DEBRIS));
}
const onWalk = (x, z) => Math.abs(Math.abs(x) - AX) > H && Math.abs(Math.abs(z) - SZ) > H;

// Painted lines, worn through in places
const paintM = new THREE.MeshStandardMaterial({ color: 0xc9c6bc, roughness: .6, transparent: true, depthWrite: false, opacity: .85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), yelM = paintM.clone();
yelM.color.setHex(0xcf9826);
for (const m of [paintM, yelM]) m.onBeforeCompile = (h) => {
	Object.assign(h.uniforms, shared);
	h.vertexShader = 'varying vec3 vW;\n' + h.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
	h.fragmentShader = 'varying vec3 vW;uniform float uTime;uniform float uNight;' + NOISE + TOGETHER + h.fragmentShader.replace('#include <map_fragment>', 'float wr=n2(vW.xz*1.3)*.45+n2(vW.xz*5.)*.33+n2(vW.xz*14.)*.22;diffuseColor.a*=smoothstep(.38,.53,wr);totalEmissiveRadiance+=diffuseColor.rgb*spill(vW)*2.;');
};
const line = (w, d, x, z, m = paintM) => put(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, x, .02, z, 0, false);
for (const [a, h, b] of [[AX, H, SZ], [SZ, H, AX]]) for (const s of [-1, 1]) {
	// The same markings for avenues (along z) and streets (along x)
	const flip = a === SZ, put2 = (w, l, off, u, m) => flip ? line(l, w, u, s * a + off, m) : line(w, l, s * a + off, u, m);
	for (const [p, q] of [[-150, -b - h - 5], [-b + h + 5, b - h - 5], [b + h + 5, 150]]) {
		const L = q - p, c = (p + q) / 2;
		for (const o of [-.14, .14]) put2(.11, L, o, c, yelM);
		for (const e of [-1, 1]) {
			put2(.1, L, e * 6.8, c);
			for (let u = p + 2; u < q; u += 8) put2(.12, 3, e * 3.4, u);
			for (let u = p + 4; u < q - 3; u += 6.4) flip ? line(.1, 2.2, u, s * a + e * 8.05) : line(2.2, .1, s * a + e * 8.05, u);
		}
	}
	for (const t of [-1, 1]) for (const e of [-1, 1]) for (let o = -8.4; o < 8.6; o += 1.2) put2(.6, 2.8, o, t * b + e * (h + 2.4));
}
// Fresh curb paint leads to the clear loading bay. Avoid the traffic lane.
if (!classic) {
	for (let i = 0; i < 7; i++) line(.16, .9, AX - 6.95, MID - 16 + 1.8 * i, yelM);
	for (const s of [-1,1]) line(2.65, .14, CURB.x, MID + s * 3.85, yelM);
}
const holes = Array.from({ length: 9 }, (_, i) => [(i % 2 ? 1 : -1) * AX + 1.7, -42 + i * 11]);
for (const [x, z] of holes) put(new THREE.CircleGeometry(.42, 20).rotateX(-Math.PI / 2), darkM, x, .024, z, 0, false);
K.flush(false);
// The road is the dearest thing to draw, so it goes after whatever might stand in front of it
for (const m of K.stage.children) if (m.material === lotM || m.material === walkM || m.material === kerbM) m.renderOrder = .5;

// ---- Buildings
const styles = ['brickR', 'brickT', 'cream', 'brickD', 'sage', 'white', 'pinkish', 'conc', 'conc2'];
let si = 0;
const style = () => S[styles[si++ % styles.length]];
const IN = AX - H - SW, OUT = AX + H + SW, IZ = SZ - H - SW, OZ = SZ + H + SW;
// Middle block: two rows of shops back to back, with an alley between and an empty lot on one side
{
	const cut = [-IZ, -22, -6, 9.5, 24, IZ];
	for (let i = 0; i < 5; i++) {
		const ends = (i === 0 ? 's' : '') + (i === 4 ? 'n' : '');
		if (i!==2 || classic) building(-IN, -3, cut[i] + .1, cut[i + 1] - .1, [3, 2, 4, 2, 3][i], style(), { street: 'w' + ends });
		if (i !== 2) building(3, IN, cut[i] + .1, cut[i + 1] - .1, [4, 3, 0, 3, 2][i], style(), { street: 'e' + ends });
	}
}
// Outside the loop
for (const s of [-1, 1]) {
	const cz = [-IZ, -21, -5, 12, 25, IZ], cx = [-IN, -8, 9, IN], near = s > 0 ? 'w' : 'e', nz = s > 0 ? 's' : 'n';
	for (let i = 0; i < 5; i++) if(classic || s>0 || i!==2) building(...(s > 0 ? [OUT, OUT + 17] : [-OUT - 17, -OUT]), cz[i] + .1, cz[i + 1] - .1, 2 + (i * 3 + (s > 0)) % 3, style(), { street: near + (i === 0 ? 's' : '') + (i === 4 ? 'n' : '') });
	for (let i = 0; i < 3; i++) if(classic || i!==1) building(cx[i] + .1, cx[i + 1] - .1, ...(s > 0 ? [OZ, OZ + 16] : [-OZ - 16, -OZ]), 2 + (i + (s > 0)) % 3, style(), { street: nz + (i === 0 ? 'w' : '') + (i === 2 ? 'e' : '') });
	for (const t of [-1, 1]) {
		const X = (a, b) => s > 0 ? [a, b] : [-b, -a], Z = (a, b) => t > 0 ? [a, b] : [-b, -a], fz = t > 0 ? 's' : 'n';
		building(...X(OUT, OUT + 17), ...Z(OZ, OZ + 17), 3 + (s * t > 0), style(), { street: near + fz });
		building(...X(OUT + 17.2, OUT + 33), ...Z(OZ, OZ + 15), 2, style(), { street: fz, noEscape: 1 });
		building(...X(OUT, OUT + 15), ...Z(OZ + 17.2, OZ + 32), 3, style(), { street: near, noEscape: 1 });
		building(...X(OUT + 17.2, OUT + 33), ...Z(IZ - 15, IZ), 3, style(), { street: t > 0 ? 'n' : 's', noEscape: 1 });
		building(...(s > 0 ? [IN - 15, IN] : [-IN, -IN + 15]), ...Z(OZ + 16.2, OZ + 32), 2, style(), { street: s > 0 ? 'e' : 'w', noEscape: 1 });
	}
}
if (TOWN === 'sunset') for (const s of [-1, 1]) for (let z = -39; z <= 39; z += 13) { for (const [x, q] of [[s * (AX + H + 1.1), z], [s * (AX - H - 1.1), z + 6.5]]) { if (!onWalk(x, q)) continue; palm(x, q); fixed(x, 1.5, q, .34, 3, .34); } }
const near = K.boxes.slice();
for (const s of [-1, 1]) for (const t of [-1, 1]) {
	const put4 = (x0, x1, z0, z1, f, side) => building(...(s > 0 ? [x0, x1] : [-x1, -x0]), ...(t > 0 ? [z0, z1] : [-z1, -z0]), f, style(), { street: side, plain: true });
	for (let i = 0; i < 4; i++) {
		const o = OUT + 34 + i * 16.5, q = OZ + 33 + i * 16.5;
		put4(o, o + 16, OZ, OZ + 15, 3 + (i * 5 + s + t + 2) % 4, t > 0 ? 's' : 'n'); put4(o, o + 16, IZ - 15, IZ, 3 + (i * 3 + s + 1) % 4, t > 0 ? 'n' : 's');
		put4(OUT, OUT + 15, q, q + 16, 3 + (i * 3 + t + 1) % 4, s > 0 ? 'w' : 'e'); put4(IN - 15, IN, q, q + 16, 3 + (i * 5 + s + 1) % 4, s > 0 ? 'e' : 'w');
	}
}
const TOWERS = [];
for (const [x, z, w, f, st] of [[-30, 112, 20, 22, 'tower'], [6, 118, 24, 30, 'tower2'], [58, 108, 20, 17, 'tower2'], [-78, 110, 22, 27, 'tower'], [100, 60, 24, 34, 'tower'], [104, 4, 24, 16, 'tower2'], [102, -48, 22, 26, 'tower'], [60, -132, 24, 20, 'tower2'], [8, -138, 26, 36, 'tower'], [-34, -134, 22, 18, 'tower2'], [-84, -130, 22, 28, 'tower'], [-126, -50, 24, 24, 'tower2'], [-128, 2, 22, 33, 'tower'], [-126, 58, 24, 19, 'tower2'], [28, 160, 26, 40, 'tower'], [-150, -110, 26, 30, 'tower']]) building(x, x + w, z, z + w, f, S[st]);
for (const b of K.boxes) { const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); fixed(c.x, c.y, c.z, s.x, s.y, s.z); }

const walls = classic ? null : new Walls({ scene, world, fixed, near, hurt: (at, v) => chaos.flatten(at, v) });
const store = classic ? null : makeStore(scene, fixed, K.lights, walls);
if (store) near.push(...store.boxes);
// The empty lot, behind its painted boards
if (classic) {
	const board = (a, b, c) => { const m = K.decalM(K.cv(2048, 512, (g, w, h) => { g.fillStyle = '#c9a51c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1a16'; g.font = '900 150px Georgia, serif'; g.fillText(a, 70, 190); g.font = '500 74px Arial'; g.letterSpacing = '10px'; g.fillText(b, 70, 310); g.fillText(c, 70, 410); for (let i = 0; i < 220; i++) { const x = R() * w, l = 60 + R() * 400, G = g.createLinearGradient(0, h, 0, h - l); G.addColorStop(0, 'rgba(30,24,18,.22)'); G.addColorStop(1, 'rgba(30,24,18,0)'); g.fillStyle = G; g.fillRect(x, h - l, 4 + R() * 50, l); } }), 1); m.transparent = false; m.depthWrite = true; return m; };
	put(new THREE.PlaneGeometry(7.6, 2.5), board('Harbour Row', 'LUXURY LOFTS FROM A MILLION', 'YOU WERE HERE FIRST. MOVE.'), IN + .1, 1.5, -2.2, Math.PI / 2);
	put(new THREE.PlaneGeometry(7.6, 2.5), board('Harbour Row', 'NOW WITH FEWER ROBBERIES', 'CALL THE SALES OFFICE'), IN + .1, 1.5, 5.6, Math.PI / 2);
	put(new THREE.PlaneGeometry(4.2, 2), K.tags[0], IN + .13, 1.35, 6.4, Math.PI / 2, false);
	box(.16, 2.56, 15.4, mat(0x6b5a44), IN, 1.5, 1.75);
	fixed(IN, 1.5, 1.75, .3, 3, 15.4);
}
K.flush(true);

// ---- Street furniture. All of it is loose: hit it and it goes.
const V3 = THREE.Vector3, tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n).fill([c.r, c.g, c.b]).flat(), 3)); return g; };
const cyl = (r0, r1, h, y, hex, x = 0, z = 0, seg = 14) => tint(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z).toNonIndexed(), hex), bx = (w, h, d, x, y, z, hex) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), hex);
const propM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 });
propM.onBeforeCompile = (h) => {
	Object.assign(h.uniforms, shared);
	h.vertexShader = 'varying vec3 vW;\n' + h.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
	h.fragmentShader = 'varying vec3 vW;uniform float uTime;uniform float uNight;' + NOISE + TOGETHER + h.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat dn=n2((vW.xz+vW.y)*4.)*.6+n2((vW.xz-vW.y)*13.)*.4;diffuseColor.rgb*=mix(.55,1.1,dn)*mix(.6,1.,smoothstep(0.,.6,vW.y));totalEmissiveRadiance+=diffuseColor.rgb*spill(vW)*2.;');
};
const barrier = (hex) => { const s = new THREE.Shape([[-.34, 0], [.34, 0], [.34, .2], [.17, .42], [.12, .95], [-.12, .95], [-.17, .42], [-.34, .2]].map((p) => new THREE.Vector2(...p))); return tint(new THREE.ExtrudeGeometry(s, { depth: 1.86, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 }).translate(0, 0, -.93), hex); };
const sphere = (r, x, y, z, hex, sy = 1) => tint(new THREE.SphereGeometry(r, 12, 9).scale(1, sy, 1).translate(x, y, z).toNonIndexed(), hex);
// name: [shape, [half width, half height, half depth], mass]
const PROPS = {
	...stalls(bx,sphere,cyl),
	bin: [[cyl(.29, .24, .85, .43, 0x35433a), cyl(.31, .31, .06, .88, 0x232b26), cyl(.12, .2, .1, .94, 0x232b26)], [.27, .48, .27], 18],
	hydrant: [[cyl(.13, .16, .55, .3, 0xa3261a), sphere(.13, 0, .6, 0, 0xa3261a), cyl(.05, .05, .1, .74, 0xc9b98a), tint(new THREE.CylinderGeometry(.06, .06, .42, 10).rotateZ(Math.PI / 2).translate(0, .42, 0).toNonIndexed(), 0xc9b98a), cyl(.2, .2, .05, .03, 0x5a1610)], [.18, .39, .18], 60],
	meter: [[cyl(.035, .035, 1.15, .57, 0x55585c), bx(.17, .3, .13, 0, 1.27, 0, 0x74787d), sphere(.09, 0, 1.42, 0, 0x74787d), cyl(.12, .14, .06, .03, 0x33353a)], [.1, .76, .1], 14],
	paper: [[bx(.48, .82, .42, 0, .66, 0, 0x9a2f24), bx(.36, .34, .02, 0, .82, .215, 0xcfccc0), bx(.06, .26, .06, -.18, .13, 0, 0x222226), bx(.06, .26, .06, .18, .13, 0, 0x222226)], [.24, .54, .21], 22],
	mailbox: [[bx(.56, .8, .5, 0, .68, 0, 0x22406b), tint(new THREE.CylinderGeometry(.25, .25, .56, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 1.08, 0).toNonIndexed(), 0x22406b), bx(.42, .05, .03, 0, 1.0, .255, 0x0f1b2e), bx(.5, .3, .44, 0, .15, 0, 0x17293f)], [.28, .66, .25], 45],
	bench: [[[0, 1, 2].map((i) => bx(1.8, .05, .13, 0, .46, -.16 + i * .16, 0x6d4b2c)), [0, 1].map((i) => bx(1.8, .13, .05, 0, .66 + i * .18, -.26, 0x6d4b2c)), [-.75, .75].map((x) => bx(.06, .84, .06, x, .42, -.24, 0x26282c)), [-.75, .75].map((x) => bx(.06, .44, .06, x, .22, .18, 0x26282c))].flat(), [.9, .45, .25], 40],
	bags: [[sphere(.3, 0, .24, 0, 0x141417, .8), sphere(.26, .38, .2, .1, 0x1b1b20, .8), sphere(.24, .12, .2, .36, 0x111114, .85), bx(.42, .34, .4, -.42, .18, .12, 0x8a6a42)], [.5, .24, .34], 9],
	cone: [[cyl(.04, .19, .62, .34, 0xc8501a), cyl(.105, .135, .14, .4, 0xd8d4ca), bx(.44, .05, .44, 0, .025, 0, 0x1c1c1f)], [.17, .33, .17], 4],
	drum: [[cyl(.25, .29, .95, .5, 0xc2501c), cyl(.272, .28, .13, .42, 0xd9d5ca), cyl(.26, .268, .13, .76, 0xd9d5ca), cyl(.33, .33, .05, .025, 0x1c1c1f)], [.27, .49, .27], 16],
	barrierA: [[barrier(0xa83a1c)], [.3, .48, .94], 130], barrierB: [[barrier(0xb9b5aa)], [.3, .48, .94], 130],
	lamp: [[cyl(.09, .13, 7.6, 3.8, 0x3a3f45, 0, 0, 10), cyl(.2, .24, .7, .35, 0x2c3035), bx(.09, .09, 2.5, 0, 7.55, 1.2, 0x3a3f45), bx(.3, .14, .7, 0, 7.55, 2.5, 0x4a5057)], [.14, 3.8, .14], 170],
	box: [[bx(.5, .42, .42, 0, .21, 0, 0x9a7748), bx(.5, .02, .08, 0, .425, 0, 0xc9b27c)], [.25, .21, .21], 5],
};
class Props {
	constructor() { this.list = []; this.q = new THREE.Quaternion(); this.m = new THREE.Matrix4(); this.one = new V3(1, 1, 1); }
	add(kind, x, z, yaw = 0, extra = {}) { this.list.push({ kind, x, z, yaw, y: onWalk(x, z) ? .15 : .0, ...extra }); }
	build() {
		const lots = {};
		for (const p of this.list) (lots[p.kind] ??= []).push(p);
		for (const [k, l] of Object.entries(lots)) {
			const [parts, half, mass] = PROPS[k], geo = mergeGeometries(parts.map((g) => { for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a); return g; }));
			const mesh = new THREE.InstancedMesh(geo, propM, l.length);
			mesh.castShadow = mesh.receiveShadow = true;
			mesh.frustumCulled = false; mesh.renderOrder = 3;
			scene.add(mesh);
			l.forEach((p, i) => {
				p.mesh = mesh; p.i = i; p.half = half;
				p.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y + half[1], p.z).setRotation({ x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) }).setLinearDamping(.3).setAngularDamping(.6).setSleeping(true));
				const [friction,bounce] = surfaces[material(k)];
				world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setMass(mass).setFriction(k === 'cart' ? .08 : friction).setRestitution(bounce).setCollisionGroups(interactionGroups(GROUP.DEBRIS, GROUP.WORLD | GROUP.CAR | GROUP.DEBRIS)), p.body);
				this.show(p);
			});
		}
	}
	show(p) {
		const t = p.body.translation(), r = p.body.rotation();
		this.q.set(r.x, r.y, r.z, r.w);
		const at = new V3(0, -p.half[1], 0).applyQuaternion(this.q).add(t);
		p.center = t;
		p.mesh.setMatrixAt(p.i, this.m.compose(at, this.q, this.one));
		p.mesh.instanceMatrix.needsUpdate = true;
		p.up = 1 - 2*(r.x*r.x + r.z*r.z);
	}
	update(dt) {
		let live;
		for (const p of this.list) {
			if (p.hidden || p.body.isSleeping()) continue;
			this.show(p);
			if (p.lamp !== undefined && !p.dark && p.up < .85) {
				p.dark = true;
				look.lampOn(p.lamp, false);
				lampGlow[p.lamp].on = false;
				const at = new V3().copy(p.body.translation());
				effects.crashSparks(at);
				people.notice(at);
				repaint();
			}
			if (!p.spent) chaos.impact(p);
			if (p.center.y < p.half[1] + .4) streaks.roll(p, p.center.x, p.center.z, Math.min(.35, p.half[0] * .7), 6);
			if (!p.hidden && p.spent) {
				const t = p.center, v = p.body.linvel();
				if (t.y < 1.9 && v.x*v.x + v.z*v.z > 14) {
					for (const q of (live ??= people.everyone)) if (q.mode === 'up' && !q.hop && !q.cuffed && distance(q.pos,t) < .45 + p.half[0]) {
						const toss = {x:v.x*.7,y:3.5,z:v.z*.7};
						if (q.r) { q.stand(); q.spill(toss); }
						q.flop(toss,3,'seat');
					}
				}
			}
		}
		chaos.update(dt);
	}
	reset() {
		chaos.reset();
		for (const p of this.list) {
			// A moved collider must re-enter Rapier's broad phase before it
			// sleeps again. Otherwise the next run can drive through the cart.
			const moved = p.hidden || p.spent || !p.body.isSleeping() || distance(p,p.center) > .001;
			if (p.hidden) p.body.setEnabled(true);
			p.hidden = p.spent = false;
			p.body.setTranslation({ x: p.x, y: p.y + p.half[1], z: p.z }, false);
			p.body.setRotation({ x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) }, false);
			p.body.setLinvel({ x: 0, y: 0, z: 0 }, false);
			p.body.setAngvel({ x: 0, y: 0, z: 0 }, false);
			if (moved) p.body.wakeUp(); else p.body.sleep();
			if (p.dark) { p.dark = false; look.lampOn(p.lamp, true); lampGlow[p.lamp].on = true; }
			this.show(p);
		}
		repaint();
	}
}
const props = new Props(), heads = [], lampGlow = [];
// Every kerb round the loop, as [x, z, direction along it, direction to the road]
const kerbs = [];
for (const s of [-1, 1]) {
	for (let z = -88; z <= 88; z += 2) if (Math.abs(Math.abs(z) - SZ) > H + 5) for (const e of [-1, 1]) kerbs.push({ x: s * AX + e * (H + .75), z, yaw: -e * Math.PI / 2, along: z, ring: Math.abs(z) < SZ });
	for (let x = -80; x <= 80; x += 2) if (Math.abs(Math.abs(x) - AX) > H + 5) for (const e of [-1, 1]) kerbs.push({ x, z: s * SZ + e * (H + .75), yaw: e > 0 ? Math.PI : 0, along: x, ring: Math.abs(x) < AX });
}
for (const k of kerbs) {
	const n = Math.round(k.along);
	if (((n % 22) + 22) % 22 === 4) {
		const f = new V3(Math.sin(k.yaw), 0, Math.cos(k.yaw));
		props.add('lamp', k.x, k.z, k.yaw, { lamp: heads.length });
		heads.push(new V3(k.x + f.x * 2.5, 7.55, k.z + f.z * 2.5));
		const g = { x: k.x + f.x * 2, z: k.z + f.z * 2, r: 12, color: 0xffdcae, power: .74 };
		K.lights.push(g); lampGlow.push(g);
		continue;
	}
	const a = R();
	if (((n % 6) + 6) % 6 === 0 && a < .7) props.add('meter', k.x, k.z, k.yaw);
	else if (a < .06) props.add('bin', k.x, k.z, R() * 6);
	else if (a < .09) props.add('hydrant', k.x, k.z, k.yaw);
	else if (a < .13) props.add('paper', k.x, k.z, k.yaw + Math.PI);
	else if (a < .15) props.add('mailbox', k.x, k.z, k.yaw + Math.PI);
	else if (a < .19) { props.add('bags', k.x, k.z, R() * 6); if (R() < .6) props.add('box', k.x + .9 * Math.cos(k.yaw), k.z + .9 * Math.sin(k.yaw), R() * 6); }
	else if (a < .23) { const f = new V3(Math.sin(k.yaw), 0, Math.cos(k.yaw)); props.add('bench', k.x - f.x * 1.6, k.z - f.z * 1.6, k.yaw + Math.PI); }
}
// Road closed at every way out
for (const s of [-1, 1]) for (const t of [-1, 1]) {
	for (let i = 0; i < 9; i++) props.add(i % 2 ? 'barrierA' : 'barrierB', s * AX - 8 + i * 2, t * END, Math.PI / 2);
	for (let i = 0; i < 9; i++) props.add(i % 2 ? 'barrierA' : 'barrierB', s * (END - 8), t * SZ - 8 + i * 2, 0);
	for (const o of [-6, 0, 6]) { props.add('drum', s * AX + o, t * (END - 2.4)); props.add('drum', s * (END - 10.4), t * SZ + o); }
	fixed(s * AX, 2, t * (END + 1.5), 2 * H, 4, 1); fixed(s * (END - 6.5), 2, t * SZ, 1, 4, 2 * H);
}
if (classic) for (const [x, z] of [[IN + 6.6, -5], [IN + 6.4, 0], [IN + 6.7, 5]]) props.add('cone', x, z);
if (classic) for (let i = 0; i < 6; i++) props.add(i % 2 ? 'barrierA' : 'barrierB', IN + 5.4, -4 + i * 2);

// Traffic lights hanging over each crossing
const bulbs = [[], [], []];
for (const s of [-1, 1]) for (const t of [-1, 1]) for (const [ox, oz, yaw] of [[H + .8, H + .8, Math.PI], [-H - .8, -H - .8, 0]]) {
	const x = s * AX + ox, z = t * SZ + oz, dir = ox > 0 ? -1 : 1;
	put(new THREE.CylinderGeometry(.09, .13, 6.6, 10), darkM, x, 3.3, z);
	put(new THREE.BoxGeometry(6.4, .1, .1), darkM, x + dir * 3.2, 6.4, z);
	for (const u of [3.4, 6.2]) { put(new THREE.BoxGeometry(.38, 1.05, .3), mat(0xb98a22), x + dir * u, 5.8, z); for (let i = 0; i < 3; i++) bulbs[i].push([x + dir * u, 6.12 - i * .32, z + (yaw ? -.16 : .16), yaw]); }
}
const bulbM = [0xff2a16, 0xffa416, 0x2bff8a].map((c) => new THREE.MeshBasicMaterial({ color: c }));
bulbs.forEach((l, i) => { for (const [x, y, z, yaw] of l) put(new THREE.CircleGeometry(.11, 14), bulbM[i], x, y, z, yaw, false); });
// Litter and stains
const paperG = new THREE.PlaneGeometry(.21, .28).rotateX(-Math.PI / 2), litterM = [0xb9b3a2, 0x8a7a5c, 0x6f7f86].map((c) => mat(c));
for (let i = 0; i < 260; i++) { const k = pick(kerbs), f = new V3(Math.sin(k.yaw), 0, Math.cos(k.yaw)), o = -2.4 + R() * 4, x = k.x + f.x * o + (R() - .5) * 2 * Math.abs(f.z), z = k.z + f.z * o + (R() - .5) * 2 * Math.abs(f.x); inst('lit' + i % 3, paperG, litterM[i % 3], x, onWalk(x, z) ? .185 : .035, z, R() * 6, .5 + R(), 1, .4 + R()); }

// ---- Cars
const SPOTS = [[-AX + 8.05, 12], [AX - 8.05, -16], [6, SZ - 8.05], [-9, -SZ + 8.05], [AX + 8.05, 20], [-AX - 8.05, -20]].map(([x, z]) => new V3(x, 0, z));
// Nobody else gets red. That one's yours
const PAINTS = [0xe9e2d0, 0x6fa9b8, 0x1f3a63, 0xc9a24a, 0x23262c, 0x9aa3a8, 0x3f7f78, 0xd8c3a0, 0x5b6f8f, 0x8a6a45, 0xf2efe8, 0x4d6b4a];
const parked = [], nearSpot = (x, z) => (!classic && jobs.some(j=>distance(j.curb,{x,z})<9)) || SPOTS.some((p) => Math.hypot(p.x - x, p.z - z) < 8.5);
for (const s of [-1, 1]) for (const e of [-1, 1]) {
	for (let z = -88; z < 86; z += 6.4) { const x = s * AX + e * 8.05; if ((!classic && s<0 && e>0 && Math.abs(z-MID)<9) || Math.abs(Math.abs(z) - SZ) < H + 8 || nearSpot(x, z) || Math.abs(z) < 11 && s > 0 && e < 0 || R() > .68) continue; parked.push({ x, z: z + R() * .6, yaw: e < 0 ? 0 : Math.PI }); }
	for (let x = -78; x < 80; x += 6.4) { const z = s * SZ + e * 8.05; if (Math.abs(Math.abs(x) - AX) < H + 8 || nearSpot(x, z) || R() > .68) continue; parked.push({ x: x + R() * .6, z, yaw: e < 0 ? -Math.PI / 2 : Math.PI / 2 }); }
}
for (const c of parked) Object.assign(c, { kind: pick(['sedan', 'sedan', 'wagon', 'coupe']), color: pick(PAINTS) });
// No two neighbours the same colour
parked.forEach((c, i) => { for (let k = PAINTS.indexOf(c.color); parked.slice(Math.max(0, i - 4), i).some((o) => o.color === c.color); k += 3) c.color = PAINTS[(k + 3) % PAINTS.length]; });
// Traffic goes round the loop both ways, on the right
const lanes = [[AX - 5.1, SZ - 5.1, 1], [AX + 5.1, SZ + 5.1, -1], [AX - 1.7, SZ - 1.7, 1]].map(([a, b, dir]) => {
	const r = 5, P = new THREE.CurvePath(), v = (x, z) => new V3(x, 0, z);
	const c = [[a, -b], [a, b], [-a, b], [-a, -b]];   // up the east side, across the top, down, back
	for (let i = 0; i < 4; i++) {
		const [x0, z0] = c[i], [x1, z1] = c[(i + 1) % 4], [x2, z2] = c[(i + 2) % 4], dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0), ex = Math.sign(x2 - x1), ez = Math.sign(z2 - z1);
		P.add(new THREE.LineCurve3(v(x0 + dx * r, z0 + dz * r), v(x1 - dx * r, z1 - dz * r)));
		P.add(new THREE.QuadraticBezierCurve3(v(x1 - dx * r, z1 - dz * r), v(x1, z1), v(x1 + ex * r, z1 + ez * r)));
	}
	const pts = P.getSpacedPoints(600);
	if (dir < 0) pts.reverse();
	return { pts, len: P.getLength() };
});
const along = (lane, u) => { const { pts, len } = lane, f = ((u / len) % 1 + 1) % 1 * 600, i = Math.floor(f), a = pts[i], b = pts[(i + 1) % 600]; return [a.x + (b.x - a.x) * (f - i), a.z + (b.z - a.z) * (f - i)]; };
const traffic = [], positions = [];
for (let i = 0; i < 9; i++) { const lane = lanes[i % 3]; traffic.push({ lane, u: (i / 9 + .06) * lane.len, kind: i % 3 === 1 ? 'sedan' : pick(['wagon', 'coupe', 'sedan']), color: i % 3 === 1 ? 0xc98a12 : pick(PAINTS), pace: 7.5 + R() * 2 }); }
const [models] = await Promise.all([loadCars(), loadPeople()]);   // before the traffic's drawn: it wears them too
const fleetList = [...parked, ...traffic], fleet = new Fleet(scene, fleetList), HY = .66;
function startFleet() {
	for (const c of fleetList) {
		let { x, z, yaw } = c;
		if (c.lane) { c.s = c.u; c.off = false; c.want = null;[x, z] = along(c.lane, c.s); const [nx, nz] = along(c.lane, c.s + 1); yaw = Math.atan2(nx - x, nz - z); }
		c.body.setTranslation({ x, y: HY, z }, true); c.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
		c.body.setLinvel({ x: 0, y: 0, z: 0 }, true); c.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
		if (!c.lane) c.body.sleep();
		showFleet(c);
	}
}
const fm = new THREE.Matrix4(), fq = new THREE.Quaternion(), one = new V3(1, 1, 1);
// Share each post-step Rapier read between rendering, dents and pedestrian contacts.
// A body entering sleep gets one last sample. Placement refreshes the cache too.
const fleetOffset=new V3();
function showFleet(c,sleeping=false) {
	const t=c.body.translation(), r=c.body.rotation(), v=c.body.linvel();
	fq.set(r.x,r.y,r.z,r.w);
	fleet.set(c,fm.compose(fleetOffset.set(0,-HY,0).applyQuaternion(fq).add(t),fq,one));
	const yaw=2*Math.atan2(r.y,r.w);
	c.sleeping=sleeping;
	c.yawNow=yaw;
	c.velocity=v;
	// Actors can retain the contact that hit them, so never mutate an old record.
	c.contact={id:c.body,shape:kinds[c.kind],x:t.x,z:t.z,fx:Math.sin(yaw),fz:Math.cos(yaw),half:kinds[c.kind].L/2,
		vx:v.x,vz:v.z,spin:c.body.angvel().y,y:onWalk(t.x,t.z) ? .15 : 0};
}
for (const c of fleetList) {
	c.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setLinearDamping(.35).setAngularDamping(1.1));
	c.col = world.createCollider(RAPIER.ColliderDesc.cuboid(.88, HY - .02, kinds[c.kind].L / 2 - .04).setMass(900).setFriction(.55).setRestitution(.12).setCollisionGroups(interactionGroups(GROUP.CAR, GROUP.WORLD | GROUP.CAR | GROUP.DEBRIS)), c.body);
}

// The getaway car and the cruisers share the game's driving model, with new bodies on top
function makeCar(kind, color, opts) {
	const c = new Car(scene, world, { x: 0, y: 1, z: 0 }, new THREE.Group(), opts), crew = opts?.police ? [{ top: 0x1c2740, cap: 0x18213a }, { top: 0x1c2740, cap: 0x18213a }] : [{ top: 0x2a2a2e, mask: 0x151517 }, { top: 0x7a2a22, mask: 0x8f2f28 }, { top: 0x33503f, mask: 0x2f5a44 }, { top: 0x3a3f58, mask: 0xc9a03a }], g = models[kind] ? hero(kind, models[kind], crew, opts?.number) : car80(kind, color, { number: opts?.number, crew });
	g.scale.setScalar(1 / 1.5); g.position.y = -.02 / 1.5;
	c.model.add(g); c.body80 = g; c.wheels = g.userData.wheels; c.kind = kind;
	c.collider.setHalfExtents({ x: .88, y: .3, z: kinds[kind].L / 2 - .06 });
	const mats = materials(kind);
	g.children.filter((m) => m.isMesh && (m.material === mats.glass || m.userData.outline || m.material.color?.equals(new THREE.Color(color)))).forEach((m) => addXray(m, opts?.police ? 0x3f7bff : 0xff5a3c));
	g.traverse((m) => { if (m.isMesh && !m.userData.xray) m.renderOrder = 2; });   // all of it draws after its outline
	c.lean.children.filter((m) => m.geometry?.type === 'BoxGeometry' && m.material === c.tailMat).forEach((m) => { m.visible = false; });
	c.bar?.forEach((b) => { b.bulb.scale.set(1, .6, .8); b.bulb.position.set(b.side * .34, kinds[kind].H - .14, .32); b.halo.position.copy(b.bulb.position).setY(b.bulb.position.y + .1); });
	// The light bar's modelled now. Only the glow round it is still needed
	if (kind === 'patrol') { g.userData.bar = c.bar; c.bar.forEach((b) => { b.bulb.visible = false; b.halo.position.set(b.side * .36, 1.52, .05); }); }
	c.springs = new Springs();
	return c;
}
const car = makeCar('getaway', 0xb8240e, { tune: { slide: true, maxSpeed: 26 } });
// What's been bolted to it. Every number it changes goes through here
const mods = new Mods(), parts = makeParts(car), stock = { ...car.tune };
function fitted() { Object.assign(car.tune, mods.tune(stock)); car.spikeproof = mods.has('tyres'); parts.show(mods.owned); }
const cops = [0, 1].map((i) => ({ car: makeCar('patrol', 0x14171f, { police: true, number: ['84', '17'][i], tune: { engineAccel: 11.5, maxSpeed: 19.5 - i * 1.2, steerRate: 2.3 } }), on: false, hp: 3, stuck: 0, back: 0 }));
const wreckage = detachableParts(scene, world), groundShadows = contactShadows(scene);
const guidance = new Guidance();
let freeze = 0;
const copLight = [0xff2222, 0x2a55ff].map((c) => { const l = new THREE.PointLight(c, 0, 14, 1.6); scene.add(l); return l; });
Object.assign(copLight[0].shadow.camera, { near: .3, far: 26 }); copLight[0].shadow.mapSize.setScalar(512); copLight[0].shadow.bias = -.014; copLight[0].shadow.normalBias = .06;
// In high detail the two nearest street lamps throw real shadows
const lampSpots = [0, 1].map(() => { const l = new THREE.SpotLight(0xffd6a0, 0, 24, 1.2, .55, 1.5); Object.assign(l.shadow.camera, { near: 1, far: 24 }); l.shadow.mapSize.setScalar(1024); l.shadow.bias = -.0006; l.shadow.normalBias = .07; scene.add(l, l.target); return l; });
car.headlight.position.set(0, .5, -2.75); car.headlight.shadow.mapSize.setScalar(1024); Object.assign(car.headlight.shadow.camera, { near: .4, far: 34 }); car.headlight.shadow.bias = -.003; car.headlight.shadow.normalBias = .10;
const mist = new Mist(scene), blast = new Blast(scene, mist.u), rain = new Rain(scene, mist.u, { low });

// ---- People, signs, light
const voices = new Voices();
const auditions = params.has('eleven') ? new Auditions(voices) : null;
voices.auditions = auditions;
const driveSound = new DriveSound(voices, events, auditions, new SoundKit());
const BELL = new V3(12.45, 3.05, MID);
const caption = document.createElement('div');
caption.className = 'radioline'; caption.style.cssText = 'position:fixed;bottom:15%;left:50%;transform:translateX(-50%);max-width:88vw;width:max-content;padding:9px 14px;background:#0b171fef;color:#fff;border-left:3px solid #ffb858;font:600 16px system-ui;z-index:4;pointer-events:none';
document.body.append(caption);
const radio = new Radio(line => {
	caption.hidden = !line;
	caption.textContent = line ? line.name + (line.actor<4 && cops[line.actor>>1]?.driver===line.actor && !cops[line.actor>>1].dead ? ' · Car '+(line.actor<2?'84':'17') : '') + '   /   ' + line.text : '';
});
caption.hidden = true;
const dispatch = new Director(events,radio);
function unlockAudio() {
	voices.unlock();
	radio.unlock(voices.ctx,voices.out);
}
function stopAudio() { banter.cut(.25); dispatch.clear(); driveSound.clear(); auditions?.clear(); voices.clear(); }
// Phones only let sound start from a finished tap
for (const t of ['pointerdown', 'touchend', 'click']) addEventListener(t, unlockAudio);
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
const lampPosts = props.list.filter(q=>q.lamp !== undefined);
const people = new People(scene, [[-IN - 2, -IZ - 2, IN + 2, IZ + 2], [-IN - 2, -IZ - 2, IN + 2, IZ + 2], [OUT - 2, -IZ - 2, OUT + 35, IZ + 2], [-OUT - 35, -IZ - 2, -OUT + 2, IZ + 2], [-IN - 2, OZ - 2, IN + 2, OZ + 33], [-IN - 2, -OZ - 33, IN + 2, -OZ + 2], [OUT - 2, OZ - 2, OUT + 34, OZ + 33], [-OUT - 34, -OZ - 33, -OUT + 2, -OZ + 2]], low ? 48 : 84,
	{ floor: (x, z) => onWalk(x, z) ? .15 : 0, walls: near, poles: () => lampPosts.filter(q=>q.up >= .85), awnings: K.awnings, knobs });
// A bobbing pointer over any of the crew who aren't in the car
const overhead = (() => { const s = new THREE.Shape(); s.moveTo(-.34, .30); s.lineTo(0, -.04); s.lineTo(.34, .30); s.lineTo(.34, .06); s.lineTo(0, -.30); s.lineTo(-.34, .06); s.closePath(); return new THREE.ShapeGeometry(s); })();
// One each, from what they're wearing: Silas ice blue, Vern orange, Rafe green, Perry mustard
const SEAT = [0x63dcff, 0xff8a4a, 0x4fe08a, 0xffc23c];
const pointers = people.crew.map((p) => {
	const flat = (color, order) => { const m = new THREE.Mesh(overhead, new THREE.MeshBasicMaterial({ color, fog: false, depthTest: false, transparent: true })); m.renderOrder = order; m.layers.set(1); return m; };
	const m = flat(SEAT[p.seat], 6), edge = flat(0x0c0820, 5); edge.scale.set(1.34, 1.42, 1); edge.position.z = -.01; m.add(edge); m.visible = false; scene.add(m); return m;
});
// Cables slung across the streets, and everywhere a bird might sit
const perches = [];
{
	const wires = [];
	const sling = (a, b, sag) => {
		const at = (u) => new V3().lerpVectors(a, b, u).setY(a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u)), len = a.distanceTo(b);
		wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) => at(i / 10))), 20, .026, 4));
		return Array.from({ length: Math.floor((len - 5) / .42) }, (_, i) => at((2.5 + i * .42) / len)).map((p) => ({ x: p.x, y: p.y + .02, z: p.z, yaw: Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2 }));
	};
	const reach = H + SW - .1;
	for (const s of [-1, 1]) {
		for (const z of [-33, -13, 16, 33]) { const c = s * AX, tilt = (R() - .5) * 5; perches.push(sling(new V3(c - reach, 6.7, z), new V3(c + reach, 6.9, z + tilt), .8)); sling(new V3(c - reach, 6.3, z + .5), new V3(c + reach, 6.5, z + tilt + .3), .95); }
		for (const x of [-16, 3, 18]) { const c = s * SZ, tilt = (R() - .5) * 5; perches.push(sling(new V3(x, 6.7, c - reach), new V3(x + tilt, 6.9, c + reach), .8)); sling(new V3(x + .5, 6.3, c - reach), new V3(x + tilt + .3, 6.5, c + reach), .95); }
	}
	const strung = new THREE.Mesh(mergeGeometries(wires), new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: .7 }));
	strung.castShadow = true; strung.renderOrder = 3;   // after the cars, so a thin wire never triggers their outline
	K.stage.add(strung);
	// Roof edges that look over a street
	const street = (x, z) => Math.abs(x) < 72 && Math.abs(z) < 88 && (Math.abs(Math.abs(x) - AX) < H + SW && Math.abs(z) < SZ + 14 || Math.abs(Math.abs(z) - SZ) < H + SW && Math.abs(x) < AX + 14);
	for (const b of near.filter(b => !store?.boxes.includes(b))) for (const [x0, z0, x1, z1, ox, oz] of [[b.min.x, b.min.z, b.min.x, b.max.z, -1, 0], [b.max.x, b.min.z, b.max.x, b.max.z, 1, 0], [b.min.x, b.min.z, b.max.x, b.min.z, 0, -1], [b.min.x, b.max.z, b.max.x, b.max.z, 0, 1]]) {
		if (!street((x0 + x1) / 2 + ox * 3, (z0 + z1) / 2 + oz * 3)) continue;
		const n = Math.floor((Math.hypot(x1 - x0, z1 - z0) - 2) / .5);
		perches.push(Array.from({ length: n }, (_, i) => { const u = (i + 2) / (n + 3); return { x: x0 + (x1 - x0) * u - ox * .12, y: b.max.y + 1.2, z: z0 + (z1 - z0) * u - oz * .12, yaw: Math.atan2(ox, oz) }; }));
	}
}
const birds = new Birds(scene, perches, [5, 3, 1, 4, 2]);
K.flush(false);
if (!classic) setDress(props);
props.build();
const chaos = street(scene,world,people,effects,props,car,cops);
const cargo = store && makeCargo({ blood: { roll: (...a) => streaks.roll(...a) }, scene, world, car, effects, chaos, loose: people.loose, floor: (x, z) => onWalk(x, z) || Math.abs(x) > OUT || Math.abs(z) > OZ ? .15 : 0, say: (...a) => say(...a) });
events.addEventListener('building.collapse',e=>people.collapse(e.detail.position));
const garage = classic ? null : makeGarage(scene,fixed,near,walls);
const shops=classic?[]:premises(scene,fixed,near,walls,K.lights);
rain.cover(shops.map((s) => s.site));
// The pillars on the shops you can rob. They come off with the roof
for (const o of hung) { o.updateWorldMatrix(true, false); knobs.push(Object.assign(new THREE.Box3().setFromObject(o), { on: { get visible() { for (let q = o.parent; q; q = q.parent) if (!q.visible) return false; return true; } } })); }
walls?.warm([...store.fragile, ...garage.items]);
for(const shop of shops) store.replayParts.push(...shop.replayParts);
// The real thing stands where the gold box used to
if (cargo) { store.loot[3].children[0].visible = false; for (const shop of shops) shop.tokens[3].children.find((m) => m !== shop.tokens[3].userData.ring).visible = false; }
if (garage) store.replayParts.push(...garage.parts);
buildSigns(K.stage, K.signs, K.cutaway, upright);
bakeContact({ boxes: near, trunks: K.trunks, paths: [], drives: [], roads: [] });
for (const l of K.lights) {
	const s = K.signs.reduce((a, b) => (Math.hypot(b.pos.x - l.x, b.pos.z - l.z) < Math.hypot(a.pos.x - l.x, a.pos.z - l.z) ? b : a), K.signs[0]);
	if (s && Math.hypot(s.pos.x - l.x, s.pos.z - l.z) < 3) {
		// Neon wins on a wet night: full colour, and it reaches the road
		const c = signGlow(s.pick), hsl = c.getHSL({}); const lime = hsl.h > .09 && hsl.h < .22; if (!lime && hsl.h < .47 && hsl.h >= .22) hsl.h = .49;   // green neon plus an amber street lamp is lime, so green leans to teal
		c.setHSL(lime ? .085 : hsl.h, hsl.s > .15 ? lime ? .9 : 1 : hsl.s, Math.min(.62, Math.max(.52, hsl.l))); l.color = '#' + c.getHexString(); l.power *= 1.35; l.r *= 1.5;
	}
}
// Something overhead at every junction, so it isn't a hole in the town
for (const [x, z] of [[AX, SZ], [-AX, SZ], [-AX, -SZ], [AX, -SZ]]) K.lights.push({ x, z, r: 25, power: .95, color: 0xe2cfa6 });
const paintGlow = bakeGlow(K.lights);
let dirty = false;
function repaint() { dirty = true; }
paintGlow();
look.addLamps(heads);
// The pavements are wet too: a strip round the edge of every block
const paths = [];
for (const [x0, x1] of spans(AX, H)) for (const [z0, z1] of spans(SZ, H)) {
	const X0 = Math.max(x0, -AX - 60), X1 = Math.min(x1, AX + 60), Z0 = Math.max(z0, -SZ - 60), Z1 = Math.min(z1, SZ + 60);
	for (const z of [z0, z1]) if (Math.abs(z) < 100) paths.push([(X0 + X1) / 2, z + (z === z0 ? 1 : -1) * SW / 2, X1 - X0, SW, .135]);
	for (const x of [x0, x1]) if (Math.abs(x) < 100) paths.push([x + (x === x0 ? 1 : -1) * SW / 2, (Z0 + Z1) / 2, SW, Z1 - Z0 - 2 * SW, .135]);
}
look.addRoadReflections([...[-AX, AX].map((x) => [x, 0, 2 * H, 300]), ...[-SZ, SZ].flatMap((z) => [[0, z, 2 * (AX - H), 2 * H], [-AX - H - 40, z, 80, 2 * H], [AX + H + 40, z, 80, 2 * H]]), ...paths], { size: quality === 'high' ? 720 : 480, long: 2.4, bright: 7 });
let capture;
if (look.mirror) {
	wetRoad(look, rain, lotM.normalMap);
	const reflect = look.mirror.reflect;
	look.mirror.reflect = (renderer, scene, camera) => {
		if (capture === 'road') reflect(renderer, scene, camera);
	};
}

const marks = new TyreMarks(scene);
const streaks = new Blood(scene, { world, near, low, floor: (x, z) => onWalk(x, z) ? inRoom2(x, z) ? .18 : .15 : 0 });
people.street.streaks = streaks;
people.loose.roll = (o, x, z, half) => streaks.roll(o, x, z, half, 3);
people.figures.eye = { get x() { return camera.position.x; }, get y() { return camera.position.y; }, get z() { return camera.position.z; }, get wide() { return Math.tan(camera.fov * Math.PI / 360); } };
streaks.stain = (f, much) => people.figures.stain(f, much);
// Ordinary buildings are drawn a little behind their colliders. The shops aren't
streaks.inset = (p, n) => inRoom2(p.x - n.x * .6, p.z - n.z * .6) || inRoom2(p.x + n.x * .6, p.z + n.z * .6) ? 0 : .27;
function inRoom2(x, z) { return store && x > 2.8 && x < 25 && Math.abs(z - MID) < 7.7 || garage && x < -2.8 && x > -25 && Math.abs(z - MID) < 7.7 || shops.some((s) => s.site.inside({ x, z })); }
// The front of whichever car did it wears the evidence, until the rain gets it off
const gory = (id) => [car, ...cops.map((u) => u.car)].find((c) => c.body === id)?.body80.userData.gore;
streaks.onto = (x, z, dx, dz, far, s) => { for (const c of fleet.list) { const e = c.matrix.elements, a = e[12] - x, b = e[14] - z, along = a * dx + b * dz, off = Math.abs(a * dz - b * dx); if (along > .5 && along < far + 1.5 && off < 1.6 + along * .75) c.d[5] = Math.min(.95, c.d[5] + (.6 + s * .6) * (1 - along / (far + 3)) * (1 - off / (3.5 + along))); } };
streaks.touched = (id, fast) => { const g = typeof id === 'string' && (id[0] === 'c' ? cops[+id[1]]?.car : car)?.body80.userData.gore; if (g) g.y = Math.min(1, g.y + fast * .006); };
for (const name of ['building.breached', 'store.broken']) events.addEventListener(name, ({ detail }) => streaks.unmark(detail.position));

// Where to go: a ring of light turning on the road, with a slim shaft above it to spot from far off
const beamU = { c: { value: new THREE.Color() }, t: shared.uTime, uNight: shared.uNight }, beam = new THREE.Group();
{
	const glow = { uniforms: beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
	const ring = new THREE.Mesh(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...glow, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 c;uniform float t,uNight;varying vec2 p;void main(){float r=length(p),a=atan(p.y,p.x)/6.2832,w=fwidth(r)*1.2;
		float dash=smoothstep(.0,.03,abs(fract(a*12.+t*.12)-.5)-.09),line=smoothstep(.13+w,.13,abs(r-3.1))*dash,thin=smoothstep(.035+w,.035,abs(r-2.7))*.6;
		float pulse=fract(t*.55),wave=smoothstep(.3,0.,abs(r-pulse*3.))*(1.-pulse)*.35,fill=exp(-r*r*.16)*.22*smoothstep(5.,3.,r);gl_FragColor=vec4(c*mix(1.15,1.5,uNight),min(.95,line*1.2+thin+wave+fill));}`, blending: THREE.NormalBlending }));   // laid over the road, not added to it: in full sun there's nothing left to add to
	ring.position.y = .06;
	const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.55, 1.1, 15, 24, 1, true).translate(0, 7.5, 0), new THREE.ShaderMaterial({ ...glow, vertexShader: 'varying float y;varying vec3 n,v;void main(){y=position.y/15.;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);v=normalize(-q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform vec3 c;uniform float uNight;varying float y;varying vec3 n,v;void main(){float e=pow(clamp(abs(dot(n,v)),0.,1.),2.4);gl_FragColor=vec4(c*e*pow(max(0.,1.-y),1.5)*mix(1.15,.75,uNight),1.);}' }));
	for (const m of [ring, shaft]) { m.layers.set(1); m.renderOrder = 3; beam.add(m); }
}
scene.add(beam);

// ---- Changing the look
let lookAt = -1, high = false;
const pmrem = new THREE.PMREMGenerator(renderer), SIZE = quality === 'high' ? 256 : 128;
// Two copies of the street in the round: one being photographed while the other is on show
const views = [0, 1].map(() => { const rt = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(.5, 300, rt); scene.add(cam); for (const c of cam.children) { c.far = 130; c.updateProjectionMatrix(); } return { rt, cam, env: null }; });
shared.uStreet.value = views[0].rt.texture;
const shiny = new Set();
for (const k of Object.keys(kinds)) for (const m of Object.values(materials(k))) shiny.add(m);
for (const c of [car, ...cops.map((u) => u.car)]) c.body80.traverse((m) => { if (m.isMesh && m.material.isMeshStandardMaterial) shiny.add(m.material); });
for (const m of Object.values(Fleet.models)) shiny.add(m.material);
for (const m of shiny) m.userData.env = m.envMapIntensity;
let back = 1, face = 0;
function snapFaces(v, faces, hide) {
	const hidden = hide.filter((o) => o?.visible), auto = renderer.shadowMap.autoUpdate, old = renderer.getRenderTarget(), cams = v.cam.children, mips = v.rt.texture.generateMipmaps;
	hidden.forEach((o) => { o.visible = false; });
	renderer.shadowMap.autoUpdate = false;
	for (const f of faces) { v.rt.texture.generateMipmaps = f === 5; renderer.setRenderTarget(v.rt, f); renderer.clear(); renderer.render(scene, cams[f]); }
	v.rt.texture.generateMipmaps = mips;
	renderer.shadowMap.autoUpdate = auto; renderer.setRenderTarget(old);
	hidden.forEach((o) => { o.visible = true; });
}
const mine = [car.group, beam, mist.mesh];
function show(v) {
	v.env = pmrem.fromCubemap(v.rt.texture, v.env);
	for (const m of shiny) { if (!m.envMap) m.needsUpdate = true; m.envMap = v.env.texture; m.envMapIntensity = m.userData.env * (1 + look.t.night * .8); }
	shared.uStreet.value = v.rt.texture;
}
function place(v, at) { v.cam.position.set(at.x, 2.2, at.z); if (v.cam.coordinateSystem !== renderer.coordinateSystem) { v.cam.coordinateSystem = renderer.coordinateSystem; v.cam.updateCoordinateSystem(); } v.cam.updateMatrixWorld(); }
function reflectStreet(at) {
	// Car paint and glass mirror the real street, photographed from where you are
	const v = views[back];
	place(v, at);
	snapFaces(v, [0, 1, 2, 3, 4, 5], [...mine, look.mirror]);
	show(v); back = 1 - back; face = 0;
}
// High detail: keep photographing it, one side of the cube per frame
function reflectLive(at) {
	const v = views[back];
	if (face === 0) place(v, at);
	snapFaces(v, [face], [...mine, look.mirror]);
	if (++face === 6) { show(v); back = 1 - back; face = 0; }
}
function setHigh(on) {
	high = on && !low;
	if (look.bounce) look.bounce.enabled = high;
	shared.uLive.value = high ? 1 : 0;
	for (const l of [copLight[0], ...lampSpots, car.headlight]) l.castShadow = high;
	for (const l of lampSpots) l.visible = high;
	$('detail').textContent = `${low ? '' : `H: high detail ${high ? 'on' : 'off'}   `}F: faces   M: audio   P: timings`;
}
function setLook(i) {
	reflections.reset();
	lookAt = Number.isInteger(i) ? THREE.MathUtils.euclideanModulo(i, LOOKS.length) : 0;
	const [name, , t] = LOOKS[lookAt], n = t.night;
	look.setTime(name);
	shared.uWet.value = t.wet; people.raining = !!t.rain;
	if (look.mirror) look.mirror.visible = t.reflect > .2;
	const lit = n > .2;
	for (const k of Object.keys(kinds)) { const M = materials(k); M.head.emissiveIntensity = 0; M.tail.emissiveIntensity = lit ? .35 : 0; }
	bulbM[0].color.setHex(0xff2a16).multiplyScalar(1 + 2 * n); bulbM[1].color.setHex(0x3a2606); bulbM[2].color.setHex(0x08351c);
	if (look.sky.parent) { shared.uSunDir.value.set(...t.sunDir).normalize(); reflectStreet(car.group.position); }
	if (look.bounce) look.bounce.u.strength.value = 2.4 + n * .8;
}

// ---- The job loop
const state = { phase: 'pickup', bag: 0, cash: 0, drops: 0, at: null, hold: 0, bust: 0, msg: 0 };
const controls = new Controls(), input = controls.keys;
const thumbs = phone ? new Touch(input) : null;
let wheel = input;
const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'handbrake' };
let last = null, slow = 0, fade = null;
const far = (from) => SPOTS.filter((s) => s !== from && s !== last).sort((a, b) => b.distanceTo(from ?? car.group.position) - a.distanceTo(from ?? car.group.position))[Math.floor(Math.random() * 2)];
function say(text, bad = false) { const t = $('toast'); t.textContent = text; t.className = bad ? 'bad' : ''; void t.offsetWidth; t.classList.add('show'); }
function goal(phase) {
	state.phase = phase; state.hold = state.bust = 0;
	last = state.at; state.at = store && phase === 'pickup' ? new V3(heist.site.curb.x, 0, heist.site.curb.z) : far(state.at);
	beam.visible = true;
	beam.position.set(state.at.x, 0, state.at.z);
	beamU.c.value.setHex(phase === 'pickup' ? 0x59ff8f : 0xffc93c);
}
const crossings = [[AX, SZ], [-AX, SZ], [-AX, -SZ], [AX, -SZ]].map(([x, z]) => new V3(x, 0, z));
const units=classic?null:response(scene,fixed,near,car,say);
// Somewhere on a road about this far off, pointing at you, that isn't on top of anybody. hide: and not where you'd see it arrive
function kerbside(want, taken = [], hide = false) {
	const p = car.group.position; let best = null, most = Infinity;
	const test = (x, z, yaw) => { const d = Math.hypot(x - p.x, z - p.z); if (d < 24 || hide && seen(x, 1, z, 4, 40)) return; const k = Math.abs(d - want); if (k >= most) return; for (const c of fleetList) { const t = c.body.translation(); if (Math.hypot(t.x - x, t.z - z) < 5.5) return; } for (const t of taken) if (Math.hypot(t.x - x, t.z - z) < 9) return; most = k; best = { x, z, yaw }; };
	for (const s of [-1, 1]) for (const l of [-3.4, 3.4]) { for (let z = -84; z <= 84; z += 7) test(s * AX + l, z, z > p.z ? 0 : Math.PI); for (let x = -70; x <= 70; x += 7) test(x, s * SZ + l, x > p.x ? Math.PI / 2 : -Math.PI / 2); }
	return best ?? { x: AX, z: p.z > 0 ? p.z - 40 : p.z + 40, yaw: 0 };
}
function sendCops() {
	state.heat=classic?1:heatFor(state.drops);
	const p = car.group.position, taken = [];
	cops.forEach((u, i) => { const at = kerbside(34 + i * 13, taken); taken.push(at); u.car.unstash(); u.car.place(at.x, at.z, at.yaw); Object.assign(u, { on: true, lost: 0, driver: driverFor(i,state.drops), blockTime:0, pairDelay:0, regroup:null, jam:0, blockedOnce:false, search:null, cooldown:0, cool:0, shy:0, hp: state.heat > 3 ? 3 : 2, stuck: 0, back: 0, dead: 0, was: 0, wait: .4 + i * .9 + mods.head }); u.car.group.visible = true; [0, 1].forEach((k) => u.car.body80.userData.seat(k, true)); });
}
function mend(full = true) {
	losses.panes=losses.parts=losses.breaches=0;
	cargo?.clear(); car.springs.reset();
	wreckage.reset();
	for (const c of [car, ...cops.map((u) => u.car)]) c.body80.userData.gore?.set(0, 0);
	guidance.reset();
	freeze = 0;
	if (full) {
		walls?.sweep(); store?.reset(near);
		garage?.reset();
		for(const shop of shops) shop.reset();
		props.reset();
	}
	car.damage={radiator:0,wheel:0,exhaust:0};
	car.body80.userData.repair();
	for (const u of cops) u.car.body80.userData.repair();
	fleet.repair();
	lastV.clear();
}
// ---- People coming out of cars the quick way
const NAMES = names, MONEY = [0x9fc487, 0xb2d398, 0x86ab70];
const fillSeats = () => [0, 1, 2, 3].forEach((i) => car.body80.userData.seat(i, true));
const seatAt = (c, i) => { c.group.updateMatrixWorld(true); return c.body80.localToWorld(new V3(...c.body80.userData.seats[i])); };
const heading = (c) => { const f = c.forward(); return Math.atan2(f.x, f.z); };
// force: how much speed the crash took off. v: how the car was moving just before
function throwCrew(force, v, quiet) {
	const sat = people.crew.filter((p) => p.seat && !p.out).slice(0, force > 13 ? 2 : 1);
	for (const [n, p] of sat.entries()) {
		const at = seatAt(car, p.seat); car.body80.userData.seat(p.seat, false);
		people.throwOut(p, at, { x: v.x * (.62 + n * .12) + rnd() * 3, y: 5.2 + force * .16 + Math.random() * 1.5, z: v.z * (.62 + n * .12) + rnd() * 3 }, heading(car));
		effects.bits(at, new V3(v.x * .4, 4, v.z * .4), 7, 0xa9c4cc); emit('crew.ejected', { crewId: p.seat, position: point(at), velocity: { x: v.x, z: v.z } }); if (!quiet) voices.say(p, 'fly');
	}
	if (sat.length && !quiet) say(sat.length > 1 ? 'TWO THROUGH THE WINDSCREEN!' : `${NAMES[people.crew.indexOf(sat[0])]} WENT THROUGH THE WINDSCREEN!`, true);
	return sat;
}
// A few notes always get away
function leak(n, at, v) { if (state.bag > 60) { state.bag -= n * 2; people.loose.flutter(at, v, n, MONEY); } }
function clearCops() {
	units?.clear();
	for(const u of cops) releaseLoan(u);
	for(const officer of people.police) {
		officer.lunge=null;
		officer.recover=0;
		officer.tripIn=undefined;
	}
	if (cops.some(u=>u.on)) emit('police.heatChanged', { previousLevel: state.heat, currentLevel: 0 });
	state.heat=0;
	voices.clear(); for (const p of people.police) p.out = false; for (const u of cops) { u.on = false; u.car.stash(); u.car.sync(); u.car.group.visible = false; } }
function restart(keep) {
	stopAudio();
	dispatch.reset();
	replays.exit(); replays.reel.reset(); telly.reset();
	reflections.reset();
	if (!keep) { state.cash = 0; state.drops = 0; mods.clear(); fitted(); }
	mods.refill(); gadgets.clear(); rested();
	clearCops(); state.bag = 0;
	if (store) car.place(AX - 5.1, -24, Math.PI);
	else car.place(-AX - 5.1, -24, Math.PI);
	controls.clear(); slow = mega = wedged = 0; chase.glance = null;
	impactTime = recent.length = before.length = 0; marks.clear(); streaks.clear(); car.loose = car.turn = 0; flung = cool = 0; effects.clear(); blast.clear(); mist.clear(); mend();
	chase.dir.copy(car.forward());
	startFleetAway(); people.reset(); heist?.reset(); fillSeats();
	state.at = null; goal('pickup');
}
// Fade out, change something, fade back in
const losses={panes:0,parts:0,breaches:0};
events.addEventListener('vehicle.glass',()=>losses.panes++);
events.addEventListener('vehicle.partLost',()=>losses.parts++);
for(const name of ['building.breached','store.broken']) events.addEventListener(name,()=>losses.breaches++);
function busted(reason) {
	if(fade || replays.active || telly.active) return;
	const summary='GLASS BROKEN  '+losses.panes+'     PARTS LOST  '+losses.parts+'     FIXTURES SMASHED  '+losses.breaches;
	const end=()=>{
		cutTo('BUSTED',reason,()=>restart(true));
		$('damageReport').textContent=summary;
		fade.hold=2.2;
	};
	if (heist) telly.busted(end); else replays.bust(end, 'BUSTED');
}
function cutTo(title, sub, fn) { $('damageReport').textContent=''; if (fade) return; fade = { t: 0, fn, done: false }; $('cardA').textContent = title; $('cardB').textContent = sub; $('fade').className = title === 'BUSTED' ? 'on bust card' : 'on card'; }

addEventListener('keydown', (e) => {
	unlockAudio();
	if (faces.open) return;
	if (menu.open) {
		if (e.code==='KeyC' && !e.repeat) $('guide').open=!$('guide').open;
		return;
	}
	if (locker.active) { if (!e.repeat) locker.key(e.code); e.preventDefault(); return; }
	if (telly.active) { if (!e.repeat) telly.skip(); e.preventDefault(); return; }
	if (!fade && replays.key(e.code,e.repeat)) { e.preventDefault(); return; }
	if (KEYS[e.code]) { input[KEYS[e.code]] = true; if (!e.repeat) input.last = KEYS[e.code]; e.preventDefault(); }
	if (e.repeat || fade) return;
	// B: try the next town on. The buildings are made while loading, so it starts again
	if (e.code === 'KeyB') { const l = ['old', ...Object.keys(TOWNS)]; saved.town = l[(Math.max(0, l.indexOf(TOWN)) + 1) % l.length]; location.reload(); return; }
	if (auditions && e.shiftKey && /^Digit[1-4]$/.test(e.code)) {
		const actor = people.crew[Number(e.code.at(-1)) - 1];
		voices.say(actor.out ? actor : { ...driver, kind: 'crew', seat: actor.seat, voice: actor.voice }, 'audition');
		return;
	}
	if (e.code === 'Escape' || e.code==='KeyC') { e.preventDefault(); pauseGame(e.code==='KeyC'); return; }
	if (e.code === 'KeyE') input.action = true;
	if (e.code === 'KeyG') input.send = true;
	if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.nitro = true;
	if (e.code === 'KeyQ') input.oil = true;
	if (e.code === 'KeyR') restart();
	if (POINT[e.code]) callOut(1, POINT[e.code]);
	if (e.code === 'KeyM') say({ on: 'AUDIO ON', clean: 'VOICES ON, POLITE', off: 'AUDIO OFF' }[voices.next()]);
	if (e.code === 'KeyM' && voices.mode === 'off') { dispatch.clear(); driveSound.clear(); }
	if (e.code === 'KeyF') faces.show(true);
	if (e.code === 'KeyT') setLook(lookAt + 1);
	if (e.code === 'KeyH') setHigh(!high);
	if (e.code === 'KeyP') { stages = !stages; $('fps').style.display = stages ? 'block' : 'none'; card.ms = {}; intervals.reset(); frames=since=0; }
});
addEventListener('keyup', (e) => { if (KEYS[e.code]) input[KEYS[e.code]] = false; });
addEventListener('blur', () => { controls.clear(); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.zoom = zoomFor(camera.aspect); camera.updateProjectionMatrix(); SHARPEST = ceiling(); resizeView(); resolution.reset(); });

// Tidy up the last few degrees when the car is already nearly in line with its road. Kept gentle: it must never feel like the game is steering
car.eased = true;
car.assist = (c, f) => {
	const p = c.group.position, z = Math.abs(f.z) > Math.abs(f.x), mid = z ? Math.sign(p.x) * AX : Math.sign(p.z) * SZ;
	if (Math.abs((z ? p.x : p.z) - mid) > H) return 0;
	const s = Math.sign(z ? f.z : f.x), turn = z ? f.x * s : -f.z * s;
	return -turn * 1.2 * (1 - THREE.MathUtils.smoothstep(Math.abs(turn), .09, .2));
};
const chase = new ChaseCamera(camera, car);
// Masonry goes up in dust. Everything else just goes up
for (const name of ['building.breached', 'building.collapse']) events.addEventListener(name, ({ detail: d }) => {
	const big = d.kind === 'brick' ? 1 : d.kind === 'sign' ? .7 : .35, n = Math.round(3 + big * 8);
	for (let i = 0; i < n; i++) mist.puff({ x: d.position.x + rnd() * 2, y: .5 + Math.random() * 1.8, z: d.position.z + rnd() * 3 }, { x: rnd() * 5, y: .5 + Math.random() * 1.3, z: rnd() * 5 }, { size: .4 + Math.random() * .4, grow: 1.7, life: 1 + Math.random() * 1.3, alpha: .16 + .2 * big, bright: 1.5, drag: 2.4 });
});
events.addEventListener('street.blast',({detail:{position:p}})=>{
	blast.boom({x:p.x,y:Math.max(.5,p.y),z:p.z});
	effects.scorch(p,8,onWalk(p.x,p.z)?.15:0);
	chase.shake(.9*Math.max(0,1-Math.hypot(p.x-car.group.position.x,p.z-car.group.position.z)/45));
});

// Is anything built between two points on the ground?
function blocked(a, b, y = 1, yb = y, grow = 1.4) {
	return obstructed(near,a,b,y,yb,grow);
}
// The next place to head for to get from p to somewhere, round the block by the shortest way if there's a building between
function wayTo(p, you, near = 4) {
	if (!blocked(p, you, 1, 1, .5)) return you;
	let best = 1e9, to = you;
	for (const [i, k] of crossings.entries()) {
		if (p.distanceTo(k) < near || blocked(p, k, 1, 1, .4)) continue;
		let d = p.distanceTo(k);
		d += blocked(k, you, 1, 1, .4) ? Math.min(...[1, 3].map((s) => { const n = crossings[(i + s) % 4]; return k.distanceTo(n) + n.distanceTo(you) + (blocked(n, you, 1, 1, .4) ? 90 : 0); })) : k.distanceTo(you);
		if (d < best) { best = d; to = k; }
	}
	return to;
}
function report(u,kind) {
	emit('police.incident',{kind,officerId:u.driver,position:point(u.car.group.position)});
}
function salvage(u,dt) {
	const officer=people.police[u.driver];
	if (u.loan) {
		const body=u.loan.body;
		const pos=new V3().copy(body.translation());
		steerLoan(body,wayTo(pos,car.group.position,6),dt);
		return;
	}
	if (!officer.out || officer.mode!=='up' || officer.pos.distanceTo(car.group.position)<14 || people.crewOut.length) return;
	u.cooldown-=dt;
	if (u.cooldown>0) return;
	u.cooldown=.4;
	const loan=u.search=findLoan(officer,parked,people.canSee);
	if (!loan || officer.pos.distanceTo(loan.body.translation())>2.65) return;
	loan.borrower=u.driver;
	u.loan=loan;
	officer.out=false;
	officer.lunge=null;
	emit('police.incident',{kind:'borrow',officerId:u.driver,position:point(officer.pos)});
}
function patrolContact(dt) {
	const [a,b]=cops;
	if (!a.on || !b.on || a.dead || b.dead) return;
	a.pairDelay=Math.max(0,(a.pairDelay ?? 0)-dt);
	const close=a.car.group.position.distanceTo(b.car.group.position)<5.6;
	a.jam=close && a.car.horizontalSpeed()<1 && b.car.horizontalSpeed()<1 &&
		car.horizontalSpeed()>5 ? (a.jam ?? 0)+dt : 0;
	if(!close || a.pairDelay) return;
	let contact=false;
	world.contactPair(a.car.collider,b.car.collider, m=>{ if(m.numSolverContacts()>0) contact=true; });
	if (!contact) return;
	const loss=Math.max(a.was-a.car.horizontalSpeed(),b.was-b.car.horizontalSpeed());
	if(loss>3 || a.jam>1.2) {
		const blocker=splitPatrol(a,b);
		if(blocker) report(blocker,'leak');
		emit('police.collision',{position:point(a.car.group.position)});
		emit('police.incident',{kind:loss>3?'friendly':'jam',officerId:a.driver,partnerId:b.driver});
		a.pairDelay=5;
	}
}
// Out of the chase, and out of the car
function wreck(u) {
	const c = u.car, p = c.group.position; u.dead = 1; u.hp = 0;
	report(u,'wrecked'); earn('wreck'); effects.bits(p.clone().setY(1), new V3(0, 5, 0), 14, 0x22252c); chase.shake(.7);
	// And out they come
	const f = c.forward();
	for (const k of [0, 1]) { const at = seatAt(c, k); c.body80.userData.seat(k, false); if (people.police[u.driver ^ k].out) continue; voices.say(people.police[u.driver ^ k], 'fly'); people.throwOut(people.police[u.driver ^ k], at, { x: f.x * (5 + u.was * .35) + rnd() * 5, y: 6.5 + Math.random() * 2.5, z: f.z * (5 + u.was * .35) + rnd() * 5 }, heading(c)); emit('police.ejected', { officerId: u.driver ^ k, position: point(at) }); }
}
// Nose first and quick enough hurts them. With the ram bar on, once is enough
function ramming() {
	const f = car.forward(), p = car.group.position, v = before.at(-1) ?? { x: 0, z: 0 };
	for (const u of cops) { if (!u.on || u.dead) continue; const q = u.car.group.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > 6.5 || (dx * f.x + dz * f.z) / d < .55) continue; const w = u.ran ?? { x: 0, z: 0 }; if (((v.x - w.x) * dx + (v.z - w.z) * dz) / d < 7.5) continue; let hit = false; world.contactPair(car.collider, u.car.collider, (m) => { if (m.numSolverContacts() > 0) hit = true; }); if (!hit) continue; if (mods.has('ram')) { effects.crashSparks(q); wreck(u); } else if ((u.cool ?? 0) <= 0) { effects.crashSparks(q); u.cool = .8; u.shy = 3; if (--u.hp <= 0) wreck(u); } }
}
function driveCop(u, dt) {
	const c = u.car, p = c.group.position, you = car.group.position;
	if ((u.wait -= dt) > 0) { c.update({ handbrake: true }, dt); return; }
	if (u.dead) { salvage(u,dt); c.update({ handbrake: true }, dt); return; }
	const gap = p.distanceTo(you), yours = car.horizontalSpeed(); c.tune.maxSpeed = keen(gap, yours, state.heat);
	// He's had his go. He drops back, thinks about it, and comes again. And while the cops aren't too cross, only one has a go at a time
	u.shy = Math.max(0, (u.shy ?? 0) - dt); if (gap < 5.2 && u.shy <= 0 && yours > 4) u.near = (u.near ?? 0) + dt; else u.near = 0; if (u.near > .5) { u.near = 0; u.shy = 4.2 - state.heat * .6; }
	const other = cops.find((o) => o !== u), turn2 = state.heat < 3 && other.on && !other.dead && gap < 17 && other.car.group.position.distanceTo(you) < gap;
	if (yours > 6 && (u.shy > 0 && gap < 15 || turn2)) c.tune.maxSpeed = Math.min(c.tune.maxSpeed, Math.max(7, yours * (gap < 9 ? .7 : .95))); c.tune.engineAccel = 15 + 9 * Math.min(1, gap / 40);
	// Lost you round three corners: turn up again nearer, where nobody was looking
	u.lost = gap > 62 ? (u.lost ?? 0) + dt : 0; if (u.lost > 1.6 && !seen(p.x, 1, p.z, 4, 40)) { const at = kerbside(40, [], true); c.place(at.x, at.z, at.yaw); c.body.setLinvel({ x: -Math.sin(at.yaw) * 14, y: 0, z: -Math.cos(at.yaw) * 14 }, true); u.lost = u.stuck = u.back = 0; u.was = 14; return; }
	const headingCar=car.forward(), dx=p.x-you.x, dz=p.z-you.z;
	const ahead=dx*headingCar.x+dz*headingCar.z, side=dx*headingCar.z-dz*headingCar.x;
	const recovery=regroupCommand(u,dt);
	const move=plan(u.driver,p.distanceTo(you),car.horizontalSpeed(),side,ahead);
	// Air observations give the second cruiser an intercept target.
	const intercept=units?.air.visible && u===cops[1] && p.distanceTo(you)>16;
	const lead=you.clone().addScaledVector(headingCar,intercept?Math.min(car.horizontalSpeed()*1.1,19):move.forward);
	lead.x+=headingCar.z*move.lateral;
	lead.z-=headingCar.x*move.lateral;
	// Nothing to head off when you're parked: come and get you
	const target=car.horizontalSpeed()<2 || blocked(you,lead,1,1,.5) ? you : lead;
	u.tactic=move.tactic;
	if (!recovery && !u.blockedOnce && move.tactic==='block' && target===lead && ahead<22 && Math.abs(side)<2.7) {
		u.blockedOnce=true;
		u.blockTime=2.3;
		report(u,'block');
	}
	if (u.blockTime>0) {
		u.blockTime-=dt;
		if (ahead < -3) { report(u,'leak'); u.blockTime=0;
			u.regroup={age:0,hold:.28,left:side>0,reverse:true}; }
	}
	const f=c.forward();
	const rush=garage && !recovery && move.tactic==='ram' &&
		rushEntrance(p,you,f,c.horizontalSpeed(),p.x>0?store.fragile:garage.items);
	const to = (rush ? you : wayTo(p,target,7)).clone();
	const want = to.sub(p).setY(0), dist = want.length(); want.normalize();
	const turn = f.x * want.z - f.z * want.x, face = f.dot(want), cmd = { up: true, left: turn < -.08, right: turn > .08, down: false, handbrake: false };
	if (face < .75 && c.horizontalSpeed() > patrol[u.driver].brake) { cmd.up = false; cmd.down = true; }
	if (!rush && p.distanceTo(you) < 7 && car.horizontalSpeed() < 2) { cmd.up = false; cmd.down = c.forwardSpeed > 1; }
	u.stuck = c.horizontalSpeed() < 1.2 && cmd.up ? u.stuck + dt : 0;
	// Nosed into something: back off with the wheel turned, collect yourself, then go round it. The other way next time.
	// The pause is on purpose. It's the gap you get away through
	if (u.stuck > .8) { u.stuck = 0; u.back = 3.1; u.way = -(u.way ?? 1); }
	if (u.back > 0 && !recovery) {
		u.back -= dt; const left = u.way > 0;
		if (u.back > 1.9) Object.assign(cmd, { up: false, down: true, left, right: !left, handbrake: false });
		else if (u.back > .9) Object.assign(cmd, { up: false, down: false, handbrake: true });
		else Object.assign(cmd, { up: true, down: false, left: !left, right: left });
	}
	if (u.blockTime>0) Object.assign(cmd,{up:false,down:false,handbrake:true});
	if(recovery) {
		u.stuck=u.back=0;
		Object.assign(cmd,{up:false,down:false,left:false,right:false},recovery);
	}
	c.update(cmd, dt);
	// A hard enough smash puts it out of the chase
	const now = c.horizontalSpeed();
	u.cool = (u.cool ?? 0) - dt;
	if (u.was - now > 5 && u.cool <= 0 && !cmd.down) {
		u.cool = .8; u.shy = 3; effects.crashSparks(p);
		if (--u.hp <= 0) wreck(u);
	}
	u.was += (now - u.was) * Math.min(1, dt * 12);
}

// ---- Money for driving like that
const hustle = new Hustle(), passed = new Map(); let heatTime = 0, steps = 0, sliding = 0, shoveOff = 0, onTail = 0;
function earn(kind, k) { if (fade || !heist || heist.robbing) return; hustle.add(kind, k); emit('hustle.add', { kind, count: hustle.count, position: point(car.group.position) }); }
const within = (e, d) => e.detail.position && Math.hypot(e.detail.position.x - car.group.position.x, e.detail.position.z - car.group.position.z) < d;
for (const [type, kind, d] of [['street.impact', 'smash', 7], ['store.broken', 'glass', 9], ['building.breached', 'wall', 9], ['street.blast', 'blast', 30]]) events.addEventListener(type, (e) => { if (within(e, d)) earn(kind); });
events.addEventListener('vehicle.landed', (e) => { if (e.detail.speed > 4) earn('air'); });
// Hitting a cop car is work, not an accident
events.addEventListener('vehicle.crash', (e) => { if (e.detail.impactSpeed < 9.5 || !hustle.count || hustle.kind === 'wreck') return; const v = hustle.lose(); if (v > 100) { say(`DROPPED $${v}`, true); emit('hustle.lost', { amount: v, position: point(car.group.position) }); } });
function work(dt) {
	const p = car.group.position, v = car.horizontalSpeed(), f = car.forward(), t = shared.uTime.value;
	// Past somebody's door handles without touching them
	if (v > 12) for (const c of [...traffic, ...cops.filter((u) => u.on && !u.dead).map((u) => u.car)]) { const q = c.group ? c.group.position : c.body.translation(), dx = q.x - p.x, dz = q.z - p.z, a = dx * f.x + dz * f.z, s = Math.abs(dx * f.z - dz * f.x); if (Math.abs(a) < 2 && s < 3.1 && s > 1.6 && (passed.get(c) ?? 0) < t) { passed.set(c, t + 3); const w = c.body.linvel(); if (Math.hypot(w.x - f.x * v, w.z - f.z * v) > 8) earn('miss'); } }
	if ((car.loose ?? 0) > .32 && v > 8 && car.grounded) { const was = sliding; sliding += dt; if (Math.floor(sliding / .7) > Math.floor(was / .7)) earn('slide'); }
	else if (sliding > 0 && (car.loose ?? 0) < .2) { const time = reward(sliding); sliding = 0; if (time && wheel.up) { shoveOff = time; emit('slide.boost', { time, position: point(p) }); } }
	if (shoveOff > 0) { shoveOff -= dt; const l = car.body.linvel(), s = l.x * f.x + l.z * f.z; if (s < car.tune.maxSpeed * 1.16 && car.grounded) car.body.setLinvel({ x: l.x + f.x * 13 * dt, y: l.y, z: l.z + f.z * 13 * dt }, true); }
	onTail = state.phase === 'run' && v > 11 && cops.some((u) => u.on && !u.dead && u.car.group.position.distanceTo(p) < 9) ? onTail + dt : 0; if (onTail > 1.1) { onTail = 0; earn('tail'); }
	const paid = hustle.update(dt); if (paid) { state.bag += paid; emit('hustle.bank', { amount: paid, position: point(p) }); }
	if (state.phase === 'run') { heatTime += dt; if (heatTime > HEAT) hotter(); }
}
// The longer you're out here, the more people are looking, and the more it's worth
function hotter() {
	heatTime = 0; steps++; const was = state.heat; state.heat = Math.min(4, was + 1); units.deploy(state.heat, state.at);
	for (const u of cops) { const d = people.police[u.driver], e = people.police[u.driver ^ 1]; if (!u.dead || d.out || e.out) continue; releaseLoan(u); const at = kerbside(46, [], true); u.car.body80.userData.repair(); for (const k of [0, 1]) u.car.body80.userData.seat(k, true); u.car.place(at.x, at.z, at.yaw); Object.assign(u, { dead: 0, hp: 3, was: 0, wait: .3, stuck: 0, back: 0, cool: 1 }); }
	say(`MORE HEAT  •  THE DROP NOW PAYS +${steps * 25}%`, true); if (state.heat !== was) emit('police.heatChanged', { previousLevel: was, currentLevel: state.heat });
}
function rested() { hustle.clear(); heatTime = steps = sliding = shoveOff = onTail = 0; passed.clear(); }
// ---- The two parts with a button on them
const gadgets = (() => {
	const slickM = new THREE.MeshPhysicalMaterial({ color: 0x06070a, roughness: .07, metalness: .2, clearcoat: 1, clearcoatRoughness: .03, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [120, 620], envMapIntensity: 1.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
	const blob = (seed) => { const s = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 1 + .13 * Math.sin(a * 3 + seed) + .09 * Math.sin(a * 5 + seed * 2.3) + .05 * Math.sin(a * 9 + seed * 4); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); };
	const slicks = [0, 1, 2, 3, 4, 5].map((i) => { const m = new THREE.Mesh(blob(i * 1.7 + .4), slickM); m.visible = false; m.receiveShadow = true; m.userData.r = 0; scene.add(m); return m; });
	let next = 0, shove = 0, clock = 0; const victims = new Map();
	function on(x, z) { return slicks.some((m) => m.visible && m.userData.t > .12 && Math.hypot(m.position.x - x, m.position.z - z) < m.userData.r * .95); }
	// Taken before the robbery sees the buttons, because it clears them all
	const cmd = { nitro: false, oil: false };
	function press(c) { for (const k in cmd) if (c?.[k]) { cmd[k] = true; c[k] = input[k] = false; } }
	function step(dt) {
		clock += dt; const f = car.forward(), p = car.group.position;
		if (cmd.nitro) { cmd.nitro = false; if (shove <= 0 && mods.use('nitro')) { shove = 1.5; chase.shake(.5); effects.puffs && mist.puff(car.body80.localToWorld(new V3(0, .4, -2.7)), { x: -f.x * 6, y: 1, z: -f.z * 6 }, { size: .5, grow: 3, life: .8, alpha: .4, bright: 3, drag: 2 }); emit('gadget.used', { kind: 'nitro', position: point(p) }); } }
		if (cmd.oil) { cmd.oil = false; if (mods.use('oil')) { const m = slicks[next++ % slicks.length], at = p.clone().addScaledVector(f, -4.1); m.position.set(at.x, onWalk(at.x, at.z) ? .175 : .036, at.z); m.rotation.y = Math.random() * 6; m.userData.t = 0; m.visible = true; m.scale.setScalar(.1); emit('gadget.used', { kind: 'oil', position: point(at) }); } }
		if (shove > 0) {
			shove -= dt; const v = car.body.linvel(), s = v.x * f.x + v.z * f.z, most = car.tune.maxSpeed * 1.38;
			if (s < most && car.grounded) { const a = 21 * dt; car.body.setLinvel({ x: v.x + f.x * a, y: v.y, z: v.z + f.z * a }, true); }
		}
		parts.burn(shove > 0 ? Math.min(1, shove * 4) : shoveOff > 0 ? Math.min(.55, shoveOff * 3) : 0, clock);
		for (const m of slicks) if (m.visible) { m.userData.t += dt; m.userData.r = 2.35 * (1 - Math.exp(-m.userData.t * 5)) + .1; m.scale.set(m.userData.r, 1, m.userData.r * 1.1); }
		for (const u of cops) if (u.on && !u.dead && u.car.horizontalSpeed() > 4 && !(u.car.slip > 0) && on(u.car.group.position.x, u.car.group.position.z)) { u.car.slip = 1.7; u.car.spin = (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 2); u.car.slick = (u.car.slick ?? 0) + 1; say(`UNIT ${['84', '17'][cops.indexOf(u)]} HAS FOUND THE OIL`); earn('oil'); emit('police.slipped', { unit: cops.indexOf(u), position: point(u.car.group.position) }); }
		for (const c of traffic) { const t = c.body.translation(); if (c.oiled > clock || !on(t.x, t.z)) continue; c.oiled = clock + 4; c.off = true; const v = c.body.linvel(); if (Math.hypot(v.x, v.z) > 2) c.body.setAngvel({ x: 0, y: rnd() * 14, z: 0 }, true); }
	}
	const rest = () => { shove = 0; parts.burn(0, 0); cmd.nitro = cmd.oil = false; };
	return { step, press, rest, on, slicks, clear() { rest(); for (const m of slicks) m.visible = false; for (const c of traffic) c.oiled = 0; }, get shoving() { return shove > 0 || shoveOff > 0; },
		// What to write on the screen: [name, key, how many are left]
		list: () => ['nitro', 'oil'].filter((id) => mods.has(id)).map((id) => [id, mods.left[id]]) };
})();
let geared = '', hushed = false, filmed = false, chained = '';
const recent = [], before = [];
let impactTime = 0, cool = 0, flung = 0, wedged = 0, smokeT = 0;
// What sliding tyres leave behind: rubber on the road and smoke in the air, or a sheet of water when it's wet
const corner = new V3(), owed = [0, 0];
function tyres(dt) {
	const w = shared.uWet.value, lay = (c, id, x, z, k) => {
		c.group.localToWorld(corner.set(x, 0, z));
		const walk = onWalk(corner.x,corner.z);
		marks.wheel(id,corner.x,corner.z,k,walk ? .185 : .032);
		streaks.roll(id,corner.x,corner.z);
	};
	for (const [i, x] of [-.77, .77].entries()) {
		const [rear, front] = car.scrub ?? [0, 0];
		lay(car, 'r' + i, x, 1.38, rear); lay(car, 'f' + i, x, -1.32, front);
		if (rear < .12) { owed[i] = 0; continue; }
		const v = car.body.linvel(), f = car.forward(), burn = car.burning ? 1 : 0, kick = burn ? 3.2 : .8;
		car.group.localToWorld(corner.set(x, -.12, 1.55));
		for (owed[i] += dt * rear * (burn ? 40 : 30); owed[i] > 1; owed[i]--) {
			const at = { x: corner.x + rnd() * .35, y: corner.y, z: corner.z + rnd() * .35 };
			mist.puff(at, { x: v.x * .22 - f.x * kick + rnd() * 1.5, y: .35 + Math.random() * .9, z: v.z * .22 - f.z * kick + rnd() * 1.5 }, { size: .5, grow: 2.6 + rear * 1.5 + Math.random() * 1.3, life: (1.5 + Math.random() * 1.7) * (1 - .35 * w), alpha: (.20 + .24 * rear) * (1 - .25 * w), bright: 1.5 + 3.5 * look.t.night ** 2, drag: 1.7 });
			if (w > .4 && Math.random() < .5) mist.puff(at, { x: v.x * .3 - f.x * (kick * 1.6) + rnd() * 4, y: 1.6 + Math.random() * 1.8, z: v.z * .3 - f.z * (kick * 1.6) + rnd() * 4 }, { size: .22, grow: 1, life: .4 + Math.random() * .25, alpha: .3, bright: 2.1 + 3 * look.t.night, drag: 2.6 });
		}
	}
	for (const [n, u] of cops.entries()) for (const [i, x] of [-.77, .77].entries()) lay(u.car, `c${n}${i}`, x, 1.4, u.on ? THREE.MathUtils.clamp((u.car.lateralSpeed - 2) / 4, 0, 1) : 0);
}
const underShop = p=>p.x>0 && p.x<27 && Math.abs(p.z-MID)<8.2;
function strikeBuildings(c,velocity,actor) {
	const p=c.group.position;
	for(const shop of shops) if(distance(p,shop.site)<21) shop.smash(world,c,velocity,effects,chaos,actor);
	if(Math.abs(p.z-MID)>11 || Math.abs(p.x)>29) return;
	if(p.x>0) store.smash(world,c,velocity,near,effects,chaos,actor);
	else garage.smash(world,c,velocity,effects,chaos,actor);
}
function step(dt, present = true) {
	world.timestep = dt;
	const v = car.body.linvel(), p = car.group.position;
	recent.push(Math.hypot(v.x, v.z)); before.push({ x: v.x, z: v.z, dt });
	impactTime += dt;
	while (before.length > 1 && impactTime - before[0].dt >= 14 / 60) {
		impactTime -= before.shift().dt; recent.shift();
	}
	gadgets.press(controls.commands[0]);
	if (!fade) { heist?.actions(you, dt); units?.update(dt); }
	const held = fade || state.phase === 'loading' || heist?.robbing || people.crew[0].out ||
		heist?.humansOut.some(q => distance(q.pos, p) > 21);
	wheel = held ? { handbrake: true } : controls.commands[0];
	car.update(wheel, dt); if (!held && heist) { gadgets.step(dt); work(dt); } else gadgets.rest();
	wedged = !held && !((car.loose ?? 0) > .2) && (wheel.up || wheel.down) && car.horizontalSpeed() < 1.5 ? wedged + dt : 0;
	if (wedged > .55) { wedged = 0; const f = car.forward().multiplyScalar(wheel.up ? 9 : -8); car.body.setLinvel({ x: f.x, y: 0, z: f.z }, true); v.x = f.x; v.z = f.z; }
	cargo?.step(dt);
	for (const u of cops) if (u.on) driveCop(u, dt);
	// Traffic keeps to its lane until somebody hits it
	// One Rapier read per vehicle. Self has zero distance ahead.
	positions.length=0;
	for (const c of traffic) positions.push(c.body.translation());
	positions.push(car.group.position);
	for (const u of cops) if (u.on) positions.push(u.car.group.position);
	// Drivers hold back from a robbery, in every lane, rather than crawling through the middle of it
	if (heist?.robbing) { const p = car.group.position; for (let x = AX - H + 1.5; x < AX + H; x += 3) positions.push({ x, z: p.z }); }
	for (let i=0;i<traffic.length;i++) {
		const c=traffic[i];
		if (c.off) continue;
		const t = positions[i], l = c.body.linvel(), r = c.body.rotation(), yaw = 2 * Math.atan2(r.y, r.w);
		if (c.want && Math.hypot(l.x - c.want.x, l.z - c.want.z) > 3.2) { c.off = true; continue; }
		const fx = Math.sin(yaw), fz = Math.cos(yaw);
		const wait = queued(t,positions,fx,fz);
		c.v = (c.v ?? 0) + ((wait ? 0 : c.pace) - (c.v ?? 0)) * Math.min(1, dt * (wait ? 5 : 1.5));
		c.s += c.v * dt;
		const [x, z] = along(c.lane, c.s), [ax, az] = along(c.lane, c.s + 2.2), dx = ax - x, dz = az - z, n = Math.hypot(dx, dz) || 1, turn = Math.atan2(dx, dz) - yaw;
		c.want = { x: dx / n * c.v + (x - t.x) * 3, y: 0, z: dz / n * c.v + (z - t.z) * 3 };
		c.body.setLinvel(c.want, true); c.body.setAngvel({ x: 0, y: Math.atan2(Math.sin(turn), Math.cos(turn)) * 6, z: 0 }, true);
	}
	if (garage && !fade) for(const u of cops) if(u.on) u.entrySpeed=u.car.body.linvel();
	for (const u of cops) if (u.on) u.ran = u.car.body.linvel();
	world.step(); ramming();
	car.sync(); for (const u of cops) if (u.on) u.car.sync();
	patrolContact(dt);
	props.update(dt);
	wreckage.update(dt);
	walls?.step(dt);
	streaks.update(dt, shared.uWet.value * (look.t?.rain ? 1 : .35));
	for (const c of [car, ...cops.map((u) => u.car)]) { const g = c.body80.userData.gore; if (g?.x || g?.y) { const k = dt * (look.t?.rain ? .02 : .004); g.x = Math.max(0, g.x - k); g.y = Math.max(0, g.y - k * 2); } }
	if (garage && !fade) {
		store.spans.step(dt,near,chaos);
		garage.spans.step(dt,near,chaos);
		strikeBuildings(car,v,'getaway');
		for(const u of cops) if(u.on) strikeBuildings(u.car,u.entrySpeed,'police');
		cargo?.after(dt, (o, speed) => strikeBuildings(o, speed, 'cargo'));
	}
	for (const c of fleetList) {
		const sleeping=c.body.isSleeping();
		if(sleeping && c.sleeping) continue;
		showFleet(c,sleeping);
		if(sleeping) continue;
		const k = knock(c,c.velocity,c.yawNow);
		if (k && !fade && (!c.lane || c.off || k.deep > .2)) fleet.dent(c, k.at, k.deep);
	}
	for (const c of [car, ...cops.filter((u) => u.on).map((u) => u.car)]) {
		const f = c.forward(), k = knock(c, c.body.linvel(), Math.atan2(f.x, f.z));
		if (k && c === car && mods.knock < 1) { k.deep *= mods.knock; k.speed *= .5 + .5 * mods.knock; }
		if (k && !fade) {
			c.body80.userData.dent(k.at, k.dir, k.deep);
			if(c===car) mechanicalDamage(car.damage,k);
			const pane=paneFor(k);
			if(pane && c.body80.userData.panes[pane].visible) {
				c.body80.userData.panes[pane].visible=false;
				const at=c.body80.localToWorld(new V3(Math.sign(k.at.x)*.58,1.22,k.at.z*.46));
				const incoming=c===car?v:c.body.linvel();
				effects.bits(at,new V3(incoming.x*.35,2.2,incoming.z*.35),24,0xa7dfef);
				emit('vehicle.glass',{pane,position:point(at)});
			}
			wreckage.hit(c, k, c === car ? v : c.body.linvel());
			if (c === car && cool <= 0) {
				freeze = freezeTime(k.speed);
				chase.shake(k.deep * 1.65);
				if (k.deep > .29) effects.bits(c.body80.localToWorld(k.at.clone()), new V3(0,2,0), 12, 0xb0cfde);
			}
		}
		c.body80.userData.ride(dt,c.body.linvel(),f,present);
	}

	// Crashes
	cool -= dt;
	const lost = recent[0] - car.horizontalSpeed();
	if (cool <= 0 && lost > 6.5 + 4 * (car.loose ?? 0) && !wheel.down) {
		emit('vehicle.crash', { vehicleId: 'getaway', impactSpeed: lost, position: point(p) });
		people.notice(p);
		cool = .7; effects.crashSparks(p.clone().addScaledVector(car.forward(), 2.2)); chase.shake(Math.min(1, lost / 14));
		effects.bits(p.clone().addScaledVector(car.forward(), 2.2).setY(.8), new V3(0, 4, 0), Math.round(lost), 0x8a8d90);
		birds.startle(p.x, p.z, 26 + lost);
		if (lost > 12) slow = .5;
		if (Math.random() < .4) leak(5, p.clone().setY(1.6), { x: before[0].x * .5, y: 3, z: before[0].z * .5 });
	}
	// Only a flat-out smash sends anyone through the windscreen
	flung -= dt; navigate(dt);
	if (flung <= 0 && lost > mods.hold && !wheel.down && !fade && state.phase !== 'loading') { flung = 3; slow = .7; const big = huge(lost), sat = throwCrew(big ? Math.max(14, lost) : lost, before[0], big); if (big) megaCrash(sat[0]); if (sat.length) leak(14, p.clone().setY(1.6), { x: before[0].x * .5, y: 4, z: before[0].z * .5 }); }
	tyres(dt);
	smokeT += dt; if (smokeT > .09) { smokeT = 0;
		if(car.damage.radiator>.28) {
			const at=p.clone().addScaledVector(car.forward(),1.8).setY(1.12);
			mist.puff(at,{x:v.x*.18,y:1.8,z:v.z*.18},{size:.3,grow:1.35,life:1.1,alpha:.38*car.damage.radiator,bright:1.9,drag:2});
		}
		if(car.damage.wheel>.45 && car.horizontalSpeed()>9 && Math.random()<.24)
			effects.crashSparks(car.body80.localToWorld(new V3(car.damage.side*.86,.17,car.damage.front ? 1.52 : -1.42)));
		for (const u of cops) if (u.on && u.dead) mist.puff(u.car.group.localToWorld(new V3(rnd() * .3, .9, -1.8)), { x: .5, y: 2.2, z: .2 }, { size: .4, grow: 2.2, life: 1.9, alpha: .5, bright: .4, drag: .8 }); }
	if (!fade) {
		people.update(dt, vehicles(), gossip, you, present || !!freeze);
		heist?.update(dt, you, people.police);
		if (heist) guidance.update(dt, state.phase, distance(p, state.at), heist.loot.filter(s => s.taken).length + state.bag);
		if(!replays.active) job(dt, p);
	}
}
function job(dt, p) {
	if (fade) return;
	const speed = car.horizontalSpeed(), there = Math.hypot(p.x - state.at.x, p.z - state.at.z) < 5;
	if (heist?.robbing && heist.alert && !people.police.some(q => q.out)) {
		const u = cops.find(c => c.on && !c.dead && c.car.group.position.distanceTo(p) < 11);
		if (u) {
			const officer = people.police[u.driver ^ 1];
			u.car.body80.userData.seat(1, false);
			officer.out = true;
			officer.pos.copy(u.car.group.position).addScaledVector(u.car.forward(), 3);
		}
	}
	if (!store && state.phase === 'pickup' && there && speed < 3) { state.phase = 'loading'; state.hold = 0; say('GRAB IT ALL!'); }
	if (state.phase === 'loading') {
		state.hold += dt; state.bag = Math.min(1, state.hold / 2.6) * (900 + state.drops * 250);
		if (state.hold > 2.6) { state.bag = Math.round(state.bag); say('COPS! MAKE THE DROP', true); sendCops(); emit('police.heatChanged',{currentLevel:1,previousLevel:0}); goal('run'); }
	} else if (state.phase === 'run') {
		if (there && speed < 9 && !heist?.humansOut.length) {
			state.bag += hustle.lose(); const extra = (cargo?.value ?? 0) + Math.round(state.bag * (mods.bonus + stay(steps) - 1)); state.cash += Math.round(state.bag) + extra; state.drops++; state.bag += extra;
			const next = (lookAt + 1) % LOOKS.length;
			const left = people.crewOut.map((q) => NAMES[people.crew.indexOf(q)]);
			const site = heist && nextJob(state.drops), told = heist && telly.before(site, state.drops), sum = `JOB ${(state.drops - 1) % 4 + 1} DONE  +$${Math.round(state.bag)}${state.drops%4===0?'  •  SPREE COMPLETE':''}  •  HEAT ${heatFor(state.drops)}${left.length ? `\n${left.join(' AND ')} HAD TO GET THE BUS` : ''}`;
			// Only stop the show for something worth seeing
			const ready = replays.drop, three = heist ? mods.offer() : [];
			ready(()=>{ const on = () => { cutTo(heist ? told.title : `DROP ${state.drops} MADE  +$${Math.round(state.bag)}`, heist ? told.line : `NEXT: ${LOOKS[next][1]}`, () => { cheer = 1; state.bag = 0; clearCops(); effects.clear(); blast.clear(); mist.clear(); replays.reel.reset(); mend(classic); people.reset(); heist?.reset(); goal('pickup'); fillSeats(); startFleetAway(); setLook(next); mods.refill(); gadgets.clear(); rested(); }); if (heist) { $('damageReport').textContent = sum; fade.hold = 1.6; } };
				if (three.length) { clearCops(); mend(classic); locker.open(three, `JOB ${(state.drops - 1) % 4 + 1} PAID $${Math.round(state.bag)}. SPEND IT BEFORE ANYONE ASKS`, on); } else on(); }, heist ? `GOT AWAY WITH $${Math.round(state.bag).toLocaleString('en-US')}` : `DROP ${state.drops} MADE`);
			return;
		}
		const caught = cops.some((u) => u.on && !u.dead && u.car.group.position.distanceTo(p) < 7) && speed < 2.2 || speed < 2.2 && people.police.some((q) => q.out && q.mode === 'up' && q.pos.distanceTo(p) < 3.4);
		state.bust = caught ? state.bust + dt : Math.max(0, state.bust - dt * 2);
		if (state.bust > 4) busted(`THEY TOOK THE $${Math.round(state.bag)}`);
	}
}
// Put the street back without dropping a car on top of you
function startFleetAway() { startFleet(); const p = car.group.position; for (const c of traffic) { let n = 0; while (n++ < 20) { const [x, z] = along(c.lane, c.s); if (Math.hypot(x - p.x, z - p.z) > 16) break; c.s += 9; } const [x, z] = along(c.lane, c.s), [ax, az] = along(c.lane, c.s + 1), yaw = Math.atan2(ax - x, az - z); c.body.setTranslation({ x, y: HY, z }, true); c.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true); showFleet(c); } }

// Is a thing worth drawing? Always if it's close, since it may cast a shadow or be mirrored; otherwise only if on screen.
const frustum = new THREE.Frustum(), sight = new THREE.Matrix4(), orb = new THREE.Sphere();
function seen(x, y, z, r, d = Math.hypot(x - chase.focus.x, z - chase.focus.z)) { if (d < 26) return true; if (d > 105) return false; orb.center.set(x, y, z); orb.radius = r; return frustum.intersectsSphere(orb); }
people.seen = seen;
people.canSee = (from,to) => !blocked(from,to,1.55,1,.05);
// Shadows of buildings are kept, not redrawn. The siren's is drawn in six directions, so only cars and people go into it.
const shadows = new KeptShadows(renderer, K.stage, [look.sun, ...lampSpots]);
let still = null;
shadows.only.set(copLight[0], () => { if (!still) { const live = new Set(people.groups.flatMap((g) => g.far ? [g.mesh, g.far] : [g.mesh])); for (const l of fleet.lots) for (const m of l.big) live.add(m); for (const u of [car, ...cops.map((q) => q.car)]) u.group.traverse((m) => live.add(m)); still = []; scene.traverse((m) => { if (m.isMesh && m.castShadow && !live.has(m)) still.push(m); }); } return still; });
let hole = 0, tick = 0, sprayT = 0, steamT = 0;
const white = new THREE.Color(0xffffff), flashCol = new THREE.Color(), rnd = () => Math.random() - .5;
function vapour(dt, lead, n) {
	const wet = shared.uWet.value, tail = car.group.localToWorld(new V3(0, .5, 2.5));
	// Tyres lift the water off the road behind every moving car
	sprayT += dt;
	if (wet > .4 && sprayT > .035) {
		sprayT = 0;
		for (const c of [car, ...cops.filter((u) => u.on).map((u) => u.car)]) {
			const v = c.body.linvel(), s = Math.hypot(v.x, v.z); if (s < 5 || onWalk(c.group.position.x, c.group.position.z)) continue;
			for (const x of [-.75, .75]) mist.puff(c.group.localToWorld(new V3(x + rnd() * .3, -.15, 1.9)), { x: v.x * .42 + rnd() * 1.5, y: .5 + s * .07, z: v.z * .42 + rnd() * 1.5 }, { size: .35, grow: 1.1 + s * .06, life: .55 + s * .018, alpha: .14 + s * .016, bright: 1.7 });
		}
		for (const c of traffic) { if (c.off || (c.v ?? 0) < 5 || Math.random() < .55) continue; const t = c.body.translation(), v = c.body.linvel(), q = Math.hypot(v.x, v.z) || 1; mist.puff({ x: t.x - v.x / q * 2.1, y: .25, z: t.z - v.z / q * 2.1 }, { x: v.x * .4, y: .7, z: v.z * .4 }, { size: .6, grow: 1.4, life: .7, alpha: .26, bright: 1.6 }); }
	}
	// Steam from the manholes
	steamT += dt;
	if (steamT > .16 && look.timeName !== 'noon') { steamT = 0; for (const [x, z] of holes) if (Math.hypot(x - chase.focus.x, z - chase.focus.z) < 60) mist.puff({ x: x + rnd() * .4, y: .1, z: z + rnd() * .4 }, { x: .5 + rnd() * .4, y: 1.5 + Math.random(), z: .25 + rnd() * .4 }, { size: .4, grow: 2.6, life: 2.4 + Math.random(), alpha: .24, bright: 1.4, drag: .5 }); }
	flashCol.copy(lead?.car.bar[0].on ? copLight[0].color.clone().setHex(0xff3a2a) : white.clone().setHex(0x3a66ff));
	mist.update(dt, look.t, [lead ? lead.car.group.position : tail, lead ? .25 + 1.1 * n : 0, flashCol], [tail, input.handbrake || input.down ? .9 : .35 * n]);
}
// Which side of a car took a knock. push: the change in speed it was given.
function dentAt(push, k) { const l = Math.hypot(push.x, push.z) || 1, x = -push.x / l, z = -push.z / l, t = Math.min(.9 / Math.max(.001, Math.abs(x)), 2.42 / Math.max(.001, Math.abs(z))); return { at: new V3(x * t, .62, z * t), dir: new V3(-x, 0, -z), deep: THREE.MathUtils.clamp(k, 0, .38) }; }
const lastV = new Map();
function knock(c, v, yaw80) {
	// yaw80: which way the model's nose points
	const was = lastV.get(c) ?? { x: v.x, z: v.z }, dx = v.x - was.x, dz = v.z - was.z, hit = Math.hypot(dx, dz);
	lastV.set(c, { x: v.x, z: v.z });
	if (hit < 2.6) return null;
	const s = Math.sin(yaw80), k = Math.cos(yaw80);
	return { ...dentAt({ x: dx * k - dz * s, z: dx * s + dz * k }, (hit - 1.5) * .045), speed: hit };
}
// Every car a person might be hit by, or land on
function vehicles() {
	const all = [], f = chase.focus, add = (body, x, z, fx, fz, half, more) => { const v = body.linvel(); all.push({ id: body, x, z, fx, fz, half, vx: v.x, vz: v.z, spin: body.angvel().y, y: onWalk(x, z) ? .15 : 0, ...more }); };
	for (const c of [car, ...cops.filter((u) => u.on).map((u) => u.car)]) { const p = c.group.position, d = c.forward(); add(c.body, p.x, p.z, d.x, d.z, kinds[c.kind].L / 2, { you: c === car, cop: c !== car, shape:kinds[c.kind] }); }
	for (const c of fleetList) {
		const t=c.contact;
		if (Math.abs(t.x-f.x)<=75 && Math.abs(t.z-f.z)<=75) all.push(t);
	}
	const towed = cargo?.contact(0); if (towed) all.push(towed);
	return all;
}
const you = {
	grip(i) {
		const f = car.forward(), side = i%2 ? -1.08 : 1.08;
		car.body80.userData.cabin.seats[i].open = .32;
		const at = car.group.position.clone().addScaledVector(f, car.body80.userData.seats[i][2]);
		at.x += f.z*side; at.z -= f.x*side;
		return { at, spin:car.body.angvel().y, velocity:car.body.linvel() };
	},
	get pos() { return car.group.position; }, get speed() { return car.horizontalSpeed(); }, way: (p) => wayTo(p, car.group.position), seat: (i) => seatAt(car, i) };
const route = (a, b) => !blocked(a,b,1,1,.5) ? b : heist.site.way(a,b) ?? wayTo(a,b);
let robberies = 0, twisted = null;
// Cash on the floor, and a light over the pile that's worth having
const loose = [0, 1, 2].map(() => { const g = new THREE.Group(), pile = new THREE.Mesh(new THREE.BoxGeometry(.62, .26, .4), new THREE.MeshStandardMaterial({ color: 0x5f9a63, roughness: .8 })), band = new THREE.Mesh(new THREE.BoxGeometry(.16, .28, .42), new THREE.MeshStandardMaterial({ color: 0xf1e7c8, roughness: .8 })), ring = new THREE.Mesh(new THREE.RingGeometry(.83, .94, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4dffae })); pile.position.y = band.position.y = .36; ring.position.y = .24; g.add(pile, band, ring); g.visible = false; scene.add(g); return g; });
const gleam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .7, 3.6, 20, 1, true).translate(0, 2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc93c).multiplyScalar(1.6), transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide })); gleam.visible = false; gleam.layers.set(1); scene.add(gleam);
function extras(open) {
	const piles = heist?.loot.filter((s) => s.extra) ?? []; loose.forEach((g, i) => { const s = piles[i]; g.visible = !!s && open && !s.taken; if (s) { g.position.set(s.x, 0, s.z); g.rotation.y = s.x * 3; } });
	const hot = heist?.loot.find((s) => s.hot && !s.taken); gleam.visible = !!hot && open; if (hot) gleam.position.set(hot.x, 0, hot.z);
	if (heist?.twist && !heist.told && state.phase === 'pickup' && !fade && distance(car.group.position, heist.site.curb) < 30) { heist.told = true; say(heist.twist.line); }
}
const heist = store && new Heist(people.crew, controls, state, {
	say, route, clear: (a, b) => !blocked(a, b, 1, 1, .1),
	indoors: p => (heist?.site.inside ?? underShop)(p),
	// The first one's straight. After that, who knows
	twist: () => { if (!robberies++) return null; const t = deal(twisted, Math.random()); twisted = t.id; return t; },
	haul: (p, amount) => cargo.take(p, heist.site, amount), aboard: (p) => cargo.aboard(p),
	beam: on => { beam.visible = on; },
	alarm: () => { sendCops(); emit('police.heatChanged', { previousLevel: 0, currentLevel: state.heat }); },
	escape: () => {
		goal('run');
		units.deploy(state.heat,state.at);
		say(['','MAKE THE DROP','SPIKES AT THE DROP','SWAT + SPIKES • TAKE THE OPEN LANE','AIR SUPPORT • SWAT + SPIKES'][state.heat]);
	},
	bust: () => busted('THE WHOLE CREW GOT PINCHED'),
	exit: q => {
		car.body80.userData.seat(q.seat, false);
		const f = car.forward(), door = side => { q.pos.copy(you.pos).addScaledVector(f, q.seat < 2 ? .88 : -.88); q.pos.x += f.z * side; q.pos.z -= f.x * side; };
		const side = q.seat % 2 ? 1.65 : -1.65;
		// Nobody opens a door into a passing car. Climb across and use the other one
		const room = s => { door(s); return Math.min(9, ...vehicles().filter(c => !c.you && Math.hypot(c.vx, c.vz) > 1.5).map(c => Math.hypot(c.x - q.pos.x, c.z - q.pos.z))); };
		door(room(side) >= room(-side) ? side : -side);
		q.pos.y = people.floor(q.pos.x, q.pos.z);
		q.want.panic = 0;
	}
});
if (heist) {
	you.loadedSpeed = q => q.haul ? 5 : heist.site.id==="liquor" && q.cash ? 4.4 : 7.6;
	you.steer = (q, dt, walls) => heist.steer(q, you, chase.dir, dt, walls);
	you.way = p => route(p, you.pos);
	you.pursuit = cop => {
		const unit=cops[Math.floor(cop.badge/2)];
		if(unit.dead && unit.driver===cop.badge && !unit.loan && !people.crewOut.length && cop.pos.distanceTo(you.pos)>=14) {
			if(unit.search && (!unit.search.body.isSleeping() || unit.search.borrower!=null)) unit.search=null;
			if(unit.search) {
				const pos=new V3().copy(unit.search.body.translation());
				return {pos,loan:true,way:()=>pos};
			}
		}
		const target = people.crewOut.filter(q => !q.cuffed && !q.hop).sort((a,b) => distance(a.pos, cop.pos) - distance(b.pos, cop.pos))[0];
		if (target) {
			const aim=target.pos.clone();
			if(cop.badge===3) aim.addScaledVector(target.vel,.65);
			if(cop.badge===1 && cop.pos.distanceTo(aim)>5) {
				// Kit steals the inside line from a partner already closing on the same runner.
				const dale=people.police[0];
				if(dale.out && dale.mode==='up' && dale.pos.distanceTo(aim)<8 && dale.pos.distanceTo(cop.pos)<5)
					aim.lerp(dale.pos,.45);
				const dx=aim.x-cop.pos.x,dz=aim.z-cop.pos.z,n=Math.hypot(dx,dz)||1;
				aim.x+=dz*2/n; aim.z-=dx*2/n;
			}
			return {pos:target.pos, runner:true, way:p=>route(p,people.canSee(target.pos,aim)?aim:target.pos)};
		}
	};
}
// Once in a while a really big one stops the world: everything crawls, and so does the swearing
const MEGA = 3.6; let mega = 0, megaWait = 6;
const huge = (lost) => lost > 13.5 && megaWait <= 0 && Math.random() < .65;
// Whoever's sitting in the car, as far as shouting goes
const sitting = [0, 1, 2, 3].map((i) => ({ out: true, kind: 'crew', seat: i, get pos() { return car.group.position; }, get f() { const p = car.group.position, a = this.a ??= new Array(45).fill(0); a[0] = p.x; a[1] = p.y + 1.6; a[2] = p.z; return { p: a, look: {} }; } })), driver = sitting[0];
// A passenger's direction pad shouts directions while they're in the car. Outside it's for walking
const POINT = { KeyI: 'up', KeyK: 'down', KeyJ: 'left', KeyL: 'right' }, PAD = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' }, held = {};
function callOut(i, way) { if (!people.crew[i]?.out && !fade && state.phase !== 'loading') voices.point(sitting[i], i, way); }
function passengers(pads) {
	for (const pad of pads) { const i = pad ? controls.seats.indexOf(pad.index) : -1; if (i > 0) for (const k in PAD) { const id = pad.index + '.' + k, on = !!pad.buttons[k]?.pressed; if (on && !held[id]) { unlockAudio(); callOut(i, PAD[k]); } held[id] = on; } }
}
function megaCrash(who = driver) {
	mega = MEGA; megaWait = 45 + Math.random() * 45; flair = 0; voices.say(who, 'mega'); const at = new V3(), a = who.f.p; chase.shake(.6);
	chase.glance = { t: 0, time: .95, much: .62, at: () => { const q = who.f.p; return who === driver ? at.set(q[0], q[1], q[2]) : at.set(q[24], q[25], q[26]); } };
}
// The crew's director hears about everything that happens and decides who says something about it
const banter = new Banter(voices), inCar = () => sitting.map((q, i) => people.crew[i].out ? null : q), onFoot = () => people.crew.map((q) => q.out && (q.mode === 'up' || q.cuffed) ? q : null);
voices.onpoint = () => banter.cut(.25);
{ const play = radio.play.bind(radio); radio.play = (id, now, mood) => { const length = play(id, now, mood); banter.heard(id, length); return length; }; }
let robbed = 0, waitingFor = 0, cheer = 0, passedAt = 1e9, bump = 0, alone = 0, tailed = 0;
events.addEventListener('job.started', () => { robbed = 0; });
events.addEventListener('loot.grabbed', ({ detail: e }) => { if (!robbed) { robbed = 1; banter.remark('rob', { seat: e.crewId }); } });
events.addEventListener('police.heatChanged', ({ detail: e }) => { if (e.currentLevel) { waitingFor = 5; banter.remark('cops'); } });
events.addEventListener('crew.arrested', ({ detail: e }) => banter.remark('cuffed', { seat: e.crewId }));
events.addEventListener('crew.rescued', ({ detail: e }) => banter.remark('freed', { seat: e.crewId, beat: .2 }));
// The bigger the crash, the longer the silence, and the calmer whoever breaks it
events.addEventListener('vehicle.crash', ({ detail: e }) => { cargo?.hit(Math.min(1, e.impactSpeed / 14), before[0] ?? car.body.linvel()); banter.crash(Math.min(1, e.impactSpeed / 14), e.impactSpeed > 10.9); banter.remark('hit', { odds: .6, beat: .1, first: e.impactSpeed > 10 ? 0 : null }); });
events.addEventListener('cargo.loaded', ({ detail: e }) => banter.remark(`cargo-${e.kind}`, { beat: 1.2 }));
events.addEventListener('cargo.hit', () => banter.remark('cargo-hurt', { beat: .5, odds: .6 }));
events.addEventListener('cargo.lost', () => banter.remark('cargo-gone', { beat: .9 }));
// What the crew can see out of the windows
function lookAround(dt) {
	const p = car.group.position, f = car.forward(), v = car.horizontalSpeed();
	for (const c of traffic) { const t = c.body.translation(), q = c.body.linvel(), m = car.body.linvel(), d = Math.hypot(t.x - p.x, t.z - p.z), fast = Math.hypot(q.x - m.x, q.z - m.z); if (d < 3.3 && fast > 15 && !c.off) banter.remark('close', { beat: .4 }); }
	let near = null, dist = 24; for (const u of cops) if (u.on && !u.dead) { const d = u.car.group.position.distanceTo(p); if (d < dist) { dist = d; near = u; } }
	if (near && tailed < shared.uTime.value) { const at = whereabouts(p, f, near.car.group.position); if (at !== 'ahead') banter.remark(`cops-${at}`, { odds: .6 }); } if (near) tailed = shared.uTime.value + 5;
	if (state.phase === 'pickup' && state.at) {
		const d = state.at.distanceTo(p); if (d < 34 && d > 15 && passedAt > 60 && v > 5 && whereabouts(p, f, state.at) === 'ahead') banter.remark(`there-${side(p, f, heist?.site.loot[0] ?? CURB)}`, { odds: .5 });
		passedAt = Math.min(passedAt, d); if (passedAt < 13 && d > 25 && v > 8) { passedAt = 1e9; banter.remark('passed'); }
	} else passedAt = 1e9;
	alone = !people.crew[0].out && [1, 2, 3].every((i) => people.crew[i].out) && !heist?.robbing ? alone + dt : 0; if (alone > 1.8 && alone - dt <= 1.8) banter.remark('alone', { seat: 0 });
	// Potholes come out in their voices
	const y = car.body.linvel().y; voices.shake((y - bump) * .09); bump = y;
}
function direct(dt) {
	const p = car.group.position, busy = fade || replays.active || flung > 0 || mega > 0 || heist?.robbing || state.phase === 'loading' || state.bust > 0; if (!busy) lookAround(dt);
	if (cheer && !busy) { cheer = 0; banter.nextChat = Math.max(banter.nextChat, voices.clock + 5); banter.remark('away'); }
	// The driver, waiting for somebody
	if (heist?.alert && heist.robbing && !people.crew[0].out && people.crewOut.length && (waitingFor -= dt) < 0) { waitingFor = 14; banter.remark('late', { seat: 0 }); }
	const chased = cops.some((u) => u.on && !u.dead && u.car.group.position.distanceTo(p) < 34);
	banter.tick(dt, { people: inCar(), outside: onFoot(), calm: !busy, start: !chased && !dispatch.queue.length && !(state.phase === 'pickup' && state.at?.distanceTo(p) < 12), been: state.drops > 0 || state.phase === 'run' });
}
let astray = 0, nearest = 1e9;
// ---- Showing the way
const satnav = new Route(), SIGNS = { ahead: 'M12 2 21 21 12 16.5 3 21Z', right: 'M4 22V12.5C4 8.4 7.4 6 11 6h3V1.6L22.6 8.6 14 15.6V11h-2.6C9.6 11 9 11.8 9 13.2V22Z', around: 'M19 22V9.5C19 5 16 2.4 12 2.4S5 5 5 9.5V13H1.4L7.6 21l6.2-8H9.8V9.6c0-1.8.7-2.6 2.2-2.6s2.2.8 2.2 2.6V22Z' }; SIGNS.left = SIGNS.right;
voices.wayIs = () => leg.turn;   // so nobody shouts "left" at a right turn
let leg = { turn: null, distance: 0 }, shown = null, guided = 0;
// Arrows on the road, running round the corner you want
const roadArrows = new THREE.InstancedMesh(new THREE.ShapeGeometry(new THREE.Shape([[0, 1], [1.05, -.25], [1.05, -.95], [0, .25], [-1.05, -.95], [-1.05, -.25]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }), 9);
roadArrows.setColorAt(0, new THREE.Color()); roadArrows.frustumCulled = false; roadArrows.renderOrder = .97; roadArrows.layers.set(1); roadArrows.visible = false; scene.add(roadArrows);
const chevron = new THREE.Object3D(), tone = new THREE.Color();
function showWay(dt) {
	const p = car.group.position; if (!state.at || fade) { roadArrows.visible = false; return; } leg = satnav.plan(p, car.forward(), state.at);
	const on = leg.turn && leg.corner && !heist?.robbing && state.phase !== 'loading' && leg.distance < 60 + car.horizontalSpeed() * 1.5; guided += ((on ? 1 : 0) - guided) * Math.min(1, dt * 6); if (on) guide = bend(leg);
	roadArrows.visible = guided > .02 && !!guide; if (!roadArrows.visible) return; const t = shared.uTime.value * 1.6;
	guide.forEach((q, i) => { chevron.position.set(q.x, .062, q.z); chevron.rotation.set(0, q.yaw, 0); chevron.scale.setScalar(.95); chevron.updateMatrix(); roadArrows.setMatrixAt(i, chevron.matrix); const k = .5 + .9 * Math.max(0, 1 - Math.abs(((t * 9 - i) % 9 + 9) % 9 - 1.5) / 2.2); roadArrows.setColorAt(i, tone.setHex(state.phase === 'run' ? 0xffb52e : 0x4dff92).multiplyScalar(k)); });
	roadArrows.instanceMatrix.needsUpdate = roadArrows.instanceColor.needsUpdate = true; roadArrows.material.opacity = guided * .85;
}
let guide = null;
function navigate(dt) {
	if (!state.at || state.phase === 'loading') return; const p = car.group.position, d = Math.hypot(state.at.x - p.x, state.at.z - p.z), v = car.horizontalSpeed();
	astray = d < nearest - .5 || v < 6 ? 0 : astray + dt; nearest = astray > 0 ? Math.min(nearest, d) : d;
	if (astray > 4) { astray = 0; nearest = d; banter.remark('lost', { odds: .7 }); } else if (v > 18 && car.loose > .6) banter.remark('fast', { odds: dt * .8 });
}
// How fast time is passing: seconds of game for so many real ones
function tempo(real) {
	slow = Math.max(0, slow - real); launched -= real; chase.real = real; megaWait -= real; mega = Math.max(0, mega - real); voices.real = real;
	const crawl = Math.min(1, (MEGA - mega) / .10) * Math.min(1, mega / .35);
	return real * (1 - .7 * Math.min(1, slow / .25)) * (mega > 0 ? 1 - .87 * crawl : 1);
}
// Slow it down and lean in on somebody in the air. The camera never looks away from the road while you're driving
// Anybody who leaves a car in a hurry, yours or theirs: slow it down and go in for a proper look, then straight back to the road
let launched = 0;
function launch(who) {
	const at = new V3(), q = who?.f?.p; if (!q || mega > 0 || launched > 0 || !isFinite(q[24]) || Math.hypot(q[24] - car.group.position.x, q[26] - car.group.position.z) > 45) return;
	launched = 2.4; slow = Math.max(slow, 1.15); flair = 0; chase.glance = { t: 0, time: 1.45, much: 1, close: .6, real: true, at: () => at.set(q[24], q[25], q[26]) };
}
events.addEventListener('crew.ejected', ({ detail: e }) => launch(people.crew[e.crewId]));
events.addEventListener('person.burst', ({ detail: e }) => { launched = 0; launch(e.who); say(pickOne(['THAT’S A LOT OF BLOOD', 'HE HAD A LOT IN HIM', 'SOMEBODY GET A MOP', 'IT’S JUST A SCRATCH', 'IS IT SUPPOSED TO DO THAT?'])); });
events.addEventListener('police.ejected', ({ detail: e }) => launch(people.police[e.officerId]));
function marvel(who, force) { if (force < 9 || flair > 0) return; flair = 5; slow = Math.max(slow, .75); }
let felled = 0, felledAt = 0;
function combo() {
	const t = shared.uTime.value; felled = t - felledAt < 2.2 ? felled + 1 : 1; felledAt = t;
	if (felled >= 3) { say(felled < 5 ? 'STRIKE!' : felled < 8 ? 'BOWLED THEM OVER!' : 'NOBODY LEFT STANDING!'); return true; }
	return false;
}
let flair = 0;   // a good one earns a beat of slow motion and a closer look, but not every time
const pickOne = (l) => l[Math.floor(Math.random() * l.length)];
const SORRY = ['WATCH IT!', 'EXCUSE ME!', 'HE WAS NEARLY HOME', 'THAT WILL SMART', 'MIND YOUR BACK!', 'NOTHING BROKEN. PROBABLY'];
// What the street has to say about it
function gossip(what, who, c, force) {
	if (what==='hit' || what==='ride' || what==='bowled' || what==='boing')
		replays.event(what==='ride'?'Hood ornament':what==='boing'?'Trampoline':'Strike!',8,who.pos,who);
	if (['hit', 'ride', 'bowled'].includes(what) && force > 7) { const g = gory(c?.id); if (g) g.x = Math.min(1, g.x + .22 + force * .012); }
	// What they have to say about it
	if ((c?.you || c?.tow) && who.kind !== 'crew' && ['hit', 'bowled', 'ride'].includes(what)) banter.remark(who.mascot ? 'hotdog' : 'person', { beat: .9 });
	if (['hit', 'off', 'bowled', 'trip'].includes(what)) voices.say(who, 'fly');
	if (what === 'ride') voices.say(who, 'fly'); if (what === 'dive' || what === 'yelp') voices.say(who, 'dive');
	if (what === 'rant' && Math.random() < .8) voices.say(who, 'rant'); if (what === 'mumble' && Math.random() < .4) voices.say(who, 'dive');
	if (['tada', 'cool', 'bow', 'jelly', 'faint'].includes(what)) voices.say(who, what);
	if (what === 'thud' && !who.doll?.grip) voices.land(who, force); if (what === 'boing') voices.bounce(who);
	if (what === 'thud' && who.pos.distanceTo(chase.focus) < 60) {
		const p = who.f.p, wet = shared.uWet.value;
		for (let i = 0; i < 4; i++) mist.puff({ x: p[24] + rnd() * .6, y: .15, z: p[26] + rnd() * .6 }, { x: rnd() * 5, y: .5 + wet * 1.6, z: rnd() * 5 }, { size: .22, grow: .8 + force * .07, life: .45 + Math.random() * .3, alpha: .2 + .12 * wet, bright: 1.7 + 2.5 * look.t.night, drag: 3 });
	}
	if (what === 'ride') { chase.shake(.3); say(who.mascot ? 'HOT DOG ON THE ROOF' : pickOne(['YOU HAVE A PASSENGER', 'HE IS NOT LETTING GO', 'ROOM FOR ONE MORE'])); }
	if (what === 'off') { flair = 0; marvel(who, 12); }
	if (what === 'bowled' && c?.you) combo();
	if (what === 'aboard') { who.f.lost = 0; heist?.aboard(who); car.body80.userData.seat(who.seat, true); if (!heist?.robbing) say(`${NAMES[who.seat]}'S BACK IN`); }
	if (what === 'hit' && c.you) {
		chase.shake(.25); combo(); marvel(who, force);
		if (who.kind === 'cop') say('SORRY, OFFICER'); else if (who.kind !== 'crew') { state.cash = Math.max(0, state.cash - 25); if (felled < 3) say(`${who.mascot ? 'ONE HOT DOG, TO GO' : SORRY[Math.floor(Math.random() * SORRY.length)]}  -$25`, true); }
	}
}
function draw(dt, elapsed = dt) {
	shared.uTime.value += dt;
	const n = look.t.night, p = car.group.position;
	flair -= dt; camera.fov += (42 + 12 * Math.min(1, car.horizontalSpeed() / 27) ** 2 + (gadgets.shoving ? 6 : 0) - (mega > .3 ? 23 : launched > 1.1 ? 12 : flair > 3.6 ? 10 : 0) - camera.fov) * (1 - Math.exp(-(mega > .3 ? 30 : launched > 1.1 ? 22 : flair > 3.6 ? 7 : 3) * dt)); camera.updateProjectionMatrix();
	car.animate(dt, wheel, n > .2 ? n : 0);
	for (const [i,w] of car.wheels.entries()) {
		const bent = Math.sign(w.position.x) === car.damage.side && (w.position.z>0) === car.damage.front;
		w.rotation.z = bent ? car.damage.wheel * (.13+.085*Math.sin(w.rotation.x)) * car.damage.side :
			Math.sin(w.rotation.x)*car.body80.userData.cabin.bent[i^1];
	}
	const braking = (wheel.down && car.forwardSpeed > .5) || wheel.handbrake;
	car.body80.userData.tail.emissiveIntensity = braking ? 4 : n > .2 ? 1.2 : 0; car.body80.userData.head.emissiveIntensity = n > .2 ? 3 : 0;
	// Cars ride up a little on the pavement
	// Cars ride up on the pavement, and hop if they hit the kerb at speed
	for (const c of [car, ...cops.filter((u) => u.on).map((u) => u.car)]) {
		const v = c.body.linvel(), up = onWalk(c.group.position.x, c.group.position.z), fast = c.horizontalSpeed(), S = c.springs;
		if (up !== c.kerbed) { if (c.kerbed !== undefined && fast > 5) S.kick(up ? .5 + fast * .105 : fast * .05, (Math.random() - .5) * .8, fast * .02); c.kerbed = up; }
		c.high = (c.high ?? 0) + ((up ? .15 : 0) - (c.high ?? 0)) * Math.min(1, dt * 14);
		S.step(dt, v, c.forward(), c.load ?? undefined); S.pose(c.lean, c.wheels, c.high); if (c === car && S.landed > 4) cargo?.hit(.2 + S.landed * .04, v);
		if (S.landed > 2.2) {
			const q = c.group.position; for (let i = 0; i < 6; i++) mist.puff({ x: q.x + rnd() * 2, y: .1, z: q.z + rnd() * 3 }, { x: rnd() * 5, y: .5, z: rnd() * 5 }, { size: .2, grow: 1.2, life: .4, alpha: .16, bright: 1.6, drag: 3 });
			if (c === car) { chase.shake(Math.min(.35, S.landed * .05)); emit('vehicle.landed', { speed: S.landed, position: point(q) }); }
		}
	}
	if (cargo) { if (state.phase === 'pickup' || heist.robbing) cargo.show(heist.site, heist.loot[3]); cargo.draw(dt); }
	const lead = cops.filter((u) => u.on && !u.dead).sort((a, b) => a.car.group.position.distanceTo(p) - b.car.group.position.distanceTo(p))[0];
	for (const u of cops) if (u.on) { u.car.animate(dt, {}, 0); if (!u.dead) u.car.siren(dt, n); else for (const b of u.car.bar) { b.halo.scale.setScalar(.01); b.bulb.material.color.setHex(0x1a1a1e); } u.car.body80.userData.head.emissiveIntensity = n > .2 && !u.dead ? 3 : 0; }
	copLight.forEach((l, i) => { l.intensity = lead && lead.car.bar[i].on ? 10 + 55 * n : 0; if (lead) l.position.copy(lead.car.group.position).setY(2.6); });
	if (high) { const red = lead?.car.bar[0].on; copLight[0].color.setHex(red ? 0xff2222 : 0x2a55ff); copLight[0].intensity = lead ? 14 + 80 * n : 0; copLight[0].distance = 26; copLight[1].intensity = 0; } else { copLight[0].color.setHex(0xff2222); copLight[0].distance = 14; }
	vapour(dt, lead, n);
	const moving = [car, ...cops.filter((u) => u.on && !u.dead).map((u) => u.car)].map((c) => { const v = c.body.linvel(); return { x: c.group.position.x, z: c.group.position.z, vx: v.x, vz: v.z }; });
	birds.update(dt, moving);
	camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
	fleet.sync(seen, chase.focus.x, chase.focus.z);

	pointers.forEach((m, i) => { const q = people.crew[i]; m.visible = q.out; if (q.out) { m.position.set(q.pos.x, Math.max(q.pos.y, q.f.p[1] - 1) + 2.5 + Math.sin(shared.uTime.value * 5) * .15, q.pos.z); m.quaternion.copy(camera.quaternion); m.material.color.setHex(q.cuffed || q.caught >= 1.1 && Math.sin(shared.uTime.value * 30) > 0 ? 0xff1b19 : SEAT[q.seat]); } });
	effects.update(dt); blast.update(dt);
	const glare = blast.light(effects.flash.position); if (glare) { effects.flash.color.setHex(0xff8a3a); effects.flash.intensity = glare; }
	// Rise over whatever is in the way, rather than staring at a roof
	let rise = 1;
	for (const l of [0, .35, .7]) { const b = 17.5 - 6 * l; if (!blocked({ x: p.x - chase.dir.x * b, z: p.z - chase.dir.z * b }, p, 12.2 + 11 * l, 1, .4)) { rise = l; break; } }
	// Only for something that stays in the way. A corner you're just passing isn't worth a trip up and down
	chase.hid = rise > .1 ? (chase.hid ?? 0) + dt : 0; if (chase.hid < .45 && rise > (chase.lift ?? 0)) rise = chase.lift ?? 0;
	chase.lift = (chase.lift ?? 0) + (rise - (chase.lift ?? 0)) * (1 - Math.exp(-dt * (rise > (chase.lift ?? 0) ? 2.4 : 1.1)));
	if (store) {
		beam.visible = state.phase !== 'loading' && !heist.robbing;
		beam.children[1].visible = distance(p, state.at) > 7;
	}
	groundShadows([car, ...cops.filter(c => c.on).map(c => c.car)], people.crewOut, people.floor);
	garage?.update(p,people.crew);
	const active=shops.find(s=>s.site===heist.site);
	const inRoom=test=>test(p) || people.crewOut.some(q=>test(q.pos));
	const open=!!store && (heist.robbing || inRoom(active?.site.inside ?? underShop));
	// Driving in isn't walking in: the roof comes off, but the camera stays with the car
	const onfoot=open && (heist.robbing && !heist.raid || people.crewOut.some(q=>(active?.site.inside ?? underShop)(q.pos)));
	for(const shop of shops) shop.update((shop===active && open) || inRoom(shop.site.inside),heist,n,p);
	store?.update(open && !active, heist.loot, n, heist, shared.uTime.value, !active && guidance.stalled && state.phase === 'pickup');
	const outside = people.crewOut.filter(q => q.pos.distanceTo(p) < 34 || heist && controls.commands[q.seat]).map(q => q.pos);
	if (onfoot) {
		// Include street space below the parked car, clear of the controls.
		if(active) {
			for(const v of [-9,14]) {
				const a=active.site.at(0,v);
				outside.push(new V3(a.x,0,a.z));
			}
		} else outside.push(new V3(12, 0, MID), new V3(Math.max(35, p.x + 4), 0, MID));
		// Break the symmetry when arriving exactly opposite a shop normal.
		const dx=active?.site.dx??-1,dz=active?.site.dz??0;
		if(chase.dir.x*dx+chase.dir.z*dz<-.998) {
			chase.dir.x+=dz*.12;
			chase.dir.z-=dx*.12;
			chase.dir.normalize();
		}
	}
	extras(open);
	chase.update(dt, car, outside, onfoot, onfoot ? new V3(active?.site.dx??-1, 0, active?.site.dz??0) : null);
	camera.updateMatrixWorld();
	// A clean round window opens in any building that hides the car
	const c = camera.position, hid = blocked(c, p, c.y, 1, .2);
	hole += ((hid ? 1 : 0) - hole) * Math.min(1, dt * 9);
	const e = p.clone().setY(.8).applyMatrix4(camera.matrixWorldInverse);
	shared.uHole.value.set(e.x, e.y, e.z, hole > .02 ? hole * .27 : 0);
	shared.uCar.value.copy(p);
	if (dirty) { dirty = false; paintGlow(); }
	K.cull(chase.focus);
	rain.u.shelter.value = open && store ? 1 : 0;
	rain.update(chase.focus, renderer.domElement.height, !!look.t.rain);

	look.update(chase.focus, chase.dir, dt);
	look.lampLights.forEach((l, i) => {
		l.intensity = 105 * n; l.distance = 22;
		if (!high || i > 1) return;
		// Fade between the plain and the shadow-casting light, so it never pops as you pass
		const d = (q) => Math.hypot(q.position.x - chase.focus.x, q.position.z - chase.focus.z), k = THREE.MathUtils.clamp((d(look.lampLights[2]) - d(l)) / 7, 0, 1), s = lampSpots[i];
		s.position.copy(l.position); s.target.position.set(l.position.x, 0, l.position.z); s.intensity = 230 * n * k; l.intensity *= 1 - .8 * k;
		s.shadow.autoUpdate = false; s.shadow.needsUpdate = n > 0 && k > 0 && true;
	});
	copLight[0].shadow.autoUpdate = false; copLight[0].shadow.needsUpdate = high && !!lead && (tick & 1) === 0;
	car.headlight.shadow.autoUpdate = false; car.headlight.shadow.needsUpdate = high && n > .2;
	tick++;
	scene.updateMatrixWorld();
	capture = reflections.next(elapsed,look.mirror?.visible,high);
	if (capture === 'car') reflectLive(car.group.position);
	showWay(elapsed); streaks.draw(); streaks.render(renderer, look.mirror);
	if (stages) look.render(card); else look.render();
	direct(voices.real ?? dt); voices.update(dt, camera, chase.focus);
	if (voices.mode === 'off' || !voices.ctx || replays.active || fade) dispatch.clear();
	else dispatch.tick(elapsed, voices.live.length > 0 || banter.urgent);
	driveSound.update(car, wheel, lead?.car.group.position, !!look.t.rain, slow > 0 || mega > 0, traffic, heist?.alert && state.phase !== 'pickup' ? BELL : null, streaks.spray > .02 ? { level: streaks.spray, at: streaks.sprayAt } : null);
	hud();
}
function labelText(id, value) {
	const element = $(id);
	if (element.textContent !== value) element.textContent = value;
}
let counted = 0;
function hud() {
	const p = car.group.position, d = Math.hypot(p.x - state.at.x, p.z - state.at.z);
	// The chain: how much, times what, and how long you've got
	const link = hustle.count ? `<b>$${hustle.value}</b>${hustle.times > 1 ? `<em>×${hustle.times}</em>` : ''}<i>${tricks[hustle.kind]}</i>` : ''; if (link !== chained) { const el = $('chain'); chained = link; if (link) { el.innerHTML = link + '<u></u>'; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } el.classList.toggle('on', !!link); } if (link) $('chain').lastChild.style.scale = `${Math.max(0, hustle.left / LINK)} 1`;
	const gear = gadgets.list().map(([id, n]) => `<span class="${id}${n ? '' : ' empty'}"><b>${id === 'nitro' ? 'SHIFT' : 'Q'}</b>  ${id.toUpperCase()}  ${'●'.repeat(n)}${'○'.repeat(3 - n)}</span>`).join(''); if (gear !== geared) { geared = gear; $('gadgets').innerHTML = gear; $('gadgets').hidden = !gear; }
	if(heist) labelText('spree', `JOB ${state.drops % 4 + 1} OF 4   •   ${heist.site.name}${heist.twist ? '   •   ' + heist.twist.name : ''}   •   HEAT ${state.heat || heatFor(state.drops)}${steps ? `   •   DROP PAYS +${steps * 25}%` : ''}`);
	// Money counts up rather than changing, and jumps a bit when it lands
	const owed = Math.round(state.cash) - counted; if (owed) { const up = owed > 0; counted += up ? Math.min(owed, Math.max(7, Math.ceil(owed * .09))) : owed; $('cash').classList.toggle('paid', up && counted !== Math.round(state.cash)); }
	labelText('cash',`$${counted.toLocaleString()}`);
	labelText('bag',[state.bag ? `BAG $${Math.round(state.bag).toLocaleString()}` : '', cargo?.label].filter(Boolean).join('   +   '));
	let goal = state.phase === 'pickup' ? 'PULL UP AT THE GREEN LIGHT' : state.phase === 'loading' ? 'LOADING THE BAG...' : state.bust > .3 ? 'THEY HAVE YOU! DRIVE!' : `DROP THE BAG ON ${roadName(state.at)}`;
	$('goal').className = state.bust > .3 ? 'bad' : '';
	if (heist) {
		const onFoot = heist.humansOut;
		const near = onFoot.some(q => distance(q.pos, p) < 3.2 && !q.hop);
		const site=heist.site, prize=HAULS[site.id], bonus=prize.name+' +$'+site.loot[3].amount;
		let label;
		if (state.phase === 'pickup') label = d < 4.5 ? car.horizontalSpeed() < 2.5 ? 'E / A  GET OUT   •   G / Y  SEND CREW' : 'STOP AT '+site.name : 'PULL UP AT '+site.name;
		if (heist.robbing) label = heist.safeTime ? prize.task+'  ' + Math.floor(100 * heist.safeTime/site.hold) + '%' : heist.loot[3].taken ? 'BACK TO THE CAR' : site.task+'  •  '+bonus;
		if (onFoot.length && !heist.robbing) label = 'REGROUP AT THE CAR';
		if (near) label = heist.robbing && !heist.loot[3].taken ? 'E / A  BOARD   •   '+bonus : 'E / A  GET BACK IN';
		if (people.crewOut.some(q => q.cuffed)) label = 'E / A  RESCUE NEAR CUFFS';
		const returning=heist.robbing && !onFoot.length && state.bag>0 && people.crewOut.length;
		if(returning) {
			const waiting=people.crewOut.map(q=>names[q.seat]).join(' + ');
			label=heist.alert && !people.crewOut.some(q=>q.hop) ? 'G / Y  LEAVE WITHOUT '+waiting : 'WAITING FOR '+waiting;
		}
		const help = guidance.stalled;
		const prompt = state.phase!=='loading' || heist.robbing || near || onFoot.length;
		const critical = state.bust > .3 || people.crewOut.some(q => q.cuffed);
		if (label && state.bust<=.3) goal = label;
		$('goal').hidden = !prompt && !help && !critical;
		$('crew').hidden = !heist.robbing && !help && !critical && !controls.seats.some(i => i !== null);
		$('bag').hidden = !state.bag && !cargo?.value;
		$('way').hidden = state.phase !== 'run' && state.phase!=='pickup' && !help;
		labelText('crew',(heist.robbing ? (heist.alert ? 'ALARM' : Math.ceil(heist.timer) + 's') + '   •   ' : '') + people.crew.map(q => (controls.commands[q.seat] ? 'P' + (q.seat + 1) : 'AI') + ' ' + names[q.seat] + (q.cuffed ? ' ×' : q.cash ? ' $' + q.cash : '')).join('  /  '));
	}
	if (thumbs) goal = thumbs.update(goal, { foot: !!people.crew[0].out, busy: !!fade || replays.active || !!window.game?.paused, gear: gadgets.list(), place: heist?.site.name ?? '' });
	labelText('goal',goal);
	if ($('way').hidden) return;
	// The next turn, from as far off as you like, and how far away it is. On the last stretch, where the place itself is
	const go = leg, turning = go.turn, close = turning && turning !== 'around' && soon(go.distance, car.horizontalSpeed());
	const to = turning ? null : go.lost ? wayTo(p, state.at) : state.at, a = to ? Math.atan2(to.x - p.x, to.z - p.z) - Math.atan2(chase.dir.x, chase.dir.z) : 0;
	const shape = SIGNS[turning ?? 'ahead']; if (shape !== shown) { shown = shape; $('arrowShape').setAttribute('d', shape); }
	$('arrow').style.transform = turning === 'left' ? 'scaleX(-1)' : `rotate(${-a}rad)`; $('way').classList.toggle('soon', !!close);
	labelText('dist', turning === 'around' ? 'TURN ROUND' : `${Math.round(turning ? go.distance : d)}m`); labelText('then', turning && turning !== 'around' ? roadName({ x: go.corner.x + go.out.x * 20, z: go.corner.z + go.out.z * 20 }) : '');
	$('way').style.opacity = d < 4.5 || heist?.robbing ? 0 : 1; $('way').style.color = state.phase === 'run' ? '#ffc93c' : '#6dff9d';
}

const intervals=new FrameWindow();
let frames = 0, since = 0;
function frame(real, elapsed = real) {
	let pads = [];
	try { pads = Array.from(navigator.getGamepads?.() ?? []); }
	catch (error) { if (error.name !== 'SecurityError') throw error; }
	if (locker.active) {
		if (!hushed) { hushed = true; stopAudio(); } telly.quiet();
		for (const pad of pads) if (pad) { const old=controls.previous.get(pad.index)??[]; if (locker.active) locker.pad(pad,old); controls.previous.set(pad.index,pad.buttons.map(b=>b.pressed)); }
		if (locker.active) { camera.zoom = 1; locker.draw(Math.min(real,.05)); }
		if (!locker.active) { camera.zoom = zoomFor(camera.aspect); camera.updateProjectionMatrix(); controls.clear(); }
		return;
	}
	hushed = false;
	if (telly.active) {
		stopAudio();
		for (const pad of pads) if (pad) { const old=controls.previous.get(pad.index)??[]; if (pad.buttons.some((b,i)=>b.pressed && !old[i])) telly.skip(); controls.previous.set(pad.index,pad.buttons.map(b=>b.pressed)); }
		if (telly.active) { camera.zoom = Math.max(.76, zoomFor(camera.aspect)); telly.draw(Math.min(real,.05)); }
		if (!telly.active) { camera.zoom = zoomFor(camera.aspect); camera.updateProjectionMatrix(); }
		return;
	}
	const watching=replays.active; if (!watching) filmed = false;
	replays.pads(pads,!fade);
	if (watching || replays.active) {
		if (!filmed) { filmed = true; stopAudio(); } telly.quiet();
		for (const pad of pads) if (pad) controls.previous.set(pad.index,pad.buttons.map(b=>b.pressed));
		// An upright screen steps back to show the street, but not from a replay
		camera.zoom = Math.max(.76, zoomFor(camera.aspect));
		telly.quiet(); if (replays.active) replays.draw(real);
		if (!replays.active) { camera.zoom = zoomFor(camera.aspect); camera.updateProjectionMatrix(); }
		return;
	}
	if (fade) {
		fade.t += real;
		if (fade.t > (fade.hold ?? 1.5) && !fade.done) { fade.done = true; fade.fn(); }
		if (fade.t > (fade.hold ?? 1.5)+.6) { fade = null; $('fade').className = ''; }
	}
	controls.poll(pads, (i, on) => say(names[i] + (on ? ' JOINED' : ' DISCONNECTED')));
	passengers(pads);
	if (fade) controls.consume();
	if (freeze > 0 && !fade) {
		const held = Math.min(freeze, real);
		real -= held; freeze -= held;
		if (!real) {
			// Preserve a gamepad press during hitstop until the next simulation step.
			for (const [i, cmd] of controls.commands.entries()) if (cmd?.action && heist) heist.crew[i].use.pending = .12;
			return;
		}
	}
	const dt = tempo(real);
	// The street moves exactly as far as each frame lasts, so nothing stutters when the screen and the game disagree
	const n = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < n && !replays.active && !freeze; i++) step(dt / n, i === n-1);
	if (replays.active) return;
	if (telly.active || locker.active) return;
	draw(dt, elapsed);
	if (fade) telly.quiet(); else telly.update(dt, !!heist?.robbing);
	telly.corner(!low);
	if (!fade) replays.record(dt);
	if(stages) { frames++; since += elapsed; intervals.add(elapsed); }
	if (stages || card.open.length) card.read();
	if (stages && since > .5) {
		const gpu=card.ext ? Object.entries(card.ms).map(([k,v])=>k+' '+v.toFixed(1)+' ms').join(' · ') : 'GPU timings unavailable';
		$('fps').textContent=[
			Math.round(frames/since)+' fps · '+Math.round(sharp/SHARPEST*100)+'% sharpness · CPU '+busy.toFixed(1)+' ms',
			intervals.summary(),gpu,cardName
		].join('\n');
		frames=since=0;
	}
}
steadyShadowMaterials(scene);
// Work out where everything is once a frame, not once for every camera; and never again for what can't move
scene.matrixWorldAutoUpdate = false; scene.updateMatrixWorld(true);
for (const o of K.stage.children) o.matrixAutoUpdate = false;
// What no camera in a replay or on the kerb ought to see
const filmless=[beam,roadArrows,...pointers,...Object.values(people.loose.lots).map(l=>l.mesh),mist.mesh,effects.wave,effects.batch,effects.chips.mesh,effects.puffs.mesh,effects.fire.mesh];
function film(target,dt) {
	K.cull(target);
	fleet.sync((x,y,z,r,d)=>d<90,target.x,target.z);
	look.sky.position.copy(camera.position);
	scene.updateMatrixWorld();
	capture=reflections.next(dt,look.mirror?.visible,false);
	streaks.render(renderer,look.mirror);
	// Headlights pointing down the lens would bleach the wet road between here and there
	const beam=car.headlight, was=beam.intensity, f=new V3(0,0,-1).applyQuaternion(car.group.quaternion), to=camera.position.clone().sub(car.group.position).normalize();
	beam.intensity*=1-.93*THREE.MathUtils.smoothstep(f.dot(to),-.1,.6);
	const glare=blast.light(effects.flash.position), lit=effects.flash.intensity;
	effects.flash.intensity=glare;
	look.render();
	beam.intensity=was; effects.flash.intensity=lit;
}
const poles = [...trunks,...lampPosts];
const replays = replay({
	clock:blast,units,extra:cargo?.nodes??[],dynamic:[...chaos.replayMeshes,...(cargo?[cargo.cord]:[]),...(walls?.tapes??[]),...streaks.tapes],people,car,cars:[car,...cops.map(u=>u.car)],props,fleet,store,scene,streaks,marks,
	// Can you see it from there? Counts the things a person could hide behind, not just the buildings
	sight:(a,b,cars=[])=>!blocked(a,b,a.y,b.y,.15) && !obstructed(knobs,a,b,a.y,b.y,.1) && !poles.some(t=>between(t.pos ?? t,a,b)<.6) && !(Math.max(a.y,b.y)>4.4 && trunks.some(t=>between(t,a,b)<1.7)) && (a.y>3.6 || !cars.some(c=>between(c,a,b)<1.9)),
	camera,controls,events,blocked,say,heat:yes=>telly.heat(yes),
	hidden:filmless,
	render:film,
	names:NAMES, place:()=>heist ? `${telly.clock()}  ${heist.site.name}` : ''
});
const telly = makeShow({ camera, renderer, scene, people, car, cops, units, look, copLight, traffic: () => fleetList, moved: showFleet, hidden: filmless, film, state, names: NAMES, job: () => heist?.site ?? jobs[0], drops: () => state.drops, phone });
telly.on(events);
const locker = makePick({ camera, car, cops, parts, mods, film, hidden: filmless, traffic: () => fleetList, moved: showFleet, copLight, fitted });
restart(); setHigh(quality === 'high'); setLook(Number(params.get('look') ?? 0));
// Keeps it smooth: if frames run late the picture is drawn slightly smaller, and sharpened again when there's room
// P lists how long the graphics card spends on each part of the picture
const card = new CardTimer(renderer);
let stages = false;
const cardName = (() => { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER); })();
let busy = 0, previous;
function pace(real) { if (resolution.sample(real)) resizeView(); }
function resizeView() {
	reflections.reset();
	sharp = SHARPEST * resolution.scale;
	renderer.setDrawingBufferSize(innerWidth,innerHeight,sharp);
	renderer.domElement.style.width = innerWidth + 'px';
	renderer.domElement.style.height = innerHeight + 'px';
	look.composer.setSize(renderer.domElement.width,renderer.domElement.height);
}
document.addEventListener('visibilitychange', () => { previous = undefined; resolution.reset(); intervals.reset(); frames=since=0; });
renderer.setAnimationLoop(now => {
	const real = previous === undefined ? 1/60 : (now - previous)/1000;
	previous = now;
	if (window.game?.paused || document.hidden || real <= 0) { stopAudio(); return; }
	pace(real);
	const start = performance.now();
	frame(frameTime(real),real);
	busy += (performance.now()-start-busy)*.05;
});
const menu=$('pause');
const soundButton=$('sound'), soundLabel=()=>{ soundButton.textContent={ on:'Sound: on', clean:'Sound: on, polite', off:'Sound: off' }[voices.mode]; };
soundButton.onclick=()=>{ voices.next(); if(voices.mode==='off') { dispatch.clear(); driveSound.clear(); } soundLabel(); };
$('again').onclick=()=>{ menu.close(); restart(); };
$('whole').hidden=!phone || !document.fullscreenEnabled;
$('whole').onclick=()=>{ (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(()=>{}); };
if(phone) {
	$('keys').innerHTML='Left thumb · Steer, or walk when you\'re out<br>GAS, BRAKE · Brake again to reverse<br>SLIDE · Handbrake. Lay your thumb across GAS and SLIDE to hold it<br>Pink button · Get out, grab, get in, rescue<br>Works upright or sideways';
	$('clip').querySelector('small').textContent='TAP TO CARRY ON';
	// While a highlight runs, a tap anywhere moves on
	document.addEventListener('pointerup',(e)=>{ if(telly.active) { telly.skip(); return; } if(replays.active && !$('clip').hidden && !e.target.closest('button')) replays.key('Escape'); });
}
renderer.domElement.addEventListener('webglcontextlost',(e)=>{ e.preventDefault(); const m=document.createElement('div'); m.style.cssText='position:fixed;inset:0;z-index:20;display:grid;place-content:center;gap:18px;padding:24px;text-align:center;background:#100a26;font:700 18px system-ui'; m.innerHTML='<div>The picture stopped. The phone or computer ran short of graphics memory.</div><button style="font:inherit;padding:14px;border:0;background:#ff4f8c;color:#1b1038">Start again</button>'; m.querySelector('button').onclick=()=>location.reload(); document.body.append(m); });
function pauseGame(guide=false) {
	soundLabel();
	if(fade || replays.active || menu.open) return;
	window.game.paused=true;
	controls.clear();
	stopAudio();
	$('guide').open=guide;
	menu.showModal();
}
$('pauseOpen').onclick=()=>pauseGame();
$('resume').onclick=()=>menu.close();
const goreButton=$('gore'), goreLabel=()=>{ goreButton.textContent=`Blood: ${streaks.on?'on':'off'}`; goreButton.setAttribute('aria-pressed',streaks.on); };
goreButton.onclick=()=>{ streaks.set(!streaks.on); goreLabel(); };
goreLabel();
const eyesButton=$('eyes'), eyesLabel=()=>{ eyesButton.textContent=`Screaming eyes: ${eyes.name}`; };
eyesButton.onclick=()=>{ eyes.next(); eyesLabel(); };
eyesLabel();
menu.onclose=()=>{
	if(faces.open || menu.open) return;
	window.game.paused=false;
	previous=undefined;
	$('pauseOpen').blur();
};
let backToMenu=false;
const faces = new Faces((...a)=>people.photos(...a),on=>{
	if(on) {
		backToMenu=menu.open;
		if(backToMenu) menu.close();
		controls.clear();
		stopAudio();
	} else if(backToMenu) menu.showModal();
	window.game.paused=on || menu.open;
	previous=undefined;
});
window.game = { show: telly, hustle, kerbside, get steps() { return steps; }, pick: locker, mods, parts, fitted, gadgets, streaks, walls, cargo, units, shops, banter, driveSound, callOut, garage, dispatch, replays, guidance, get freeze() { return freeze; }, heist, controls, events, faces, voices, tempo, megaCrash, throwCrew, seconds: () => mega, car, cops, effects, scene, camera, renderer, world, look, chase, state, input, people, props, traffic, parked, frame, step, draw, setLook, setHigh, rain, pace, birds, beam, mist, fleet, restart, reflectStreet, cutTo, get fading() { return !!fade; } };
// A dress rehearsal behind the loading screen. Everything that only turns up mid-game (police, blood, rubble, hats, explosions) is drawn
// once now, because the first time a thing is drawn the graphics card has to stop and work out how
{
	const was = [], white = new THREE.Color(1, 1, 1); for (const i of [0, 2]) if (!chaos.replayMeshes[i].instanceColor) chaos.replayMeshes[i].setColorAt(0, white);
	scene.traverse((o) => { const drawn = o.isMesh || o.isPoints || o.isLine; if (o.isLight || !drawn && o.visible) return; was.push([o, o.visible, o.frustumCulled, o.isInstancedMesh ? o.count : 0]); if (!o.isLight) o.visible = true; if (drawn) o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1; });
	const n = streaks.n; streaks.stamp(0, 0, 0, .1, .1); streaks.wash = 1; streaks.render(renderer, look.mirror);
	try { look.render(); } catch (e) { console.warn('rehearsal', e); }
	for (const [o, visible, culled, count] of was) { o.visible = visible; o.frustumCulled = culled; if (o.isInstancedMesh) o.count = count; }
	if (!n) streaks.clear();
}
$('loading').remove(); if (heist) telly.intro(heist.site);
