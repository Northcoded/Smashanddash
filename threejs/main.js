// Three.js build: scene setup, crash comedy, skids, controls and the main loop.
import * as THREE from 'three';
import { createPhysics } from './physics.js';
import { buildTown, loadModel, START_POS } from './map.js';
import { Car } from './car.js';
import { Crew } from './crew.js';
import { Effects } from './effects.js';
import { ChaseCamera } from './camera.js';
import { Look } from './look.js';
import { TIMES } from './presets.js';

const STEP = 1 / 60;                 // fixed physics step, same as Godot's 60 Hz
const CRASH_SPEED_DROP = 9.0;        // m/s lost within CRASH_WINDOW counts as a crash
const CRASH_WINDOW = 6;              // physics steps, a tenth of a second. Full braking only loses 3 m/s in that.
const CRASH_COOLDOWN = 3.0;
const SKID_INTERVAL = 0.08;
const SKID_MAX = 240;
const GRAB_KEY = 'KeyG';
const BELT_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];

// Renderer, scene, camera. Add ?q=low to the address for a lighter version.
const low = new URLSearchParams(location.search).get('q') === 'low';
const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
renderer.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 1, 450);
const look = new Look(renderer, scene, camera, { low });

// Input
const input = { up: false, down: false, left: false, right: false, handbrake: false };
const KEY_MAP = {
	ArrowUp: 'up', KeyW: 'up',
	ArrowDown: 'down', KeyS: 'down',
	ArrowLeft: 'left', KeyA: 'left',
	ArrowRight: 'right', KeyD: 'right',
	Space: 'handbrake',
};

// Skid marks
const skidMat = new THREE.MeshStandardMaterial({
	color: 0x2a1d14, transparent: true, opacity: 0.7, depthWrite: false,
	polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
});
const skids = [];

function addSkid(car, localX) {
	const local = new THREE.Vector3(localX, -0.26, 1.1);   // under the rear wheel, car frame
	const world = car.group.localToWorld(local);
	const len = Math.max(0.6, car.horizontalSpeed() * 0.1);
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, len), skidMat);
	mesh.position.copy(world);
	mesh.quaternion.copy(car.group.quaternion);
	mesh.rotateX(-Math.PI / 2);
	mesh.castShadow = false;
	scene.add(mesh);
	skids.push(mesh);
	if (skids.length > SKID_MAX) {
		const old = skids.shift();
		scene.remove(old);
		old.geometry.dispose();
	}
}

// Build everything
const world = await createPhysics();
world.timestep = STEP;
const [town, carModel, jobs] = await Promise.all([
	buildTown(scene, world),
	loadModel('car-kit/sedan-sports'),
	fetch('../data/jobs.json').then((r) => r.json()),
]);
look.ground = town.ground;
look.onNight = town.onNight;
look.addRoadReflections(town.asphalt);
look.addLamps(town.lamps);
look.setTime(jobs.jobs.find((j) => j.id === 'corner_store')?.time_of_day ?? 'dusk');
const car = new Car(scene, world, START_POS, carModel);
const effects = new Effects(scene);

const CREW_SEATS = [
	{ shirt: 0xe0701f, seat: new THREE.Vector3(-0.5, -0.25, -0.5) },  // driver
	{ shirt: 0x7a7a3a, seat: new THREE.Vector3(0.5, -0.25, -0.5) },   // mechanic
	{ shirt: 0xd9a441, seat: new THREE.Vector3(-0.5, -0.25, 0.7) },   // lookout
	{ shirt: 0x7b4f6e, seat: new THREE.Vector3(0.5, -0.25, 0.7) },    // gunner
];
const crew = CREW_SEATS.map((s) => new Crew(scene, world, s.seat, s.shirt));

car.sync();
const chase = new ChaseCamera(camera, car);

// Key handling. Edge-triggered, so a held key doesn't repeat.
window.addEventListener('keydown', (e) => {
	if (KEY_MAP[e.code]) {
		input[KEY_MAP[e.code]] = true;
		e.preventDefault();
	}
	if (e.repeat) return;
	if (e.code === GRAB_KEY) {
		for (const c of crew) {
			if (c.tryGrab(car)) break;
		}
	}
	if (e.code === 'KeyT') {
		const names = Object.keys(TIMES);
		look.setTime(names[(names.indexOf(look.timeName) + 1) % names.length]);
	}
	const belt = BELT_KEYS.indexOf(e.code);
	if (belt >= 0) crew[belt].toggleBelt();
});
window.addEventListener('keyup', (e) => {
	if (KEY_MAP[e.code]) input[KEY_MAP[e.code]] = false;
});
window.addEventListener('resize', () => {
	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	look.resize(window.innerWidth, window.innerHeight);
});

// Crash and drift state
const recent = [];   // the car's last few velocities, oldest first
let crashCooldown = 0;
let skidTimer = 0;

function crash() {
	// Everyone who isn't belted in goes out the windows, carrying 40% of the car's speed.
	const before = recent[0];
	const carry = { x: before.x * 0.4, y: 0, z: before.z * 0.4 };
	for (const c of crew) {
		if (!c.belted) c.launch(car, carry);
	}
	effects.crashSparks(car.group.position);
}

function stepPhysics(dt) {
	const v = car.body.linvel();
	recent.push({ x: v.x, z: v.z, speed: Math.hypot(v.x, v.z) });
	if (recent.length > CRASH_WINDOW) recent.shift();

	car.update(input, dt);
	for (const c of crew) c.update(dt, car);
	world.step();
	car.sync();

	// Losing a lot of speed very quickly means a crash.
	if (recent[0].speed - car.horizontalSpeed() > CRASH_SPEED_DROP && crashCooldown <= 0) {
		crash();
		crashCooldown = CRASH_COOLDOWN;
	}
	crashCooldown -= dt;

	// Skid marks and drift dust while drifting.
	if (car.drifting) {
		skidTimer += dt;
		if (skidTimer >= SKID_INTERVAL) {
			skidTimer = 0;
			addSkid(car, -0.9);
			addSkid(car, 0.9);
			for (const x of [-0.8, 0.8, 0]) effects.drift(car.group.localToWorld(new THREE.Vector3(x, -0.2, 1.5)));
		}
	}
}

// Main loop: fixed physics steps, then visuals.
const clock = new THREE.Clock();
let acc = 0;
function animate() {
	requestAnimationFrame(animate);
	if (window.game?.paused) return;
	const dt = Math.min(clock.getDelta(), 0.1);
	acc += dt;
	while (acc >= STEP) {
		stepPhysics(STEP);
		acc -= STEP;
	}
	draw(dt);
}

function draw(dt) {
	for (const c of crew) c.syncVisual();
	car.animate(dt, input, look.t.night);
	effects.update(dt);
	const outside = crew.filter((c) => c.isOut).map((c) => {
		const t = c.torsoBody.translation();
		return new THREE.Vector3(t.x, t.y, t.z);
	});
	chase.update(dt, car, outside);
	look.update(chase.focus, chase.dir);
	look.render();
}
animate();

// Handy in the console for tuning, and used by automated checks.
window.game = { car, crew, world, scene, renderer, stepPhysics, draw, input, look, chase };

document.getElementById('loading')?.remove();
