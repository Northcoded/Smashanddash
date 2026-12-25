// The town. One connected map: downtown in the middle, houses around it, then farmland with a
// ring road. Four roads run out of town. The first job's gas station is on the north one.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RAPIER } from './physics.js';
import { GROUP, ALL, interactionGroups } from './groups.js';
import { townMaterial, grassMaterial, squashShadow } from './materials.js';
import { bakeContact, bakeGlow, buildHills } from './ground.js';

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
// The river winds across the map between the gas station and town.
export const RIVER_HALF = 7;
export const riverZ = (x) => -147 + Math.sin(x * 0.028) * 5 + Math.sin(x * 0.071 + 1) * 1.6;
export const inRiver = (x, z, margin = 0) => Math.abs(z - riverZ(x)) < RIVER_HALF + margin;

export const STORE_POS = new THREE.Vector3(13.5, 0, STATION_Z - 3.2);
export const START_POS = new THREE.Vector3(-0.2, 1, STATION_Z - 25);

const letters = (s, prefix) => [...s].map((c) => prefix + c);
const SKYSCRAPERS = letters('abcde', 'city-kit-commercial/building-skyscraper-');
const SHOPS = letters('abcdfghlm', 'city-kit-commercial/building-');
const HOUSES = letters('abcdefghijk', 'city-kit-suburban/building-type-');
const TREES = ['tree_default', 'tree_oak', 'tree_pineRoundA', 'tree_simple', 'tree_pineRoundC'].map((t) => `nature-kit/${t}`);
const FLOWERS = ['flower_redA', 'flower_yellowA', 'flower_purpleA', 'flower_yellowC', 'grass_large', 'grass_leafsLarge'].map((t) => `nature-kit/${t}`);
const ROCKS = ['rock_smallA', 'rock_smallC', 'rock_smallFlatA', 'mushroom_redGroup', 'log'].map((t) => `nature-kit/${t}`);
const PARKED = ['taxi', 'suv', 'sedan', 'van', 'hatchback-sports', 'suv-luxury', 'delivery', 'truck'].map((t) => `car-kit/${t}`);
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
const junction = (i, j) => (isRoad(i + 1, j) || isRoad(i - 1, j)) && (isRoad(i, j + 1) || isRoad(i, j - 1));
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
				const straight = p.name.endsWith('road-straight');
				// Zebra crossings where town streets meet.
				if (straight && inTown && (Math.abs(i) < 14 && Math.abs(j) < 14) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => isRoad(i + a, j + b) && junction(i + a, j + b))) p.name = 'city-kit-roads/road-crossing';
				out.push({ ...p, x, y: ROAD_Y, z, scale: [TILE], road: true });
				asphalt.push([x, z, straight && p.yaw % Math.PI > 1 ? 4.7 : TILE, straight && p.yaw % Math.PI < 1 ? 4.7 : TILE]);
				if (inRiver(x, z, 4) && !inTown) continue;   // the bridges: see life.js
				if (straight) {
					const northSouth = p.yaw % Math.PI > 1;
					const along = northSouth ? j : i;
					if (((along % 4) + 4) % 4 === 2) {
						// The lamp's arm reaches 1.7 m over the road.
						const lx = northSouth ? x - 2.8 : x, lz = northSouth ? z : z + 2.8;
						put('city-kit-roads/light-curved', lx, lz, northSouth ? -Math.PI / 2 : 0, 7.5);
						out.at(-1).lamp = lamps.length;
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

			if (!inTown && inRiver(x, z, 5)) {
				// Reeds, rocks and trees along the banks
				for (const s of [-1, 1]) if (rand() < 0.8) {
					const rx = x + rand() * 6 - 3, rz = riverZ(rx) + s * (RIVER_HALF + 0.6 + rand() * 2.2);
					if (Math.abs(rz - z) < 4 && !(Math.abs(rx) < 5)) put(rand() < 0.6 ? 'nature-kit/grass_large' : pick(ROCKS), rx, rz, rand() * 6, 5 + rand() * 3, { cover: true });
				}
				continue;
			}
			const paved = Math.max(Math.abs(i), Math.abs(j)) <= DOWNTOWN;
			if (!paved && !stationArea(x, z) && !inField(i, j) && !nearBarn(x, z)) {
				// Flowers and tufts, in patches
				const lush = Math.sin(i * 0.7) * Math.cos(j * 0.6) > 0.1;
				for (let k = 0; k < (inTown ? 2 : lush ? 4 : 1); k++) put(pick(FLOWERS), x + rand() * 5.4 - 2.7, z + rand() * 5.4 - 2.7, rand() * 6, 2.6 + rand() * 1.4, { cover: true });
				if (!inTown && rand() < 0.07) put(pick(ROCKS), x + rand() * 4 - 2, z + rand() * 4 - 2, rand() * 6, 3 + rand() * 2, { cover: true });
			}

			if (inTown) {
				const side = [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]].filter(([a, b]) => isRoad(i + a, j + b));
				if (side.length === 0) {
					if (paved) { if (rand() < 0.5) put(pick(TREES), x, z, rand() * 6, 3.2, { trunk: true }); else put(pick(PARKED), x, z, Math.floor(rand() * 4) * Math.PI / 2, 1.4); continue; }
					if (rand() < 0.8) put(pick(TREES), x + rand() * 2 - 1, z + rand() * 2 - 1, rand() * 6, 3.4 + rand(), { trunk: true });
					continue;
				}
				// Face a street, set back from every kerb so there's room to run wide.
				const yaw = pick(side)[2];
				const bx = x - side.reduce((n, q) => n + q[0], 0) * 0.8, bz = z - side.reduce((n, q) => n + q[1], 0) * 0.8;
				if (side.length > 1) {
					// Street corners stay open: room to swing round, and you can see what's coming.
					if (paved) {
						// Café tables and planters downtown
						for (let k = 0; k < 2; k++) put(`city-kit-commercial/detail-parasol-${rand() < 0.5 ? 'a' : 'b'}`, x + rand() * 3 - 1.5, z + rand() * 3 - 1.5, rand() * 6, 5);
						put('city-kit-suburban/planter', x + rand() * 3 - 1.5, z + rand() * 3 - 1.5, yaw, 4.5);
						continue;
					}
					for (let k = 0; k < 3; k++) put(pick(BUSHES), x + rand() * 4 - 2, z + rand() * 4 - 2, rand() * 6, 2.6 + rand());
					continue;
				}
				const downtown = Math.max(Math.abs(i), Math.abs(j)) < DOWNTOWN;
				if (downtown) {
					const tall = rand() < (Math.max(Math.abs(i), Math.abs(j)) < 4 ? 0.7 : 0.3);
					if (tall) { const h = 5.5 + rand() * 4; put(pick(SKYSCRAPERS), bx, bz, yaw, [3.7, h, 3.7], { solid: true }); }
					else put(pick(SHOPS), bx, bz, yaw, [4.1, 4.4 + rand(), 4.1], { solid: true });
				} else if (rand() < 0.62) {
					put(rand() < 0.8 ? pick(HOUSES) : pick(SHOPS), bx, bz, yaw, 3.5, { solid: true });
					// Planting against the front wall, clear of the door
					for (const o of [-1.7, 1.7]) if (rand() < 0.75) put(pick(BUSHES), bx + Math.sin(yaw) * 2.1 + Math.cos(yaw) * o, bz + Math.cos(yaw) * 2.1 - Math.sin(yaw) * o, rand() * 6, 2.4 + rand() * 0.8, { cover: true });
				} else if (rand() < 0.62) {
					// Somebody's drive
					put(pick(PARKED), bx, bz, yaw + (rand() < 0.5 ? Math.PI : 0) + rand() * 0.16 - 0.08, 1.4);
					put(pick(BUSHES), x + 2.2, z + 2.2, rand() * 6, 3);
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
async function buildStation(scene, wreck, asphalt) {
	const layoutWorld = (x, y, z) => new THREE.Vector3(-z, y, x + STATION_Z);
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
	const lot = new THREE.Mesh(new THREE.PlaneGeometry(20, 9), townMaterial(new THREE.MeshStandardMaterial({ color: 0x5d667e }), { road: true }));
	lot.rotation.x = -Math.PI / 2;
	lot.position.set(0, 0.012, -7.4);
	lot.receiveShadow = true;
	g.add(lot);
	asphalt.push([7.4, STATION_Z, 9, 20]);

	// Store: 10 wide, 6 deep, open glass front
	const wall = 0xf3e6cd, X = -3.2, Z = -14.2;
	const tile = document.createElement('canvas');
	tile.width = tile.height = 64;
	const tc = tile.getContext('2d');
	tc.fillStyle = '#efe6d6'; tc.fillRect(0, 0, 64, 64); tc.fillStyle = '#c9b9a4'; tc.fillRect(0, 0, 32, 32); tc.fillRect(32, 32, 32, 32);
	const tiles = new THREE.CanvasTexture(tile);
	tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
	tiles.repeat.set(7, 4.2);
	tiles.colorSpace = THREE.SRGBColorSpace;
	box(10, 0.12, 6, new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.35 }), X, 0.06, Z);
	// Parking bays, and a white cap along the walls so the open store reads clearly from above
	for (let k = 0; k < 4; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 3).rotateX(-Math.PI / 2), paint(0xf6f0dc)); l.position.set(-9 + k * 2.9, 0.035, -9.2); g.add(l); l.material.visible = true; l.userData.clerk = true; }
	box(10.1, 0.08, 0.34, 0xfffaf0, X, 3.24, Z - 2.9);
	for (const s of [-1, 1]) box(0.34, 0.08, 6.1, 0xfffaf0, X + s * 4.9, 3.24, Z);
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
		m.traverse((o) => { if (o.isMesh) { o.material = townMaterial(o.material, { broken: true }); o.castShadow = true; o.userData.clerk = name === 'character-employee'; } });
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
	const sets = { store: [], canopy: [], sign: [], pump0: [], pump1: [] };
	g.traverse((m) => {
		if (!m.isMesh || m === lot || m.material.visible === false || m.userData.clerk) return;
		const p = g.worldToLocal(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()));
		const set = p.z < -9.4 ? 'store' : p.x > 8.8 ? 'sign' : p.y < 1.7 && Math.abs(p.x - 3.4) < 0.7 ? 'pump0' : p.y < 1.7 && Math.abs(p.x - 5.8) < 0.7 ? 'pump1' : 'canopy';
		sets[set].push(m);
	});
	const built = {};
	for (const [name, meshes] of Object.entries(sets)) {
		const bounds = new THREE.Box3();
		if (name === 'store') bounds.setFromPoints([layoutWorld(X - 5, 0, Z - 3), layoutWorld(X + 5, 3.8, Z + 3)]);
		else for (const m of meshes) bounds.expandByObject(m);
		built[name] = wreck.addBuilding({
			bounds, tough: name === 'store' ? 0.8 : 0.3, fuel: name.startsWith('pump'),
			// A broken pump goes up in flames, and takes the forecourt with it.
			onHit: name.startsWith('pump') ? (at) => wreck.onExplode(at.clone().setY(0.8), 9) : null,
			parts: meshes.map((m) => {
				m.material.side = THREE.DoubleSide;
				return { geometry: m.geometry, matrix: m.matrixWorld.clone(), material: m.material, broken: m.material, roof: roof.includes(m) };
			}),
			hide: () => { for (const m of meshes) m.visible = false; },
			show: () => { for (const m of meshes) m.visible = !(roof.includes(m) && wreck.roofOff); },
		});
	}
	const setRoof = (on) => {
		wreck.roofOff = !on;
		const s = built.store;
		if (s.cells) s.meshes.forEach((m, i) => { if (s.parts[i].roof) m.visible = on && !!m.geometry.attributes.position; });
		else for (const m of roof) m.visible = on;
	};
	// What the robbery needs to know. Positions are in the station's own frame, with the road along X.
	const V = (x, z) => new THREE.Vector3(x, 0, z);
	const layout = {
		setRoof,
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
			{ at: V(X + 2.4, Z + 0.75), y: 1.15, count: 6, stand: V(X + 2.6, Z + 1.75) },
			{ at: V(X + 1.1, Z - 2.35), y: 0.25, count: 4, stand: V(X + 1.1, Z - 1.6) },
			{ at: V(X - 3, Z + 1.0), y: 1.2, count: 2, stand: V(X - 3, Z + 1.7) },
			{ at: V(X - 1.2, Z + 1.0), y: 1.2, count: 2, stand: V(X - 1.2, Z + 1.7) },
			{ at: V(X - 3, Z - 1.6), y: 1.1, count: 2, stand: V(X - 3, Z - 1) },
		],
	};
	return { onNight, layout };
}

function buildFarm(scene, wreck, bales, barns, town) {
	const straw = paint(0xe0b84e), roll = new THREE.CylinderGeometry(0.85, 0.85, 1.3, 14).rotateZ(Math.PI / 2).translate(0, 0.85, 0);
	for (const [x, z, yaw] of bales) {
		const m = new THREE.Mesh(roll, straw);
		m.position.set(x, 0, z);
		m.rotation.y = yaw;
		m.castShadow = m.receiveShadow = true;
		scene.add(m);
		wreck.addProp('bale', m.position.clone(), yaw, {
			make: () => { const g = new THREE.Group(), c = new THREE.Mesh(roll, straw); c.castShadow = c.receiveShadow = true; g.add(c); return { group: g, box: new THREE.Box3().setFromObject(g) }; },
			hide: () => { m.visible = false; }, show: () => { m.visible = true; },
			collider: new THREE.Box3(new THREE.Vector3(x - 0.75, 0, z - 0.75), new THREE.Vector3(x + 0.75, 1.6, z + 0.75)),
		});
	}
	const red = paint(0xb8402f), trim = paint(0xfaf3e4), dark = paint(0x5a4a4a), tin = paint(0xc3c8d2, { roughness: 0.4 });
	for (const m of [red, trim, dark, tin]) m.side = THREE.DoubleSide;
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
		g.updateMatrixWorld(true);
		(town.barns ??= []).push(g);
		for (const silo of [false, true]) {
			const meshes = g.children.filter((m) => (m.position.x < -5) === silo), bounds = new THREE.Box3();
			for (const m of meshes) bounds.expandByObject(m);
			bounds.min.y = 0;
			wreck.addBuilding({
				bounds, tough: silo ? 1.4 : 0.8, parts: meshes.map((m) => ({ geometry: m.geometry, matrix: m.matrixWorld.clone(), material: m.material, broken: m.material })),
				hide: () => { for (const m of meshes) m.visible = false; }, show: () => { for (const m of meshes) m.visible = true; },
			});
		}
	}
}

// The light each sign in life.js gives off
const SIGN_GLOW = [0x3fd6c4, 0xffb703, 0x9b5cff, 0x3f7bff, 0xff5d8f, 0x4fd68a, 0x20d0d0, 0xff8fab, 0xff8a2a, 0xff4fd8, 0x8fe08c, 0x4a96ff, 0xff3d8f, 0xffd60a, 0xa050ff, 0x4aa8ff];

export async function buildTown(scene, world, wreck) {
	const town = {};
	const plan = planTown(mulberry32(7));
	const names = [...new Set(plan.out.map((p) => p.name))];
	const models = new Map(await Promise.all(names.map(async (n) => [n, await loadModel(n)])));

	// Gather every copy of a mesh in the same chunk, and draw them together.
	const depth = squashShadow();
	const brokenOf = (src, opts, solid) => { const m = townMaterial(src, { ...opts, broken: solid }); m.userData.squash = depth; return m; };
	const signs = [], paths = [], drives = [], lights = [];
	const batches = new Map(), heights = new Map(), at = new THREE.Object3D();
	for (const p of plan.out) {
		const model = models.get(p.name);
		at.position.set(p.x, p.y, p.z);
		at.rotation.y = p.yaw;
		at.scale.set(p.scale[0], p.scale[1] ?? p.scale[0], p.scale[2] ?? p.scale[0]);
		at.updateMatrix();
		model.updateMatrixWorld(true);
		const opts = { windows: /city-kit-(com|sub)/.test(p.name), seeThrough: !p.road && !p.cover && !/light|fence|car-kit/.test(p.name),
			road: !!p.road, calm: /car-kit|parasol|planter/.test(p.name), sway: p.trunk ? 0.0042 : p.cover ? 0.09 : /crop/.test(p.name) ? 0.045 : /bush/.test(p.name) ? 0.08 : 0 };
		const tint = p.solid ? Math.abs(Math.sin(p.x * 12.7 + p.z * 4.1)) % 1 : 0, copies = [], parts = [];
		const chunk = `${Math.round(p.x / CHUNK)},${Math.round(p.z / CHUNK)}`;
		const bounds = new THREE.Box3();
		if (!heights.has(p.name)) heights.set(p.name, new THREE.Box3().setFromObject(model).max.y);
		const height = heights.get(p.name) * at.scale.y;
		model.traverse((o) => {
			if (!o.isMesh) return;
			const m = new THREE.Matrix4().multiplyMatrices(at.matrix, o.matrixWorld);
			const key = `${o.geometry.uuid}|${o.material.uuid}|${chunk}`;
			if (!batches.has(key)) batches.set(key, { geometry: o.geometry, material: townMaterial(o.material, opts), road: p.road, squash: opts.seeThrough, cover: p.cover, matrices: [], tall: [], tint: [] });
			batches.get(key).matrices.push(m);
			batches.get(key).tall.push(height);
			batches.get(key).tint.push(tint);
			copies.push({ batch: batches.get(key), i: batches.get(key).matrices.length - 1, m });
			if (!p.road && !p.cover) parts.push({ geometry: o.geometry, matrix: m, material: null, broken: brokenOf(o.material, opts, !!p.solid) });
			if (p.solid) { o.geometry.computeBoundingBox(); bounds.union(o.geometry.boundingBox.clone().applyMatrix4(m)); }
		});
		// Swapping a copy out, and back in, when it breaks loose.
		const swap = (on) => {
			for (const c of copies) {
				c.batch.mesh.setMatrixAt(c.i, on ? c.m : new THREE.Matrix4().makeScale(0, 0, 0));
				c.batch.mesh.instanceMatrix.needsUpdate = true;
			}
			if (p.lamp !== undefined) town.onLamp?.(p.lamp, on);
		};
		const mine = [];
		if (p.solid && Math.max(Math.abs(p.x), Math.abs(p.z)) > 51) paths.push([p.x, p.z, p.x + Math.sin(p.yaw) * 4.4, p.z + Math.cos(p.yaw) * 4.4]);
		if (/car-kit/.test(p.name)) drives.push([p.x - Math.sin(p.yaw) * 4.2, p.z - Math.cos(p.yaw) * 4.2, p.x + Math.sin(p.yaw) * 4.2, p.z + Math.cos(p.yaw) * 4.2]);
		if (p.solid) lights.push({ x: p.x + Math.sin(p.yaw) * 2.6, z: p.z + Math.cos(p.yaw) * 2.6, r: 5, color: 0xffb060, power: 0.42 });
		const hide = () => { swap(false); for (const k of mine) town.signOn?.(k, false); }, show = () => { swap(true); for (const k of mine) town.signOn?.(k, true); };
		if (p.solid && /commercial/.test(p.name)) {
			// Shop signs over the door, blade signs up the towers, billboards on some roofs
			const f = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)), side = new THREE.Vector3(f.z, 0, -f.x), c = bounds.getCenter(new THREE.Vector3()), size = bounds.getSize(new THREE.Vector3());
			const deep = (Math.abs(f.x) > 0.5 ? size.x : size.z) / 2, wide = (Math.abs(f.x) > 0.5 ? size.z : size.x), h = size.y, n = Math.floor(Math.abs(Math.sin(p.x * 3.1 + p.z * 7.7)) * 997);
			const sign = (pos, yaw, w, t, k) => { mine.push(signs.length); lights.push({ x: pos.x + Math.sin(yaw) * 1.6, z: pos.z + Math.cos(yaw) * 1.6, r: pos.y < h ? 6.5 : 9, color: SIGN_GLOW[k % 16], power: pos.y < 4 ? 0.75 : 0.4 }); signs.push({ pos, yaw, w, h: t, pick: k % 16, base: c.clone(), tall: h }); };
			if (n % 5 < 4) sign(c.clone().addScaledVector(f, deep + 0.2).setY(Math.min(h * 0.62, 3.15)), p.yaw, Math.min(wide * 0.72, 3), 1.25, n);
			if (h > 7 && n % 3 < 2) for (const q of [0, Math.PI]) sign(c.clone().addScaledVector(f, deep + 1).addScaledVector(side, wide * 0.36 + (q ? 0.17 : -0.17) * -1).setY(h * 0.5), p.yaw + Math.PI / 2 + q, 1.7, 1.7 + (n % 3) * 0.9, n + 3);
			if (n % 4 === 1) for (const q of [0, Math.PI]) sign(c.clone().addScaledVector(f, deep * 0.5 + (q ? -0.17 : 0.17)).setY(h + 1.3), p.yaw + q, Math.min(wide * 1.05, 4.6), 2.5, 12 + Math.abs(Math.round(c.x / 6) * 3 + Math.round(c.z / 6)) % 4);
		}
		if (p.solid) {
			wreck.addBuilding({ parts, bounds, tint, hide, show, tough: /skyscraper/.test(p.name) ? 2.2 : 1 });
		} else {
			const kind = p.trunk ? 'tree' : /light/.test(p.name) ? 'lamp' : /fence|parasol|planter/.test(p.name) ? 'fence' : /car-kit/.test(p.name) ? 'car' : /bush/.test(p.name) ? 'bush' : /crop/.test(p.name) ? 'crop' : null;
			if (kind === 'crop') {
				// Crops get mown flat rather than knocked loose.
				wreck.addCrop(p.x, p.z, /corn/.test(p.name) ? 0x86b944 : 0xe6bd4f, (flat) => {
					for (const c of copies) {
						const m = c.m.clone();
						if (flat) m.scale(new THREE.Vector3(1.5, 0.09, 1.5));
						c.batch.mesh.setMatrixAt(c.i, m);
						c.batch.mesh.instanceMatrix.needsUpdate = true;
					}
				});
			} else if (kind) wreck.addProp(kind, new THREE.Vector3(p.x, 0, p.z), p.yaw, {
				hide, show, collider: kind === 'car' ? new THREE.Box3(new THREE.Vector3(p.x - 1.1, 0, p.z - 1.1), new THREE.Vector3(p.x + 1.1, 1.6, p.z + 1.1)) : p.trunk ? new THREE.Box3(new THREE.Vector3(p.x - 0.25, 0, p.z - 0.25), new THREE.Vector3(p.x + 0.25, 3, p.z + 0.25)) : null,
				make: () => {
					const g = new THREE.Group(), back = new THREE.Matrix4().makeRotationY(-p.yaw).multiply(new THREE.Matrix4().makeTranslation(-p.x, 0, -p.z));
					for (const q of parts) {
						const m = new THREE.Mesh(q.geometry, q.broken);
						back.clone().multiply(q.matrix).decompose(m.position, m.quaternion, m.scale);
						m.castShadow = m.receiveShadow = true;
						g.add(m);
					}
					const box = new THREE.Box3().setFromObject(g);
					if (kind === 'tree') { box.min.x *= 0.6; box.max.x *= 0.6; box.min.z *= 0.6; box.max.z *= 0.6; }
					return { group: g, box };
				},
			});
		}
	}
	const cover = [];
	for (const b of batches.values()) {
		let geometry = b.geometry;
		if (b.squash) {
			// Same shape, plus each copy's height so the shader knows how far to squash it.
			geometry = new THREE.BufferGeometry();
			for (const [k, v] of Object.entries(b.geometry.attributes)) geometry.setAttribute(k, v);
			geometry.setIndex(b.geometry.index);
			geometry.setAttribute('tall', new THREE.InstancedBufferAttribute(new Float32Array(b.tall), 1));
			geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(b.tint), 1));
		}
		const mesh = new THREE.InstancedMesh(geometry, b.material, b.matrices.length);
		b.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
		b.mesh = mesh;
		if (b.squash) mesh.customDepthMaterial = depth;
		if (b.cover) {
			// Small plants: skipped in road reflections, and only drawn near the action.
			mesh.layers.set(1);
			cover.push(mesh);
		}
		mesh.castShadow = !b.road && !b.cover;
		mesh.receiveShadow = true;
		mesh.computeBoundingSphere();
		scene.add(mesh);
	}

	// Ground: one big collider under the whole map, top at y = 0.
	const ground = grassMaterial();
	const plane = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100).rotateX(-Math.PI / 2), ground);
	plane.position.y = -0.06;
	plane.receiveShadow = true;
	scene.add(plane);
	fixedBox(world, 0, -5, 0, 260, 5, 260);

	const { onNight, layout } = await buildStation(scene, wreck, plan.asphalt);
	buildFarm(scene, wreck, plan.bales, plan.barns, town);
	// Now everything's placed, tie it to the ground and light it.
	const at2 = { tree: [2.3, 0.85], bush: [1.3, 0.6], lamp: [0.8, 0.8], bale: [1.5, 0.8], fence: [0.7, 0.35] };
	bakeContact({
		boxes: [...wreck.buildings.map((b) => b.bounds), ...wreck.props.filter((p) => p.kind === 'car').map((p) => p.collider)],
		trunks: wreck.props.filter((p) => at2[p.kind]).map((p) => [p.pos.x, p.pos.z, ...at2[p.kind]]),
		paths, drives, roads: plan.asphalt,
	});
	plan.lamps.forEach((h, i) => lights.push({ x: h.x, z: h.z, r: 9.5, color: 0xffa040, power: 0.95, lamp: i }));
	for (const [x, z, rr, c, pw] of [[10.5, STATION_Z - 3, 9, 0xffc070, 1], [7, STATION_Z + 4.6, 10, 0xfff0c0, 1], [9, STATION_Z - 3, 7, 0xff5a4a, 0.4]]) lights.push({ x, z, r: rr, color: c, power: pw });
	town.repaint = bakeGlow(lights);
	town.repaint();
	town.lampGlow = (i, on) => { const l = lights.find((q) => q.lamp === i); if (l) l.on = on; town.stale = true; };
	town.hills = buildHills(scene, riverZ);

	return Object.assign(town, { signs, cover, ground, asphalt: plan.asphalt, lamps: plan.lamps, onNight, station: layout });
}
