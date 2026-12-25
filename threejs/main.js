// Three.js build: scene setup, crash comedy, skids, controls and the main loop.
import * as THREE from 'three';
import { createPhysics } from './physics.js';
import { buildTown, loadModel, START_POS, isRoad, inRiver, TILE } from './map.js';
import { Car } from './car.js';
import { Crew, STATE } from './crew.js';
import { Effects } from './effects.js';
import { ChaseCamera } from './camera.js';
import { Look } from './look.js';
import { TIMES } from './presets.js';
import { Cops } from './cops.js';
import { Job } from './job.js';
import { Hud } from './hud.js';
import { Save } from './save.js';
import { Gadgets } from './gadgets.js';
import { Guide } from './guide.js';
import { buildGrass } from './grass.js';
import { buildSigns, buildStringLights, buildRiver, buildBridges, Townsfolk, Air } from './life.js';
import { Wreckage } from './destruct.js';
import { ROOFS, shared } from './materials.js';

const STEP = 1 / 60;                 // fixed physics step, same as Godot's 60 Hz
const BUMP = 8.5;                      // m/s lost within CRASH_WINDOW that shakes the car
const THROW = 11.5;                  // m/s lost that starts throwing people out
const CRASH_WINDOW = 18;             // physics steps, 0.3 seconds. Full braking only loses 8 m/s in that.
const CRASH_COOLDOWN = 3.0;
const SKID_INTERVAL = 0.05;
const SKID_MAX = 1400;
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
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 1, 900);
camera.layers.enable(1);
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

// Skid marks: one strip of rubber per rear wheel, drawn as a single mesh.
const skidGeo = new THREE.BufferGeometry();
const skidPos = new Float32Array(SKID_MAX * 18);
skidGeo.setAttribute('position', new THREE.BufferAttribute(skidPos, 3));
const skidMesh = new THREE.Mesh(skidGeo, new THREE.MeshBasicMaterial({
	color: 0x1a1518, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
}));
skidMesh.frustumCulled = false;
scene.add(skidMesh);
let nextSkid = 0;
let lastEdges = null;

function layRubber(car) {
	const edges = [-0.8, 0.8].map((x) => [-0.14, 0.14].map((w) => { const p = car.group.localToWorld(new THREE.Vector3(x + w, 0, 1.1)); return [p.x, 0.045, p.z]; }));
	if (lastEdges) edges.forEach(([a, b], k) => {
		const [c, d] = lastEdges[k];
		skidPos.set([...c, ...d, ...a, ...d, ...b, ...a], nextSkid * 18);
		nextSkid = (nextSkid + 1) % SKID_MAX;
	});
	lastEdges = edges;
	skidGeo.attributes.position.needsUpdate = true;
}

// Build everything
const world = await createPhysics();
world.timestep = STEP;
const effects = new Effects(scene);
const wreck = new Wreckage(scene, world, effects);
wreck.palette = ROOFS;
const [town, carModel, copModel, jobs, shop] = await Promise.all([
	buildTown(scene, world, wreck),
	loadModel('car-kit/sedan-sports'),
	loadModel('car-kit/police'),
	fetch('../data/jobs.json').then((r) => r.json()),
	fetch('../data/gadgets.json').then((r) => r.json()),
]);
look.ground = town.ground;
look.hills = town.hills;
look.onNight = town.onNight;
// Use the sign lettering if it arrives quickly, and carry on without it if not.
await Promise.race([document.fonts?.load('700 60px Fredoka').catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
town.signOn = buildSigns(scene, town.signs);
buildRiver(scene);
if (!low) buildGrass(scene);
town.onNight.push(buildBridges(scene));
town.onNight.push(buildStringLights(scene));
const folk = new Townsfolk(scene), air = new Air(scene);
look.addRoadReflections(town.asphalt);
look.addLamps(town.lamps);
const def = jobs.jobs.find((j) => j.id === 'corner_store');
look.setTime(def.time_of_day);
const car = new Car(scene, world, START_POS, carModel);

const CREW_SEATS = [
	{ shirt: 0xe0701f, seat: new THREE.Vector3(-0.5, -0.25, -0.5) },  // driver
	{ shirt: 0x7a7a3a, seat: new THREE.Vector3(0.5, -0.25, -0.5) },   // mechanic
	{ shirt: 0xd9a441, seat: new THREE.Vector3(-0.5, -0.25, 0.7) },   // lookout
	{ shirt: 0x7b4f6e, seat: new THREE.Vector3(0.5, -0.25, 0.7) },    // gunner
];
const crew = CREW_SEATS.map((s) => new Crew(scene, world, s.seat, s.shirt));

car.sync();
const chase = new ChaseCamera(camera, car);
const cops = new Cops(scene, world, copModel, def.police.initial_units, { wreck, effects });
const hud = new Hud(), save = new Save();
const gadgets = new Gadgets({ scene, wreck, effects, car, cops, hud, save, defs: shop.gadgets });
const job = new Job({ scene, def, station: town.station, car, crew, cops, hud, save, gadgets, wreck });
hud.onBuy = (i) => job.buy(i);
town.onLamp = (i, on) => { look.lampOn(i, on); town.lampGlow(i, on); };
const cars = () => [car, ...(cops.active ? cops.units.filter((u) => u.alive).map((u) => u.car) : [])];
let slow = 0;   // seconds of slow motion left
wreck.onExplode = (at, radius) => { slow = Math.max(slow, 0.55); wreck.explode(at, radius, cars(), crew); };
wreck.onShake = (power, at) => chase.shake(power * THREE.MathUtils.clamp(1.4 - at.distanceTo(car.group.position) / 50, 0, 1));
const guide = new Guide(scene, job);

// Road help: ease the car back in line with the street, and toward the middle of it.
car.assist = (c, fwd) => {
	const p = c.group.position, i = Math.round(p.x / TILE), j = Math.round(p.z / TILE);
	if (!isRoad(i, j)) return 0;
	const alongZ = Math.abs(fwd.z) > Math.abs(fwd.x), s = Math.sign(alongZ ? fwd.z : fwd.x);
	if (!(alongZ ? isRoad(i, j + s) : isRoad(i + s, j))) return 0;
	const off = alongZ ? (p.x - i * TILE) * s : -(p.z - j * TILE) * s;      // how far left of the middle
	const turn = alongZ ? fwd.x * s : -fwd.z * s;                            // how far the nose points left
	if (Math.abs(turn) > 0.5) return 0;
	return -(turn * 3.2 + THREE.MathUtils.clamp(off * 0.22, -0.3, 0.3));
};
const INTO_STORE = new THREE.Vector3(1, 0, 0);
const PARKED = { handbrake: true };

function restart() {
	wreck.reset();
	effects.clear();
	slow = 0;
	skidPos.fill(0);
	for (const c of crew) c.putBack(car);
	car.place(START_POS.x, START_POS.z, Math.PI);
	for (const c of crew) c.putBack(car);
	recent.length = 0;
	crashCooldown = bumpCooldown = 0;
	chase.dir.copy(car.forward());
	look.setTime(def.time_of_day);
	job.reset();
}

// Key handling. Edge-triggered, so a held key doesn't repeat.
window.addEventListener('keydown', (e) => {
	if (KEY_MAP[e.code]) {
		input[KEY_MAP[e.code]] = true;
		e.preventDefault();
	}
	if (e.repeat) return;
	if (e.code === 'KeyE') job.action();
	if (e.code === 'KeyR') restart();
	if (e.code === GRAB_KEY) job.grab();
	if (e.code === 'KeyF' && job.phase === 'escape' && job.me.state === STATE.HELD) gadgets.use();
	if (e.code === 'KeyQ') gadgets.next();
	if (job.phase === 'result') {
		if (/^Digit[1-9]$/.test(e.code)) job.buy(Number(e.code[5]) - 1);
		return;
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
let bumpCooldown = 0;
let wedged = 0;
let skidTimer = 0;
let turf = 0;

// Bits of bodywork fly off in a crash.
const partModels = await Promise.all(['debris-door', 'debris-bumper', 'debris-tire', 'debris-plate-a', 'debris-plate-small-a', 'debris-bolt'].map((n) => loadModel(`car-kit/${n}`)));
function scatterParts(v) {
	for (const model of partModels) {
		const g = new THREE.Group(), m = model.clone(true);
		m.scale.setScalar(1.4);
		m.traverse((o) => { o.castShadow = true; });
		g.add(m);
		const box = new THREE.Box3().setFromObject(g), r = () => Math.random() - 0.5;
		wreck.addLoose(g, box, car.group.position.clone().add(new THREE.Vector3(r() * 2, 1.2, r() * 2)), new THREE.Quaternion(), new THREE.Vector3(v.x * 0.4 + r() * 8, 4 + Math.random() * 4, v.z * 0.4 + r() * 8), 12, { mass: 8 });
	}
}

function crash(lost) {
	// The harder the hit, the more people go out the windows. Belts keep you in.
	const before = recent[0];
	const carry = { x: before.x * 0.25, y: 0, z: before.z * 0.25 };
	const loose = crew.filter((c) => !c.belted && c.state === STATE.HELD).sort(() => Math.random() - 0.5);
	const count = Math.ceil((lost - THROW) / 3);
	for (const c of loose.slice(0, count)) c.launch(car, carry);
	effects.crashSparks(car.group.position);
	chase.shake(0.9);
	slow = 0.75;
	scatterParts(before);
}

function stepPhysics(dt) {
	const v = car.body.linvel();
	recent.push({ x: v.x, z: v.z, speed: Math.hypot(v.x, v.z) });
	if (recent.length > CRASH_WINDOW) recent.shift();

	// You drive unless you're on foot, waiting for the crew, or the job's over.
	const driving = (job.phase === 'arrive' || job.phase === 'escape') && job.me.state === STATE.HELD;
	car.update(driving ? input : job.phase === 'escape' ? {} : PARKED, dt);
	gadgets.update(dt);

	// Wedged against something? Keep your foot down and the car bursts free.
	wedged = driving && (input.up || input.down) && car.horizontalSpeed() < 1.8 ? wedged + dt : 0;
	if (wedged > 0.55) {
		wedged = 0;
		const f = car.forward().multiplyScalar(input.up ? 10.5 : -8.5);
		car.body.setLinvel({ x: f.x, y: 0, z: f.z }, true);
		effects.dust(car.group.position, 6, 1.4);
		chase.shake(0.3);
	}
	cops.update(dt, car);
	for (const c of crew) c.update(dt, car);
	job.update(dt, input, chase.dir);
	for (const c of cars()) wreck.ram(c);
	world.step();
	wreck.update(dt);
	car.sync();
	for (const u of cops.units) if (u.alive) u.car.sync();

	// Losing a lot of speed very quickly means a crash.
	const lost = recent[0].speed - car.horizontalSpeed();
	bumpCooldown -= dt;
	if (!job.robbing) {
		if (lost > THROW && crashCooldown <= 0) {
			crash(lost);
			crashCooldown = CRASH_COOLDOWN;
		} else if (lost > BUMP && bumpCooldown <= 0) {
			chase.shake(0.45);
			effects.crashSparks(car.group.position);
			bumpCooldown = 0.6;
		}
	}
	crashCooldown -= dt;

	// Skid marks and drift dust while drifting.
	if (car.drifting) {
		skidTimer += dt;
		if (skidTimer >= SKID_INTERVAL) {
			skidTimer = 0;
			layRubber(car);
			for (const x of [-0.8, 0.8, 0]) effects.drift(car.group.localToWorld(new THREE.Vector3(x, -0.2, 1.5)));
		}
	} else lastEdges = null;

	// In the river: it drags, and sends up spray.
	const wade = car.group.position;
	if (inRiver(wade.x, wade.z, -0.5) && !isRoad(Math.round(wade.x / TILE), Math.round(wade.z / TILE)) && wade.y < 0.8) {
		const v = car.body.linvel(), hold = Math.exp(-1.9 * dt);
		car.body.setLinvel({ x: v.x * hold, y: v.y, z: v.z * hold }, true);
		if (car.horizontalSpeed() > 3 && Math.random() < 0.6) effects.bits(car.group.localToWorld(new THREE.Vector3(Math.random() * 2.4 - 1.2, 0, -1.6)), new THREE.Vector3(v.x * 0.5, 4, v.z * 0.5), 2, 0xbfeeff);
	}

	// Off the road, the wheels throw up dirt and grass.
	const cp = car.group.position, speed = car.horizontalSpeed();
	if (speed > 9 && !job.robbing && !isRoad(Math.round(cp.x / TILE), Math.round(cp.z / TILE))) {
		turf += dt;
		if (turf > 0.05) {
			turf = 0;
			const v = car.body.linvel(), back = new THREE.Vector3(-v.x * 0.12, 1.5, -v.z * 0.12);
			for (const x of [-0.8, 0.8]) effects.bits(car.group.localToWorld(new THREE.Vector3(x, 0, 1.4)), back, 1, Math.random() < 0.5 ? 0x6b4a30 : 0x5f8f42);
		}
	}
}

// Main loop: fixed physics steps, then visuals.
const clock = new THREE.Clock();
let acc = 0;
function animate() {
	requestAnimationFrame(animate);
	if (window.game?.paused) return;
	frame(Math.min(clock.getDelta(), 0.1));
}

function frame(real) {
	// Big hits play out in slow motion, then ease back to full speed.
	slow = Math.max(0, slow - real);
	const dt = real * (1 - 0.72 * Math.min(1, slow / 0.3));
	acc += dt;
	while (acc >= STEP) {
		stepPhysics(STEP);
		acc -= STEP;
	}
	draw(dt);
}

function draw(dt) {
	shared.uTime.value += dt;
	// Widen the view a little with speed.
	const wide = 38 + 7 * Math.min(1, car.horizontalSpeed() / 23) ** 2;
	camera.fov += (wide - camera.fov) * (1 - Math.exp(-3 * dt));
	camera.updateProjectionMatrix();
	for (const c of crew) c.syncVisual();
	car.animate(dt, job.me.state === STATE.HELD ? input : {}, look.t.night);
	cops.draw(dt, look.t.night);
	job.draw(dt);
	guide.draw(dt);
	effects.update(dt);
	const outside = crew.filter((c) => c.isOut).map((c) => {
		const t = c.torsoBody.translation();
		return new THREE.Vector3(t.x, t.y, t.z);
	});
	chase.update(dt, car, outside, job.robbing || job.onFoot, job.robbing ? INTO_STORE : null);
	// Barns squash out of the way like the rest of the town.
	for (const b of town.barns) b.scale.y = THREE.MathUtils.lerp(0.3, 1, THREE.MathUtils.smoothstep(b.position.clone().sub(chase.focus).dot(chase.dir), -10, 6));
	for (const m of town.cover) m.visible = m.boundingSphere.center.distanceTo(chase.focus) < 105 + m.boundingSphere.radius * 0.5;
	shared.uCar.value.copy(car.group.position);
	if (town.stale) { town.stale = false; town.repaint(); }
	folk.update(dt, shared.uTime.value, cars(), chase.focus);
	air.update(chase.focus, renderer.domElement.height, look.t.rain);
	const rush = Math.max(0, (car.horizontalSpeed() - 14) / 9) * (1 - chase.wide);
	look.grade.uniforms.rush.value += (rush - look.grade.uniforms.rush.value) * Math.min(1, dt * 4);
	look.update(chase.focus, chase.dir, dt);
	look.render();
}
animate();

// Handy in the console for tuning, and used by automated checks.
window.game = { car, crew, world, scene, renderer, stepPhysics, draw, frame, input, look, chase, job, cops, restart, town, folk, wreck, effects, gadgets, save };

document.getElementById('loading')?.remove();
