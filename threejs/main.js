// Autumn Pursuit, Three.js build. Ports main.gd: scene, lighting, crash comedy, skids, camera, controls.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createPhysics } from './physics.js';
import { buildTown, START_POS } from './map.js';
import { Car, CAR } from './car.js';
import { Crew, STATE } from './crew.js';
import { Effects } from './effects.js';
import { PRESETS, PRESET_ACTIVE } from './presets.js';

const STEP = 1 / 60;                 // fixed physics step, same as Godot's 60 Hz
const CRASH_SPEED_DROP = 9.0;        // m/s lost in one step counts as a crash
const CRASH_COOLDOWN = 3.0;
const SKID_INTERVAL = 0.08;
const SKID_MAX = 240;
const GRAB_KEY = 'KeyG';
const BELT_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];

// Renderer, scene, camera
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const preset = PRESETS[PRESET_ACTIVE];
scene.background = new THREE.Color(preset.sky_horizon);
scene.fog = new THREE.FogExp2(new THREE.Color(preset.fog), preset.fog_density);

// Reflections: a studio environment map gives the car and the windows something to reflect.
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

// Lights: a low sun for the dusk key light, plus a cool fill.
const el = THREE.MathUtils.degToRad(preset.sun_elevation);
const sun = new THREE.DirectionalLight(new THREE.Color(preset.key), 2.2);
const sunOffset = new THREE.Vector3(-Math.cos(el) * 90, Math.sin(el) * 90, 45);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 200 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(new THREE.Color(preset.fill), new THREE.Color(preset.sky_top), 0.6));

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 800);

// Post-processing: bloom for the headlights and sparks, then tone mapping out.
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.35, 0.5, 0.85));
composer.addPass(new OutputPass());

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
	polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
});
const skids = [];

function addSkid(car, localX) {
	const local = new THREE.Vector3(localX, -0.25, 1.4);   // under the rear wheel, car frame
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
await buildTown(scene, world);
const car = new Car(scene, world, START_POS);
const effects = new Effects(scene);

const CREW_SEATS = [
	{ shirt: 0xe0701f, seat: new THREE.Vector3(-0.5, -0.25, -0.5) },  // driver
	{ shirt: 0x7a7a3a, seat: new THREE.Vector3(0.5, -0.25, -0.5) },   // mechanic
	{ shirt: 0xd9a441, seat: new THREE.Vector3(-0.5, -0.25, 0.7) },   // lookout
	{ shirt: 0x7b4f6e, seat: new THREE.Vector3(0.5, -0.25, 0.7) },    // gunner
];
const crew = CREW_SEATS.map((s) => new Crew(scene, world, s.seat, s.shirt));

// Start the camera behind the car
car.sync();
camera.position.copy(car.group.position).add(new THREE.Vector3(0, 18, 14));
camera.lookAt(car.group.position);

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
	const belt = BELT_KEYS.indexOf(e.code);
	if (belt >= 0) crew[belt].toggleBelt();
});
window.addEventListener('keyup', (e) => {
	if (KEY_MAP[e.code]) input[KEY_MAP[e.code]] = false;
});
window.addEventListener('resize', () => {
	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize(window.innerWidth, window.innerHeight);
	composer.setSize(window.innerWidth, window.innerHeight);
});

// Crash and drift state
let prevSpeed = 0;
let prevVel = { x: 0, y: 0, z: 0 };
let crashCooldown = 0;
let skidTimer = 0;

function crash() {
	// Everyone who isn't belted in goes out the windows, carrying 40% of the car's speed.
	const carry = { x: prevVel.x * 0.4, y: prevVel.y * 0.4, z: prevVel.z * 0.4 };
	for (const c of crew) {
		if (!c.belted) c.launch(car, carry);
	}
	effects.crashSparks(car.group.position);
}

function stepPhysics(dt) {
	const v = car.body.linvel();
	prevVel = { x: v.x, y: v.y, z: v.z };

	car.update(input, dt);
	for (const c of crew) c.update(dt, car);
	world.step();
	car.sync();

	// A big speed drop in one step means a crash.
	const speed = car.horizontalSpeed();
	if (prevSpeed - speed > CRASH_SPEED_DROP && crashCooldown <= 0) {
		crash();
		crashCooldown = CRASH_COOLDOWN;
	}
	prevSpeed = speed;
	crashCooldown -= dt;

	// Skid marks and drift dust while drifting.
	if (car.drifting) {
		skidTimer += dt;
		if (skidTimer >= SKID_INTERVAL) {
			skidTimer = 0;
			addSkid(car, -0.9);
			addSkid(car, 0.9);
			const rear = car.group.localToWorld(new THREE.Vector3(0, 0.1, 1.4));
			effects.drift(rear, 2);
		}
	}
}

// Camera follows the car from behind and above.
function updateCamera(dt) {
	const fwd = car.forward();
	const target = car.group.position;
	const desired = target.clone().addScaledVector(fwd, -14).add(new THREE.Vector3(0, 18, 0));
	camera.position.lerp(desired, 1 - Math.exp(-6 * dt));
	camera.lookAt(target);
	// The sun travels with the car, so shadows work everywhere on the map.
	sun.position.copy(target).add(sunOffset);
	sun.target.position.copy(target);
}

// Main loop: fixed physics steps, then visuals.
const clock = new THREE.Clock();
let acc = 0;
function animate() {
	requestAnimationFrame(animate);
	const dt = Math.min(clock.getDelta(), 0.1);
	acc += dt;
	while (acc >= STEP) {
		stepPhysics(STEP);
		acc -= STEP;
	}
	for (const c of crew) c.syncVisual();
	effects.update(dt);
	updateCamera(dt);
	composer.render();
}
animate();

// Handy in the console for tuning, and used by automated checks.
window.game = { car, crew, world, scene, renderer, stepPhysics, input };

document.getElementById('loading')?.remove();
