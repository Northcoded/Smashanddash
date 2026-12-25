// The town. One connected map: downtown in the middle, houses around it, then farmland with a
// ring road. Four roads run out of town. The first job's gas station is on the north one.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RAPIER } from './physics.js';
import { GROUP, ALL, interactionGroups } from './groups.js';
import { townMaterial } from './materials.js';

const KIT = '../assets/kenney/';
export const TILE = 6;                 // metres per grid cell. A road piece fills one cell.
const ROAD_Y = -0.045;          // sinks road pieces so the asphalt is level with the ground
const LINES = [0, 4, 8, 14, 20]; // town streets run along these cells, both ways
const DOWNTOWN = 8;             // cells from the centre
const TOWN = 20;
const RING = 34;                // the ring road
export const EDGE = 38;
const CHUNK = 72;               // metres. Pieces are drawn in chunks so off-screen ones are skipped.

const STATION_Z = -174;         // where the gas station meets the north road
export const STORE_POS = new THREE.Vector3(13.5, 0, STATION_Z - 3.2);
export const START_POS = new THREE.Vector3(-0.2, 1, STATION_Z - 25);

const letters = (s, prefix) => [...s].map((c) => prefix + c);
const SKYSCRAPERS = letters('abcde', 'city-kit-commercial/building-skyscraper-');
const SHOPS = letters('abcdfghlm', 'city-kit-commercial/building-');
const HOUSES = letters('abcdefghijk', 'city-kit-suburban/building-type-');
const TREES = ['tree_default', 'tree_oak', 'tree_pineRoundA', 'tree_simple', 'tree_pineRoundC'].map((t) => `nature-kit/${t}`);
const BUSHES = ['plant_bushLarge', 'plant_bush', 'plant_bushDetailed'].map((t) => `nature-kit/${t}`);

const loader = new GLTFLoader();
export async function loadModel(name) {
	return (await loader.loadAsync(`${KIT}${name}.glb`)).scene;
}

// Seeded random so the same town appears every run.
function mulberry32(seed) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const isLine = (n) => LINES.includes(Math.abs(n));
export function isRoad(i, j) {
	const a = Math.abs(i), b = Math.abs(j);
	if (a <= TOWN && b <= TOWN) return isLine(i) || isLine(j);
	if ((i === 0 && b <= RING) || (j === 0 && a <= RING)) return true;
	return (a === RING && b <= RING) || (b === RING && a <= RING);
}

// Which ways each road piece is open before turning, as [x, z].
const ROAD_PIECES = [
	{ name: 'road-crossroad', open: [[1, 0], [-1, 0], [0, 1], [0, -1]] },
	{ name: 'road-intersection', open: [[1, 0], [-1, 0], [0, 1]] },
	{ name: 'road-bend', open: [[-1, 0], [0, 1]] },
	{ name: 'road-straight', open: [[1, 0], [-1, 0]] },
];
function roadPiece(i, j) {
	const want = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, z]) => isRoad(i + x, j + z)).map(String).sort().join('|');
	for (const p of ROAD_PIECES) {
		for (let q = 0; q < 4; q++) {
			// A quarter turn sends +X to -Z.
			const turn = ([x, z]) => { for (let k = 0; k < q; k++) [x, z] = [z, -x]; return [x + 0, z + 0]; };
			if (p.open.map(turn).map(String).sort().join('|') === want) return { name: `city-kit-roads/${p.name}`, yaw: q * Math.PI / 2 };
		}
	}
	return { name: 'city-kit-roads/road-crossroad', yaw: 0 };
}

const stationArea = (x, z) => x > -7 && x < 24 && Math.abs(z - STATION_Z) < 16;

// Works out where everything goes before any model loads.
function planTown(rand) {
	const out = [], asphalt = [], lamps = [], bales = [], barns = [];
	const pick = (list) => list[Math.floor(rand() * list.length)];
	const put = (name, x, z, yaw, scale, extra = {}) => out.push({ name, x, y: 0, z, yaw, scale: [].concat(scale), ...extra });

	// Farm fields, as cell rectangles: [i, j, width, depth, crop]
	const fields = [
		[3, -29, 6, 5, 'crops_cornStageD'], [-10, -31, 7, 6, 'crops_wheatStageB'], [-9, -24, 6, 3, 'crops_cornStageD'],
		[12, -31, 8, 7, 'crops_wheatStageB'], [24, -14, 7, 8, 'crops_cornStageD'], [23, 6, 8, 7, 'crops_wheatStageB'],
		[-31, -12, 8, 8, 'crops_wheatStageB'], [-30, 5, 6, 9, 'crops_cornStageD'], [-12, 24, 8, 7, 'crops_cornStageD'], [5, 24, 9, 6, 'crops_wheatStageB'],
	];
	const inField = (i, j) => fields.find(([a, b, w, d]) => i >= a && i < a + w && j >= b && j < b + d);
	for (const [a, b, w, d] of fields.filter((_, k) => k % 2 === 1)) barns.push([(a + w + 1) * TILE, (b + d / 2) * TILE]);
	const nearBarn = (x, z) => barns.some(([a, b]) => Math.abs(a - x) < 8 && Math.abs(b - z) < 8);

	for (let i = -EDGE; i <= EDGE; i++) {
		for (let j = -EDGE; j <= EDGE; j++) {
			const x = i * TILE, z = j * TILE, inTown = Math.abs(i) <= TOWN && Math.abs(j) <= TOWN;

			if (isRoad(i, j)) {
				const p = roadPiece(i, j);
				out.push({ ...p, x, y: ROAD_Y, z, scale: [TILE], road: true });
				asphalt.push([x, z, p.name.endsWith('road-straight') && p.yaw % Math.PI > 1 ? 4.7 : TILE, p.name.endsWith('road-straight') && p.yaw % Math.PI < 1 ? 4.7 : TILE]);
				if (p.name.endsWith('road-straight')) {
					const northSouth = p.yaw % Math.PI > 1;
					const along = northSouth ? j : i;
					if (((along % 4) + 4) % 4 === 2) {
						// The lamp's arm reaches 1.7 m over the road.
						const lx = northSouth ? x - 2.8 : x, lz = northSouth ? z : z + 2.8;
						put('city-kit-roads/light-curved', lx, lz, northSouth ? -Math.PI / 2 : 0, 7.5);
						lamps.push(new THREE.Vector3(northSouth ? lx + 1.45 : lx, 4.85, northSouth ? lz : lz - 1.45));
					}
					if (!inTown && !stationArea(x + 6, z) && !stationArea(x, z) && Math.floor(along / 5) % 2 === 0) {
						for (const s of [-1, 1]) for (const o of [-1.5, 1.5]) {
							if (northSouth) put('nature-kit/fence_simple', x + s * 4.6, z + o, Math.PI / 2, 3);
							else put('nature-kit/fence_simple', x + o, z + s * 4.6, 0, 3);
						}
					}
				}
				continue;
			}

			if (inTown) {
				const side = [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]].filter(([a, b]) => isRoad(i + a, j + b));
				if (side.length === 0) {
					if (rand() < 0.8) put(pick(TREES), x + rand() * 2 - 1, z + rand() * 2 - 1, rand() * 6, 3.4 + rand(), { trunk: true });
					continue;
				}
				const yaw = pick(side)[2];
				const downtown = Math.max(Math.abs(i), Math.abs(j)) < DOWNTOWN;
				if (downtown) {
					const tall = rand() < (Math.max(Math.abs(i), Math.abs(j)) < 4 ? 0.7 : 0.3);
					if (tall) { const h = 5.5 + rand() * 4; put(pick(SKYSCRAPERS), x, z, yaw, [4.1, h, 4.1], { solid: true }); }
					else put(pick(SHOPS), x, z, yaw, [4.6, 4.6 + rand(), 4.6], { solid: true });
				} else if (rand() < 0.62) {
					put(rand() < 0.8 ? pick(HOUSES) : pick(SHOPS), x, z, yaw, 3.9, { solid: true });
				} else {
					put(pick(TREES), x + rand() - 0.5, z + rand() - 0.5, rand() * 6, 3 + rand(), { trunk: true });
					put(pick(BUSHES), x + 2, z - 1.6, rand() * 6, 3);
				}
				continue;
			}

			if (stationArea(x, z) || nearBarn(x, z)) continue;
			const f = inField(i, j);
			if (f) {
				for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) put(`nature-kit/${f[4]}`, x - 2 + a * 2, z - 2 + b * 2, 0, [2, 1.7, 2]);
			} else if (rand() < 0.16) {
				put(pick(TREES), x + rand() * 4 - 2, z + rand() * 4 - 2, rand() * 6, 3.4 + rand() * 1.6, { trunk: true });
			} else if (rand() < 0.1) {
				put(pick(BUSHES), x + rand() * 4 - 2, z + rand() * 4 - 2, rand() * 6, 3.4);
			} else if (rand() < 0.035) {
				bales.push([x, z, rand() * 3]);
			}
		}
	}
	return { out, asphalt, lamps, bales, barns };
}

const paint = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

function fixedBox(world, x, y, z, hx, hy, hz) {
	const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
	world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setCollisionGroups(interactionGroups(GROUP.WORLD, ALL)), body);
}

// Gives an object a box collider that covers its meshes.
function addBoxCollider(world, obj) {
	const b = new THREE.Box3().setFromObject(obj), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
	fixedBox(world, c.x, c.y, c.z, Math.max(s.x / 2, 0.05), Math.max(s.y / 2, 0.05), Math.max(s.z / 2, 0.05));
}

function signTexture(text, bg, fg, w, h) {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = Math.round(512 * h / w);
	const g = c.getContext('2d');
	g.fillStyle = bg; g.fillRect(0, 0, 512, c.height);
	g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(12, 12, 488, c.height - 24);
	g.fillStyle = fg; g.font = `900 ${c.height * 0.56}px Arial, sans-serif`;
	g.textAlign = 'center'; g.textBaseline = 'middle';
	g.fillText(text, 256, c.height * 0.54, 440);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

// A flat-roofed country store with a glass front, gas pumps, and shelves you can see from outside.
// Built facing +Z with the road along X, then turned to face the north road.
async function buildStation(scene, world, asphalt) {
	const g = new THREE.Group();
	g.position.set(0, 0, STATION_Z);
	g.rotation.y = -Math.PI / 2;
	scene.add(g);
	const solid = [], onNight = [], roof = [];
	const box = (w, h, d, mat, x, y, z, hit = false) => {
		const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat.isMaterial ? mat : paint(mat));
		m.position.set(x, y, z);
		m.castShadow = m.receiveShadow = true;
		g.add(m);
		if (hit) solid.push(m);
		return m;
	};
	// Lit things glow more as night falls.
	const glow = (color, strength, map) => {
		const m = new THREE.MeshStandardMaterial({ color, map: map ?? null, emissive: map ? 0xffffff : color, emissiveMap: map ?? null, roughness: 0.7 });
		onNight.push((n) => { m.emissiveIntensity = 0.12 + strength * n; });
		return m;
	};
	const sign = (text, w, h, bg, fg, x, y, z) => {
		const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(0xffffff, 1.1, signTexture(text, bg, fg, w, h)));
		s.position.set(x, y, z);
		g.add(s);
	};

	// Forecourt
	const lot = new THREE.Mesh(new THREE.PlaneGeometry(20, 9), paint(0x5d667e, { roughness: 0.6 }));
	lot.rotation.x = -Math.PI / 2;
	lot.position.set(0, 0.012, -7.4);
	lot.receiveShadow = true;
	g.add(lot);
	asphalt.push([7.4, STATION_Z, 9, 20]);

	// Store: 10 wide, 6 deep, open glass front
	const wall = 0xf3e6cd, X = -3.2, Z = -14.2;
	box(10, 0.12, 6, 0xb9a88e, X, 0.06, Z);
	box(10, 3.2, 0.25, wall, X, 1.6, Z - 2.9);
	for (const s of [-1, 1]) box(0.25, 3.2, 6, wall, X + s * 4.9, 1.6, Z);
	// Low wall and glass either side of the doorway, which runs from X to X + 2.45
	const glass = new THREE.MeshStandardMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.22, roughness: 0.05, envMapIntensity: 3 });
	for (const [x, w] of [[-2.5, 5], [3.72, 2.55]]) {
		box(w, 0.7, 0.25, 0xb5503c, X + x, 0.35, Z + 2.9);
		box(w, 2.4, 0.06, glass, X + x, 1.95, Z + 2.9).castShadow = false;
	}
	for (const x of [-4.9, -2.45, 0, 2.45, 4.9]) box(0.2, 3.2, 0.3, 0x3b3f52, X + x, 1.6, Z + 2.9);
	// The roof and front signs lift away while you're inside.
	const lid = g.children.length;
	box(10.6, 0.3, 6.8, 0x4b4f63, X, 3.35, Z);
	box(10.7, 0.75, 0.25, 0xf6efe0, X, 3.6, Z + 3.35);
	box(10.75, 0.18, 0.27, 0xd93a3a, X, 3.42, Z + 3.36);
	box(10.75, 0.14, 0.27, 0xf08a2c, X, 3.72, Z + 3.36);
	box(1.4, 0.7, 1.1, 0x9a9eae, X - 2.8, 3.85, Z - 1);
	box(5.6, 1.4, 0.3, 0x333344, X, 4.7, Z + 3.2);
	sign('QUICK STOP', 5.4, 1.24, '#d93a3a', '#fff4d6', X, 4.7, Z + 3.37);
	// Striped awning over the door
	for (let k = 0; k < 6; k++) { const a = box(0.42, 0.07, 1.2, k % 2 ? 0xfff6e6 : 0xd93a3a, X + 0.18 + k * 0.42, 2.75, Z + 3.7); a.rotation.x = 0.35; }
	roof.push(...g.children.slice(lid));
	box(1.5, 1.2, 0.8, 0xeef4fb, X - 3.7, 0.65, Z + 3.7);          // ice box
	sign('ICE', 1.2, 0.55, '#2f7fd0', '#ffffff', X - 3.7, 0.8, Z + 4.12);
	solid.push(box(10, 3.2, 6, new THREE.MeshBasicMaterial({ visible: false }), X, 1.6, Z));

	const shelf = async (name, x, z, yaw, s = 2) => {
		const m = await loadModel(`mini-shop/${name}`);
		m.position.set(X + x, 0.12, Z + z);
		m.rotation.y = yaw;
		m.scale.setScalar(s);
		m.traverse((o) => { if (o.isMesh) o.material = townMaterial(o.material); });
		g.add(m);
	};
	await Promise.all([
		shelf('shelf-boxes', -3, 0.6, 0), shelf('shelf-bags', -1.2, 0.6, 0), shelf('freezers-standing', -3, -2.1, 0), shelf('freezers-standing', -1, -2.1, 0),
		shelf('cash-register', 3, 0.8, 0), shelf('character-employee', 3, -0.6, 0), shelf('display-fruit', 4.1, 2, 0),
	]);
	const inside = new THREE.PointLight(0xffd9a0, 0, 13, 1.6);
	inside.position.set(X, 2.6, Z + 1);
	const pumpsLight = new THREE.PointLight(0xfff0c8, 0, 13, 1.8);
	pumpsLight.position.set(4.6, 2.8, -7);
	g.add(inside, pumpsLight);
	onNight.push((n) => { inside.intensity = pumpsLight.intensity = 30 * n; });

	// Pumps and canopy
	box(6.6, 0.35, 3.4, 0xf4f1e8, 4.6, 3.4, -7);
	box(6.7, 0.14, 3.5, 0xd93a3a, 4.6, 3.3, -7);
	box(5.4, 0.05, 2.2, glow(0xfff2c8, 1.4), 4.6, 3.2, -7).castShadow = false;
	for (const x of [1.9, 7.3]) box(0.24, 3.3, 0.24, 0xe8e4d8, x, 1.65, -7, true);
	for (const x of [3.4, 5.8]) {
		box(1.1, 0.16, 1.4, 0xc9c9d2, x, 0.08, -7);
		box(0.62, 1.3, 0.48, 0xd93a3a, x, 0.78, -7, true);
		box(0.44, 0.36, 0.5, glow(0xffe9a8, 1.3), x, 1.1, -7);
	}
	box(0.26, 5.8, 0.26, 0x555566, 9.2, 2.9, -3.9, true);
	box(0.3, 1.7, 2.4, 0x333344, 9.2, 5.9, -3.9);
	// Turned to face traffic both ways.
	for (const s of [-1, 1]) {
		const p = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.5), glow(0xffffff, 1.1, signTexture('GAS', '#ffc531', '#30234d', 2.2, 1.5)));
		p.position.set(9.2 + s * 0.17, 5.9, -3.9);
		p.rotation.y = s * Math.PI / 2;
		g.add(p);
	}
	g.updateMatrixWorld(true);
	for (const m of solid) addBoxCollider(world, m);
	// What the robbery needs to know. Positions are in the station's own frame, with the road along X.
	const V = (x, z) => new THREE.Vector3(x, 0, z);
	const layout = {
		roof,
		toWorld: (v) => new THREE.Vector3(-v.z, 0, v.x + STATION_Z),
		toLocal: (v) => new THREE.Vector3(v.z - STATION_Z, 0, -v.x),
		parkAt: V(-3.4, -6.2),
		canPark: (p) => p.x > -12 && p.x < 12 && p.z > -11 && p.z < 3.2,
		inside: (p) => p.z < Z + 2.9 && p.z > Z - 3 && p.x > X - 5 && p.x < X + 5,
		doorIn: V(X + 1.22, Z + 1.9), doorOut: V(X + 1.22, Z + 4.1),
		clerk: V(X + 3, Z - 0.6), aisle: V(X + 0.6, Z + 0.6),
		walls: [
			[X - 5, X + 5, Z - 3.1, Z - 2.75], [X - 5.1, X - 4.75, Z - 3, Z + 3], [X + 4.75, X + 5.1, Z - 3, Z + 3],
			[X - 5, X + 0.05, Z + 2.75, Z + 3.05], [X + 2.4, X + 5, Z + 2.75, Z + 3.05],
			[X - 3.8, X - 0.4, Z + 0.1, Z + 1.1], [X - 4.4, X - 0.1, Z - 2.8, Z - 1.7], [X + 2, X + 4.8, Z + 0.3, Z + 1.2],
			[X - 4.5, X - 2.9, Z + 3.3, Z + 4.1], [3.0, 3.8, -7.3, -6.7], [5.4, 6.2, -7.3, -6.7], [1.75, 2.05, -7.15, -6.85], [7.15, 7.45, -7.15, -6.85],
		],
		// Cash: where it sits, how high, how many bundles, and where you stand to take it
		cash: [
			{ at: V(X + 2.4, Z + 0.75), y: 1.15, count: 4, stand: V(X + 2.6, Z + 1.75) },
			{ at: V(X + 1.1, Z - 2.35), y: 0.25, count: 4, stand: V(X + 1.1, Z - 1.6) },
			{ at: V(X - 3, Z + 1.0), y: 1.2, count: 2, stand: V(X - 3, Z + 1.7) },
			{ at: V(X - 1.2, Z + 1.0), y: 1.2, count: 2, stand: V(X - 1.2, Z + 1.7) },
			{ at: V(X - 3, Z - 1.6), y: 1.1, count: 2, stand: V(X - 3, Z - 1) },
			{ at: V(5.8, -7), y: 1.55, count: 2, stand: V(5.8, -6.2) },
		],
	};
	return { onNight, layout };
}

function buildFarm(scene, world, bales, barns) {
	const straw = paint(0xe0b84e), roll = new THREE.CylinderGeometry(0.85, 0.85, 1.3, 14).rotateZ(Math.PI / 2).translate(0, 0.85, 0);
	for (const [x, z, yaw] of bales) {
		const m = new THREE.Mesh(roll, straw);
		m.position.set(x, 0, z);
		m.rotation.y = yaw;
		m.castShadow = m.receiveShadow = true;
		scene.add(m);
		fixedBox(world, x, 0.8, z, 0.75, 0.8, 0.75);
	}
	const red = paint(0xb8402f), trim = paint(0xfaf3e4), dark = paint(0x5a4a4a), tin = paint(0xc3c8d2, { roughness: 0.4 });
	const shape = new THREE.Shape([[-4, 0], [4, 0], [4, 4], [2.6, 6], [0, 7.2], [-2.6, 6], [-4, 4]].map((p) => new THREE.Vector2(...p)));
	const hall = new THREE.ExtrudeGeometry(shape, { depth: 9, bevelEnabled: false }).translate(0, 0, -4.5);
	const top = new THREE.Shape([[4.4, 3.8], [2.8, 6.25], [0, 7.55], [-2.8, 6.25], [-4.4, 3.8], [-4.1, 3.7], [-2.6, 6], [0, 7.2], [2.6, 6], [4.1, 3.7]].map((p) => new THREE.Vector2(...p)));
	const roof = new THREE.ExtrudeGeometry(top, { depth: 9.8, bevelEnabled: false }).translate(0, 0, -4.9);
	for (const [x, z] of barns) {
		const g = new THREE.Group();
		const add = (geo, mat, px = 0, py = 0, pz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; g.add(m); };
		add(hall, red); add(roof, dark);
		for (const s of [-1, 1]) {
			add(new THREE.BoxGeometry(3.4, 3.3, 0.12), trim, 0, 1.65, s * 4.52); add(new THREE.BoxGeometry(2.9, 2.95, 0.14), red, 0, 1.48, s * 4.54);
			add(new THREE.BoxGeometry(0.18, 2.95, 0.16), trim, 0, 1.48, s * 4.55); add(new THREE.BoxGeometry(1.3, 1.1, 0.12), trim, 0, 5, s * 4.52);
		}
		add(new THREE.CylinderGeometry(1.5, 1.5, 8, 16), tin, -6.2, 4, -1); add(new THREE.SphereGeometry(1.5, 16, 8, 0, 7, 0, 1.6), dark, -6.2, 8, -1);
		g.position.set(x, 0, z);
		scene.add(g);
		fixedBox(world, x, 3, z, 4, 3, 4.5);
		fixedBox(world, x - 6.2, 3, z - 1, 1.4, 3, 1.4);
	}
}

export async function buildTown(scene, world) {
	const plan = planTown(mulberry32(7));
	const names = [...new Set(plan.out.map((p) => p.name))];
	const models = new Map(await Promise.all(names.map(async (n) => [n, await loadModel(n)])));

	// Gather every copy of a mesh in the same chunk, and draw them together.
	const batches = new Map(), heights = new Map(), at = new THREE.Object3D();
	for (const p of plan.out) {
		const model = models.get(p.name);
		at.position.set(p.x, p.y, p.z);
		at.rotation.y = p.yaw;
		at.scale.set(p.scale[0], p.scale[1] ?? p.scale[0], p.scale[2] ?? p.scale[0]);
		at.updateMatrix();
		model.updateMatrixWorld(true);
		const opts = { windows: /city-kit-(com|sub)/.test(p.name), seeThrough: !p.road && !/light|fence/.test(p.name) };
		const chunk = `${Math.round(p.x / CHUNK)},${Math.round(p.z / CHUNK)}`;
		const bounds = new THREE.Box3();
		if (!heights.has(p.name)) heights.set(p.name, new THREE.Box3().setFromObject(model).max.y);
		const height = heights.get(p.name) * at.scale.y;
		model.traverse((o) => {
			if (!o.isMesh) return;
			const m = new THREE.Matrix4().multiplyMatrices(at.matrix, o.matrixWorld);
			const key = `${o.geometry.uuid}|${o.material.uuid}|${chunk}`;
			if (!batches.has(key)) batches.set(key, { geometry: o.geometry, material: townMaterial(o.material, opts), road: p.road, squash: opts.seeThrough, matrices: [], tall: [] });
			batches.get(key).matrices.push(m);
			batches.get(key).tall.push(height);
			if (p.solid) { o.geometry.computeBoundingBox(); bounds.union(o.geometry.boundingBox.clone().applyMatrix4(m)); }
		});
		if (p.solid) {
			const s = bounds.getSize(new THREE.Vector3()), c = bounds.getCenter(new THREE.Vector3());
			fixedBox(world, c.x, c.y, c.z, s.x / 2, s.y / 2, s.z / 2);
		} else if (p.trunk) fixedBox(world, p.x, 1.5, p.z, 0.25, 1.5, 0.25);
	}
	for (const b of batches.values()) {
		let geometry = b.geometry;
		if (b.squash) {
			// Same shape, plus each copy's height so the shader knows how far to squash it.
			geometry = new THREE.BufferGeometry();
			for (const [k, v] of Object.entries(b.geometry.attributes)) geometry.setAttribute(k, v);
			geometry.setIndex(b.geometry.index);
			geometry.setAttribute('tall', new THREE.InstancedBufferAttribute(new Float32Array(b.tall), 1));
		}
		const mesh = new THREE.InstancedMesh(geometry, b.material, b.matrices.length);
		b.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
		mesh.castShadow = !b.road;
		mesh.receiveShadow = true;
		mesh.computeBoundingSphere();
		scene.add(mesh);
	}

	// Ground: one big collider under the whole map, top at y = 0.
	const ground = new THREE.MeshStandardMaterial({ color: 0x7fb556, roughness: 1 });
	const plane = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), ground);
	plane.position.y = -0.06;
	plane.receiveShadow = true;
	scene.add(plane);
	fixedBox(world, 0, -5, 0, 260, 5, 260);

	const { onNight, layout } = await buildStation(scene, world, plan.asphalt);
	buildFarm(scene, world, plan.bales, plan.barns);
	return { ground, asphalt: plan.asphalt, lamps: plan.lamps, onNight, station: layout };
}
