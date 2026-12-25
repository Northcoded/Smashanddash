// The town map, ported from world_map.gd. Pieces come from the Kenney kit in assets/kenney/.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RAPIER } from './physics.js';
import { GROUP, ALL, interactionGroups } from './groups.js';

const KIT = '../assets/kenney/';
const KIT_SCALE = 4.0;     // buildings and trees
const TILE = 6.0;          // world units per grid cell. Road pieces are 1 unit wide, so they scale by this.
const ROAD_Y = 0.02;        // asphalt is at the bottom of the road piece, so lift it just clear of the ground
const DOWNTOWN_RADIUS = 60.0;
const MIXED_RADIUS = 130.0;
const OUTSKIRTS_RADIUS = 220.0;
const DOWNTOWN_STEP = 4;   // grid cells between downtown roads
const MIXED_STEP = 6;      // grid cells between mixed-block roads

export const STORE_POS = new THREE.Vector3(-8.0, 0.0, -190.0);
export const START_POS = new THREE.Vector3(0.0, 1.0, -172.0);

const DOWNTOWN_BUILDINGS = [
	'city-kit-commercial/building-skyscraper-a',
	'city-kit-commercial/building-skyscraper-b',
	'city-kit-commercial/building-skyscraper-c',
	'city-kit-commercial/building-skyscraper-d',
	'city-kit-commercial/building-skyscraper-e',
	'city-kit-commercial/building-a',
	'city-kit-commercial/building-b',
	'city-kit-commercial/building-c',
	'city-kit-commercial/building-d',
	'city-kit-commercial/building-e',
];
const MIXED_BUILDINGS = [
	'city-kit-suburban/building-type-a',
	'city-kit-suburban/building-type-b',
	'city-kit-suburban/building-type-c',
	'city-kit-suburban/building-type-d',
	'city-kit-suburban/building-type-e',
	'city-kit-suburban/building-type-f',
];
const TREES = [
	'nature-kit/tree_default',
	'nature-kit/tree_oak',
	'nature-kit/tree_pineRoundA',
	'nature-kit/tree_simple',
];
const STORE = 'city-kit-commercial/building-a';

// Seeded random so the same town appears every run.
function mulberry32(seed) {
	return () => {
		seed |= 0;
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function gridStep(dist) {
	if (dist <= DOWNTOWN_RADIUS) return DOWNTOWN_STEP;
	if (dist <= MIXED_RADIUS) return MIXED_STEP;
	return 0; // outskirts: only the two spokes through the centre
}

// Works out every piece's position first, so the models can load in parallel.
function planTown(rand) {
	const out = [];
	const n = Math.ceil(OUTSKIRTS_RADIUS / TILE);
	for (let i = -n; i <= n; i++) {
		for (let j = -n; j <= n; j++) {
			const pos = new THREE.Vector3(i * TILE, 0, j * TILE);
			const dist = pos.length();
			if (dist > OUTSKIRTS_RADIUS) continue;

			const step = gridStep(dist);
			const onI = i === 0 || (step > 0 && i % step === 0);
			const onJ = j === 0 || (step > 0 && j % step === 0);

			if (onI || onJ) {
				// The straight piece runs along X, so north-south roads turn 90 degrees.
				// The ground collider covers roads, so road pieces need no collider of their own.
				if (onI && onJ) out.push({ name: 'city-kit-roads/road-crossroad', pos, yaw: 0, collide: false });
				else if (onI) out.push({ name: 'city-kit-roads/road-straight', pos, yaw: Math.PI / 2, collide: false });
				else out.push({ name: 'city-kit-roads/road-straight', pos, yaw: 0, collide: false });
			} else if (dist <= MIXED_RADIUS) {
				if (rand() <= 0.7) {
					const list = dist <= DOWNTOWN_RADIUS ? DOWNTOWN_BUILDINGS : MIXED_BUILDINGS;
					const name = list[Math.floor(rand() * list.length)];
					out.push({ name, pos, yaw: Math.floor(rand() * 4) * (Math.PI / 2), collide: true });
				}
			} else if (rand() <= 0.12) {
				const name = TREES[Math.floor(rand() * TREES.length)];
				const jitter = new THREE.Vector3(rand() * 4 - 2, 0, rand() * 4 - 2);
				out.push({ name, pos: pos.clone().add(jitter), yaw: rand() * Math.PI * 2, collide: false });
			}
		}
	}
	out.push({ name: STORE, pos: STORE_POS.clone(), yaw: 0, collide: true });
	return out;
}

function greyBox() {
	const mesh = new THREE.Mesh(
		new THREE.BoxGeometry(1, 1, 1),
		new THREE.MeshStandardMaterial({ color: 0x6b6b6b, roughness: 0.9 })
	);
	const group = new THREE.Group();
	group.add(mesh);
	return group;
}

// Gives a piece a box collider that covers its meshes.
function addBoxCollider(world, obj) {
	const box = new THREE.Box3().setFromObject(obj);
	const size = box.getSize(new THREE.Vector3());
	const center = box.getCenter(new THREE.Vector3());
	const half = { x: Math.max(size.x / 2, 0.05), y: Math.max(size.y / 2, 0.05), z: Math.max(size.z / 2, 0.05) };
	const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z));
	const desc = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
		.setCollisionGroups(interactionGroups(GROUP.WORLD, ALL));
	world.createCollider(desc, body);
}

export async function buildTown(scene, world) {
	const loader = new GLTFLoader();
	const placements = planTown(mulberry32(1));

	// Load each unique piece once, then clone it for every placement.
	const names = [...new Set(placements.map((p) => p.name))];
	const models = new Map();
	await Promise.all(names.map(async (name) => {
		try {
			const gltf = await loader.loadAsync(`${KIT}${name}.glb`);
			models.set(name, gltf.scene);
		} catch (err) {
			console.warn(`Missing piece ${name}, using a grey box`, err);
			models.set(name, null);
		}
	}));

	const batches = new Map();
	for (const p of placements) {
		const obj = (models.get(p.name) ?? greyBox()).clone(true);
		const isRoad = p.name.startsWith('city-kit-roads/');
		obj.position.copy(p.pos);
		if (isRoad) obj.position.y = ROAD_Y;
		obj.rotation.y = p.yaw;
		obj.scale.setScalar(isRoad ? TILE : KIT_SCALE);
		obj.updateMatrixWorld(true);
		if (p.collide) addBoxCollider(world, obj);
		// Collect every copy of the same mesh, to draw them together below.
		obj.traverse((o) => {
			if (!o.isMesh) return;
			const key = `${o.geometry.uuid}|${o.material.uuid}`;
			if (!batches.has(key)) batches.set(key, { geometry: o.geometry, material: o.material, isRoad, matrices: [] });
			batches.get(key).matrices.push(o.matrixWorld.clone());
		});
	}
	for (const b of batches.values()) {
		const mesh = new THREE.InstancedMesh(b.geometry, b.material, b.matrices.length);
		b.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
		mesh.castShadow = !b.isRoad;
		mesh.receiveShadow = true;
		scene.add(mesh);
	}

	// Ground: one big collider under the whole map, top at y = 0.
	const groundMat = new THREE.MeshStandardMaterial({ color: 0x7a7a3a, roughness: 0.95 });
	const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), groundMat);
	ground.rotation.x = -Math.PI / 2;
	ground.position.y = -0.02;
	ground.receiveShadow = true;
	scene.add(ground);
	const groundBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.25, 0));
	world.createCollider(
		RAPIER.ColliderDesc.cuboid(260, 0.25, 260).setCollisionGroups(interactionGroups(GROUP.WORLD, ALL)),
		groundBody
	);

	// Street lamps along the north-south spoke. Capped at a handful of point lights for speed.
	for (const z of [-150, -100, -50, 0, 50, 100, 150]) {
		const lamp = new THREE.PointLight(0xffc27a, 6, 30, 2);
		lamp.position.set(3.2, 5.0, z);
		scene.add(lamp);
	}
}
