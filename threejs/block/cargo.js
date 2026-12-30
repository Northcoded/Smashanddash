// The big prizes: an ATM on a rope, a stack of crates, a crystal swan and a vault door. haul.js says what they do to the driving;
// this draws them, ties them to the car, and breaks them. Everything's in world space so the replays can record it.
import * as THREE from 'three';
import { RAPIER } from '../physics.js';
import { GROUP, interactionGroups } from '../groups.js';
import { batch } from './store.js';
import { emit, point } from './events.js';
import { HAULS, Stack, Prize, rope } from './haul.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = () => Math.random() - .5;
const shadow = (g) => { g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g; };
function sign(text, w, h, back, front, font = '900 88px Arial') {
	const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); g.fillStyle = front; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font; g.fillText(text, 256, c.height / 2 + 4, 480);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .75, roughness: .5 }));
}
function atmModel() {
	const g = new THREE.Group(), b = batch(g), steel = 0x8d979e, dark = 0x1a2024, blue = 0x1d5fae;
	b.box(0, -.12, 0, .86, 1.36, .74, steel); b.box(0, .68, .02, .94, .34, .82, blue); b.box(0, -.84, 0, .94, .1, .82, dark);
	b.box(0, .02, .38, .7, .06, .16, dark); b.box(-.16, -.09, .39, .3, .03, .12, 0xd9dcd6); b.box(.24, .22, .375, .12, .05, .03, 0x35dc8b); b.box(0, -.36, .378, .52, .05, .03, dark);
	for (let i = 0; i < 9; i++) b.box(-.26 + i % 3 * .1, -.065, .36 + Math.floor(i / 3) * .035, .07, .02, .026, 0x2b3238);
	b.box(.2, -.62, .376, .2, .28, .02, 0x767f86); b.finish();
	const screen = sign('INSERT CARD', .44, .3, '#0b3b2c', '#7dffb0', '700 64px monospace'), head = sign('CASH 24 HR', .86, .28, '#1d5fae', '#fff4c8'); screen.position.set(-.14, .3, .376); head.position.set(0, .68, .432); g.add(screen, head);
	const tail = head.clone(); tail.rotation.y = Math.PI; tail.position.z = -.392; g.add(tail); return shadow(g);
}
function crateModel(k) {
	const g = new THREE.Group(), b = batch(g), wood = [0xb98549, 0xa87540, 0xc4925a][k % 3];
	b.box(0, -.18, 0, 1.12, .04, .78, wood); for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) { b.box(0, -.08 + i * .15, s * .39, 1.12, .11, .035, wood); b.box(s * .55, -.08 + i * .15, 0, .035, .11, .78, wood); } for (const x of [-.52, .52]) b.box(x, 0, s * .37, .06, .36, .06, 0x7d5730); }
	const glass = [0x3f7a3a, 0x8c5a1e, 0x4d1420]; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = -.42 + i * .21, z = -.24 + j * .24, c = glass[(i + j + k) % 3]; b.box(x, -.02, z, .13, .28, .13, c); b.box(x, .16, z, .05, .1, .05, c); b.box(x, .22, z, .06, .03, .06, 0xe9c25a); }
	const m = b.finish(); m.roughness = .42; return shadow(g);
}
function swanModel() {
	const g = new THREE.Group(), ice = new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, roughness: .04, metalness: 0, ior: 1.9, clearcoat: 1, clearcoatRoughness: .03, transparent: true, opacity: .78, envMapIntensity: 2.6, emissive: 0x4fb4e8, emissiveIntensity: .32, flatShading: true });
	const mesh = (geo, parent = g) => { const m = new THREE.Mesh(geo, ice); m.castShadow = true; m.renderOrder = 3; parent.add(m); return m; };
	const body = mesh(new THREE.IcosahedronGeometry(.52, 2).scale(.72, .56, 1.15)); body.position.y = .32;
	const tail = mesh(new THREE.ConeGeometry(.2, .55, 6)); tail.position.set(0, .5, .62); tail.rotation.x = .95;
	const curve = new THREE.CatmullRomCurve3([V(0, .4, -.42), V(0, .78, -.72), V(0, 1.16, -.62), V(0, 1.42, -.44), V(0, 1.5, -.62), V(0, 1.4, -.8)]), neck = new THREE.Group(); g.add(neck); mesh(new THREE.TubeGeometry(curve, 18, .085, 7), neck); const head = mesh(new THREE.IcosahedronGeometry(.13, 1).scale(.85, .85, 1.3), neck); head.position.set(0, 1.42, -.78); const beak = mesh(new THREE.ConeGeometry(.055, .24, 5), neck); beak.position.set(0, 1.38, -.98); beak.rotation.x = -Math.PI / 2 - .2; beak.material = new THREE.MeshStandardMaterial({ color: 0xffa62e, roughness: .25 });
	const wings = [-1, 1].map((s) => { const w = new THREE.Group(); g.add(w); for (let i = 0; i < 4; i++) { const f = mesh(new THREE.ConeGeometry(.13, .95 - i * .1, 5).scale(.45, 1, 1), w); f.position.set(s * (.4 + i * .06), .72 + i * .1, .05 + i * .17); f.rotation.set(.75 + i * .1, 0, -s * .38); } return w; });
	const base = new THREE.Mesh(new THREE.CylinderGeometry(.5, .56, .1, 24), new THREE.MeshStandardMaterial({ color: 0x26140d, roughness: .3 })); base.position.y = .0; base.castShadow = true; g.add(base);
	return { g, parts: [wings[0], wings[1], neck, tail] };
}
function vaultModel() {
	const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0xaeb4b8, roughness: .28, metalness: .9, envMapIntensity: 1.5 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a4147, roughness: .45, metalness: .8 }), gold = new THREE.MeshStandardMaterial({ color: 0xe0ae45, roughness: .25, metalness: .9 });
	const disc = (r, h, m, y, n = 40) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n), m); q.position.y = y; g.add(q); return q; }; disc(1.12, .2, steel, 0); disc(.98, .1, dark, .13); disc(.8, .07, steel, .19); disc(.22, .14, gold, .26, 20);
	for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, p = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .1, 10), gold); p.position.set(Math.cos(a) * 1.0, .14, Math.sin(a) * 1.0); g.add(p); }
	const ring = new THREE.Mesh(new THREE.TorusGeometry(.44, .04, 10, 30), gold); ring.rotation.x = Math.PI / 2; ring.position.y = .33; g.add(ring); for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.86, .05, .05), gold); s.rotation.y = i / 5 * Math.PI; s.position.y = .33; g.add(s); }
	return shadow(g);
}

export function makeCargo({ scene, world, car, effects, chaos, loose, floor, say, blood }) {
	const put = (g) => { scene.add(g); g.visible = false; return g; }, atm = put(atmModel()), crates = [0, 1, 2, 3, 4].map((k) => put(crateModel(k))), swan = swanModel(), vault = put(vaultModel()); put(swan.g);
	const cord = new THREE.InstancedMesh(new THREE.CylinderGeometry(.035, .035, 1, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9b27c, roughness: .9 }), 14); cord.count = 0; cord.frustumCulled = false; cord.castShadow = true; scene.add(cord);
	const solid = interactionGroups(GROUP.CAR, GROUP.WORLD | GROUP.CAR | GROUP.DEBRIS), body = (shape, mass) => { const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, -30, 0).setLinearDamping(.25).setAngularDamping(1.4).setCcdEnabled(true)), c = world.createCollider(shape.setMass(mass).setFriction(.45).setRestitution(.18).setCollisionGroups(solid), b); b.setEnabled(false); return { body: b, collider: c }; };
	const box = body(RAPIER.ColliderDesc.cuboid(.45, .86, .4), 650), wheel = body(RAPIER.ColliderDesc.cylinder(.13, 1.12), 700); wheel.collider.setFriction(.9);
	// Enough like a car for the shops to break against it
	box.group = { position: V() }; wheel.group = { position: V() };
	const tmp = new THREE.Object3D(), at = V(), to = V(), q = new THREE.Quaternion(), hook = V(), normal = car.tune.mass;
	const S = { site: null, haul: null, prize: null, state: 'none', who: null, stack: null, length: 6, through: 0, was: V(), rest: 0, thump: 0, rolling: 0, drop: 0, shown: null };

	function clear() {
		Object.assign(S, { site: null, haul: null, prize: null, state: 'none', who: null, stack: null, through: 0, rolling: 0, shown: null }); car.load = null; car.tug = 0; car.towing = false; weigh(1); cord.count = 0;
		for (const g of [atm, swan.g, vault, ...crates]) g.visible = false; for (const p of swan.parts) p.visible = true; for (const o of [box, wheel]) { o.body.setEnabled(false); o.body.setTranslation({ x: 0, y: -30, z: 0 }, false); o.collider.setCollisionGroups(solid); o.body.setGravityScale(1, false); }
	}
	function weigh(k) { if (car.tune.mass === normal * k) return; car.tune.mass = normal * k; car.collider.setMass(normal * k); car.body.recomputeMassPropertiesFromColliders(); }
	// Stood in the shop, waiting to be stolen
	function show(site, item) {
		if (S.state !== 'none' || S.shown === site) return; clear(); S.shown = site; S.site = site; S.haul = HAULS[site.id]; if (!S.haul) return; const y = floor(item.x, item.z) + .05, face = site.dx !== undefined ? Math.atan2(-site.dx, -site.dz) : Math.PI / 2;
		if (S.haul.kind === 'atm') { atm.position.set(item.x, y + .9, item.z); atm.rotation.set(0, face, 0); atm.visible = true; } else if (S.haul.kind === 'crates') crates.forEach((c, i) => { c.position.set(item.x, y + .2 + i * .39, item.z); c.rotation.set(0, face + (i % 2 ? .08 : -.05), 0); c.visible = true; }); else if (S.haul.kind === 'swan') { swan.g.position.set(item.x, y + .06, item.z); swan.g.rotation.set(0, face, 0); swan.g.visible = true; } else { vault.position.set(item.x, y + 1.14, item.z); vault.rotation.set(Math.PI / 2, 0, -face, 'YXZ'); vault.visible = true; }
	}
	// Somebody's got it. The ATM's tied to the car from here on; everything else has to be carried out. True if there's nothing to carry
	function take(p, site, value) {
		if (!S.haul) return false; S.prize = new Prize(S.haul.kind, value);
		if (S.haul.kind !== 'atm') { S.state = 'carried'; S.who = p; return false; }
		S.state = 'aboard'; car.group.localToWorld(hook.set(0, .2, 2.5)); S.length = Math.max(4.6, hook.distanceTo(atm.position) + .5); box.body.setTranslation(atm.position, true); box.body.setRotation(atm.quaternion, true); box.body.setLinvel({ x: 0, y: 0, z: 0 }, true); box.body.setAngvel({ x: 0, y: 0, z: 0 }, true); box.body.setEnabled(true); car.load = S.haul.load; car.towing = true; S.was.set(0, 0, 0); say(S.haul.aboard); emit('cargo.loaded', { kind: 'atm', position: point(atm.position) }); return true;
	}
	function aboard() {
		if (S.state !== 'carried') return; S.state = 'aboard'; S.who = null; car.load = S.haul.load; weigh(S.haul.mass ?? 1); if (S.haul.kind === 'crates') S.stack = new Stack(crates.length); S.drop = .3;
		car.springs?.kick(S.haul.kind === 'vault' ? 0 : -1, rnd(), S.haul.kind === 'vault' ? 1.8 : .4); if (S.haul.kind === 'vault') car.springs.heaveV -= 1.5; say(S.haul.aboard); emit('cargo.loaded', { kind: S.haul.kind, position: point(car.group.position) });
	}
	const lost = (what) => { S.state = 'gone'; car.load = null; weigh(1); say(what, true); emit('cargo.lost', { kind: S.haul.kind, position: point(car.group.position) }); };
	function shards(p, n, color) { effects.bits(p, V(rnd() * 4, 4, rnd() * 4), n, color); }
	// The car hit something, or came down hard. force: 0 to 1
	function hit(force, v = { x: 0, z: 0 }) {
		if (S.state !== 'aboard' || S.haul.kind === 'atm') return; const kind = S.haul.kind;
		if (kind === 'crates') { for (let n = Math.floor(force * 3.4); n > 0 && S.stack.count; n--) { S.stack.count--; tumble(v); } settle(); return; }
		const gone = S.prize.hit(force); if (!gone) return; swan.g.getWorldPosition(at);
		if (kind === 'swan') { shards(at.clone().setY(at.y + .7), 8 + Math.round(gone * 40), 0xc9f1ff); swan.parts.forEach((p, i) => { p.visible = S.prize.worth > [.82, .62, .42, .24][i]; }); emit('cargo.hit', { kind, position: point(at), lost: gone }); if (!S.prize.worth) { swan.g.visible = false; shards(at, 40, 0xdff8ff); lost('THE SWAN IS IN BITS'); } else say(`SWAN CHIPPED  •  NOW $${S.prize.cash}`); }
		else { car.group.localToWorld(at.set(0, 1.2, 2.2)); const f = car.forward(), r = 1.3 + rnd(); wheel.body.setTranslation(at, true); wheel.body.setRotation(q.setFromEuler(new THREE.Euler(0, Math.atan2(f.x, f.z), Math.PI / 2, 'YXZ')), true); wheel.body.setLinvel({ x: v.x * r, y: 3.5, z: v.z * r }, true); wheel.body.setAngvel({ x: 0, y: rnd() * 2, z: 0 }, true); wheel.body.setEnabled(true); S.rolling = 12; lost("THERE GOES THE VAULT DOOR"); }
	}
	function tumble(v) {
		const i = S.stack.count, c = crates[i]; c.getWorldPosition(at); c.visible = false; chaos.scatter(at.clone(), { x: v.x * .7 + rnd() * 3, z: v.z * .7 + rnd() * 3 }, 'crate', 0xb77c45); for (const color of [0x3f7a3a, 0xc98a2e, 0x6d1f2b]) shards(at, 7, color);
		S.prize.crates(S.stack.count, crates.length); emit('cargo.hit', { kind: 'crates', position: point(at), lost: 1 / crates.length });
	}
	function settle() { if (!S.stack.count) lost('ALL THE BOOZE IS ON THE ROAD'); else say(`${S.stack.count} CRATE${S.stack.count > 1 ? 'S' : ''} LEFT`); }

	// Before the physics step: the rope pulls, and the vault door has its own ideas
	function step(dt) {
		car.tug = (car.tug ?? 0) * Math.exp(-dt * 9);
		if (S.state !== 'aboard') return; const cv = car.body.linvel(), fast = Math.hypot(cv.x, cv.z);
		if (S.haul.kind === 'crates') { if (S.stack.step(dt, car.springs?.push ?? 0)) { tumble(cv); settle(); } return; }
		if (S.haul.kind !== 'atm') return;
		// Winds itself in as you pull away
		if (fast > 3) S.length = Math.max(4.6, S.length - dt * 7); car.group.localToWorld(hook.set(0, .2, 2.5)); const p = box.body.translation(), v = box.body.linvel(), spin = car.body.angvel().y, rx = hook.x - car.group.position.x, rz = hook.z - car.group.position.z;
		const pull = rope({ x: hook.x, z: hook.z, vx: cv.x + spin * rz, vz: cv.z - spin * rx }, { x: p.x, z: p.z, vx: v.x, vz: v.z }, S.length);
		if (pull) {
			box.body.setLinvel({ x: v.x + pull.b.x, y: v.y + Math.min(1.1, pull.tight * .1), z: v.z + pull.b.z }, true); car.body.setLinvel({ x: cv.x + pull.a.x, y: cv.y, z: cv.z + pull.a.z }, true); const f = car.forward(); car.tug += (-pull.a.x * f.z + pull.a.z * f.x) * .55;
			// It never gets stuck behind anything. It comes through
			S.rest = pull.over > 2.2 ? S.rest + dt : 0; if (S.rest > .12 && !S.through) { S.through = 1; box.collider.setCollisionGroups(0); box.body.setGravityScale(0, true); at.copy(p); chaos.scatter(at.clone().setY(1.4), { x: (hook.x - p.x), z: (hook.z - p.z) }, 'brick', 0xb15033); emit('building.breached', { kind: 'brick', material: 'crash', building: 'ATM', position: point(at) }); knock(.5); }
		}
		if (S.through) { const d = Math.hypot(hook.x - p.x, hook.z - p.z), k = Math.max(17, fast * 1.35) / d; box.body.setLinvel({ x: (hook.x - p.x) * k, y: (1.5 - p.y) * 6, z: (hook.z - p.z) * k }, true); if (d < S.length - .4) { S.through = 0; S.rest = 0; box.collider.setCollisionGroups(solid); box.body.setGravityScale(1, true); } }
		S.was.set(box.body.linvel().x, 0, box.body.linvel().z);
	}
	function knock(force) { S.prize.hit(force); S.thump = .22; box.group.position.copy(box.body.translation()); at.copy(box.body.translation()); const v = box.body.linvel(); loose.flutter(at.clone(), V(v.x * .5, 4, v.z * .5), 3 + Math.round(force * 9), [0x8fbf7f, 0xa8d08f, 0x79a968]); effects.crashSparks(at.clone()); emit('cargo.hit', { kind: 'atm', force, position: point(at) }); }
	// After it. strike: breaks whatever part of a shop this has run into
	function after(dt, strike) {
		S.thump -= dt;
		if (S.state === 'aboard' && S.haul.kind === 'atm') {
			box.group.position.copy(box.body.translation()); const v = box.body.linvel(), loss = Math.hypot(S.was.x - v.x, S.was.z - v.z); if (!S.through) { if (Math.hypot(S.was.x, S.was.z) > 3) strike(box, S.was); if (loss > 4 && S.thump <= 0) knock(Math.min(1, loss / 16)); }
			// Sparks off the road
			S.spark = (S.spark ?? 0) - dt; if (S.spark <= 0 && box.group.position.y < 1.05 && Math.hypot(v.x, v.z) > 9) { S.spark = .16; effects.bits(at.copy(box.group.position).setY(.12), V(-v.x * .18, 1.6, -v.z * .18), 1, 0xffc46a); }
		}
		if (S.state === 'aboard' && S.haul.kind === 'atm' && box.group.position.y < 1.2) blood?.roll(box, box.group.position.x, box.group.position.z, .42, 14);
		if (S.rolling > 0) { S.rolling -= dt; blood?.roll(wheel, wheel.group.position.x, wheel.group.position.z, .13, 14); wheel.group.position.copy(wheel.body.translation()); const v = wheel.body.linvel(); if (Math.hypot(v.x, v.z) > 3) strike(wheel, v); if (S.rolling <= 0) wheel.body.setEnabled(false); }
	}
	// Puts the pictures where the things are. Call once the car's body has been posed
	const local = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { car.lean.updateWorldMatrix(true, false); g.position.set(x, y, z).applyMatrix4(car.lean.matrixWorld); g.quaternion.setFromRotationMatrix(car.lean.matrixWorld).multiply(q.setFromEuler(new THREE.Euler(rx, ry, rz))); };
	function draw(dt) {
		cord.count = 0; if (!S.haul) return; const kind = S.haul.kind; S.drop = Math.max(0, S.drop - dt); const fall = (S.drop / .3) ** 2 * 1.2;
		if (kind === 'vault' && S.rolling > 0) { vault.position.copy(wheel.body.translation()); vault.quaternion.copy(wheel.body.rotation()); }
		if (S.state === 'carried' && S.who) {
			const p = S.who, h = p.f.p, x = h[24] ?? p.pos.x, y = (h[25] ?? 1) + 1.05, z = h[26] ?? p.pos.z, bob = Math.sin(p.phase ?? 0) * .05;
			if (kind === 'crates') crates.forEach((c, i) => { c.position.set(x + Math.sin(p.phase ?? 0) * .03 * i, y + .12 + bob + i * .39, z); c.rotation.set(0, p.yaw + Math.PI / 2, Math.sin(p.phase ?? 0) * .02 * i); }); else if (kind === 'swan') { swan.g.position.set(x, y + bob, z); swan.g.rotation.set(0, p.yaw + Math.PI, 0); } else { vault.position.set(x, y + .16 + bob, z); vault.rotation.set(.06, p.yaw, bob); }
		}
		if (S.state !== 'aboard') return;
		if (kind === 'crates') for (let i = 0; i < crates.length; i++) { const { across, twist } = S.stack.at(i); crates[i].visible = i < S.stack.count; if (crates[i].visible) local(crates[i], -across, 1.24 + i * .385 - Math.abs(across) * .12 + fall * (1 + i * .3), .56, 0, twist * .2 + (i % 2 ? .07 : -.05), S.stack.lean * .32); }
		else if (kind === 'swan') local(swan.g, 0, 1.1 + fall, .6, 0, 0, 0);
		else if (kind === 'vault') local(vault, 0, 1.32 + fall, 2.02, Math.PI / 2 - .32, 0, 0);
		else if (kind === 'atm') {
			atm.position.copy(box.body.translation()); atm.quaternion.copy(box.body.rotation()); car.group.localToWorld(hook.set(0, .28, 2.5)); atm.localToWorld(to.set(0, .5, 0)); const d = hook.distanceTo(to), slack = Math.max(0, S.length - d) * .22, n = 13; const p = (k, out) => out.lerpVectors(hook, to, k).setY(Math.max(.06, hook.y + (to.y - hook.y) * k - Math.sin(k * Math.PI) * Math.min(1.4, slack)));
			for (let i = 0; i < n; i++) { const a = p(i / n, at), b = p((i + 1) / n, V()); tmp.position.copy(a).lerp(b, .5); tmp.lookAt(b); tmp.scale.set(1, 1, a.distanceTo(b) * 1.04); tmp.updateMatrix(); cord.setMatrixAt(i, tmp.matrix); } cord.count = n; cord.instanceMatrix.needsUpdate = true;
		}
	}
	clear();
	return { S, show, take, aboard, hit, step, after, draw, clear, cord, box, nodes: [atm, swan.g, ...swan.parts, vault, ...crates],
		get value() { return S.state === 'aboard' ? S.prize.cash : 0; }, get label() { return S.state === 'aboard' && S.prize.cash ? `${S.haul.name} $${S.prize.cash.toLocaleString()}` : ''; },
		// For anyone on foot who's in its way
		contact(y) { if (S.state !== 'aboard' || S.haul.kind !== 'atm' || S.through) return null; const p = box.body.translation(), v = box.body.linvel(), s = Math.hypot(v.x, v.z); if (s < 2) return null; return { id: box.body, x: p.x, z: p.z, fx: v.x / s, fz: v.z / s, half: .55, vx: v.x, vz: v.z, spin: 0, y, tow: true }; } };
}
