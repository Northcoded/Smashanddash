// Police cruisers. They follow the streets toward the getaway car, then ram it once they're close.
import * as THREE from 'three';
import { Car } from './car.js';
import { Crew, STATE } from './crew.js';
import { isRoad, TILE, EDGE } from './map.js';

const DIRECT = 20;       // metres. Closer than this they drive straight at you.
const FRESH = 13;        // seconds they can keep up with you. After that you can shake them.
const COP_TUNE = { engineAccel: 13, maxSpeed: 20, steerRate: 2.4, mass: 850 };   // lighter than you, so you can shove them
const RESERVE = 2;       // extra cruisers that join as others are wrecked
const HEALTH = 2;
const OFFICER = { run: 4.9, drag: 1.7, cuff: 0.9, spot: 32 };
const SIZE = EDGE * 2 + 1;
const cellOf = (v) => Math.round(v / TILE);
const index = (i, j) => (i + EDGE) * SIZE + (j + EDGE);
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// How many road cells each piece of road is from a point.
export function roadDistances(x, z) {
	const dist = new Int16Array(SIZE * SIZE).fill(-1);
	let ci = cellOf(x), cj = cellOf(z), best = Infinity, start = null;
	for (let r = 0; r <= 14 && !start; r++) {
		for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
			if (Math.abs(i) > EDGE || Math.abs(j) > EDGE || !isRoad(i, j)) continue;
			const d = Math.hypot(i * TILE - x, j * TILE - z);
			if (d < best) { best = d; start = [i, j]; }
		}
	}
	if (!start) return dist;
	const queue = [start];
	dist[index(...start)] = 0;
	for (let q = 0; q < queue.length; q++) {
		const [i, j] = queue[q];
		for (const [a, b] of STEPS) {
			if (Math.abs(i + a) > EDGE || Math.abs(j + b) > EDGE || !isRoad(i + a, j + b) || dist[index(i + a, j + b)] >= 0) continue;
			dist[index(i + a, j + b)] = dist[index(i, j)] + 1;
			queue.push([i + a, j + b]);
		}
	}
	return dist;
}

export class Cops {
	constructor(scene, world, model, count, { wreck, effects }) {
		Object.assign(this, { model, wreck, effects });
		this.people = [];     // everyone they can arrest, from job.js
		this.reserve = 0;
		this.active = false;
		this.clock = 0;
		// The flashing lights exist from the start, switched off, so the game doesn't stall when cops arrive.
		this.lights = Array.from({ length: count * 2 }, () => { const l = new THREE.PointLight(0xffffff, 0, 14, 1.7); scene.add(l); return l; });
		this.units = Array.from({ length: count }, (_, n) => {
			const car = new Car(scene, world, new THREE.Vector3(20 * n, -40, 0), model.clone(true), { tune: COP_TUNE, police: true });
			car.stash();
			car.group.visible = false;
			const officer = new Crew(scene, world, new THREE.Vector3(-0.5, -0.25, -0.3), 0x3f63b8, true);
			officer._pose(car, true);
			return { car, officer, at: { pos: new THREE.Vector3(), yaw: 0 }, input: {}, stuck: 0, backing: 0, alive: false, prisoners: [], recent: [] };
		});
	}

	// Road cells a set distance from the target, furthest behind it first, spread out from each other.
	_waysIn(target, facing, cellsAway) {
		const dist = roadDistances(target.x, target.z), spots = [];
		for (let i = -EDGE; i <= EDGE; i++) for (let j = -EDGE; j <= EDGE; j++) if (dist[index(i, j)] === cellsAway) spots.push([i, j]);
		const ahead = ([i, j]) => (i * TILE - target.x) * facing.x + (j * TILE - target.z) * facing.z;
		spots.sort((a, b) => ahead(a) - ahead(b));
		const from = [];
		for (const s of spots) if (from.every((f) => Math.hypot(f[0] - s[0], f[1] - s[1]) > 3) && (!from.length || ahead(s) < 15)) from.push(s);
		return { dist, from: from.length ? from : [[0, 0]], cellsAway };
	}

	_send(u, n, { dist, from, cellsAway }, speed) {
		const [i, j] = from[n % from.length];
		const shift = Math.floor(n / from.length);   // queue up if there aren't enough ways in
		const next = STEPS.map(([a, b]) => [i + a, j + b]).find(([a, b]) => Math.abs(a) <= EDGE && Math.abs(b) <= EDGE && dist[index(a, b)] === cellsAway - 1) ?? [i, j + 1];
		const dx = next[0] - i, dz = next[1] - j;
		u.car.place(i * TILE - dx * shift * 9, j * TILE - dz * shift * 9, Math.atan2(-dx, -dz));
		u.car.unstash();
		u.car.body.setLinvel({ x: dx * speed, y: 0, z: dz * speed }, true);
		u.car.group.visible = true;
		u.stuck = u.backing = u.last = u.air = u.sore = 0;
		u.alive = true;
		u.hp = HEALTH;
		u.flat = false;
		u.act = null;
		u.prey = null;
		u.treat = null;
		u.recent = [];
		u.car.slip = 0;
		u.officer.putBack(u.car);
	}

	// Brings the cruisers in on the road behind you, so it starts as a chase.
	arrive(target, facing, cellsAway = 13, speed = 0) {
		this.chaseTime = 0;
		this.reserve = RESERVE;
		this.wrecked = 0;
		const ways = this._waysIn(target, facing, cellsAway);
		this.units.forEach((u, n) => this._send(u, n, ways, speed));
		this.active = true;
	}

	leave() {
		this.active = false;
		this.reserve = 0;
		for (const u of this.units) this._park(u);
	}

	_park(u) {
		u.alive = false;
		u.act = u.prey = null;
		for (const p of u.prisoners) { p.jailed = false; }
		u.prisoners = [];
		u.car.stash();
		u.car.group.visible = false;
		u.officer.putBack(u.car);
	}

	// How many cruisers are still to deal with.
	get remaining() { return this.active ? this.units.filter((u) => u.alive).length + this.reserve : 0; }

	// Nearest cruiser. chasing: only count ones that are after the car.
	nearest(pos, chasing = false) {
		if (!this.active) return Infinity;
		let best = Infinity;
		for (const u of this.units) if (u.alive && !(chasing && (u.act || u.prey || u.treat || u.air))) best = Math.min(best, Math.hypot(u.car.group.position.x - pos.x, u.car.group.position.z - pos.z));
		// More on the way: not safe yet.
		return best === Infinity && this.reserve > 0 && !chasing ? 50 : best;
	}

	// Donuts nearby: any cop close enough forgets about you.
	tempt(pos, left) {
		for (const u of this.units) if (u.alive && !u.act && u.car.group.position.distanceTo(pos) < 30) u.treat = { pos, left: Math.min(left, 0.3) };
	}

	hurt(u, n) {
		if (!u.alive || u.sore > 0) return;
		u.sore = 0.6;
		u.hp -= n;
		this.effects.crashSparks(u.car.group.position);
		if (u.hp <= 0) this._wreck(u);
	}

	// Everyone in the back goes flying out.
	_spill(u) {
		if (!u.prisoners.length) return;
		const v = u.car.body.linvel();
		for (const p of u.prisoners) { p.jailed = false; p.safe = 4; p.c.launch(u.car, { x: v.x * 0.5, y: 0, z: v.z * 0.5 }); }
		u.prisoners = [];
		this.onSpill?.();
	}

	_wreck(u) {
		const pos = u.car.group.position.clone(), v = u.car.body.linvel(), vel = new THREE.Vector3(v.x * 0.7, 6, v.z * 0.7);
		this._spill(u);
		if (u.act) this._letGo(u); else { u.officer.launch(u.car, { x: v.x * 0.4, y: 0, z: v.z * 0.4 }); }
		// The real car is swapped for a tumbling wreck that stays in the road.
		const g = new THREE.Group(), m = this.model.clone(true);
		m.scale.setScalar(1.5);
		m.rotation.y = Math.PI;
		m.position.y = -0.7;
		m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = new THREE.MeshStandardMaterial({ map: o.material.map ?? null, color: 0x8d8791, roughness: 0.8 }); } });
		g.add(m);
		this.wreck.addLoose(g, new THREE.Box3(new THREE.Vector3(-1.1, -0.65, -2.1), new THREE.Vector3(1.1, 0.8, 2.1)), pos.clone().setY(Math.max(0.9, pos.y + 0.6)), u.car.group.quaternion.clone(), vel, 9, { mass: 420 });
		this.effects.explosion(pos.clone().setY(0.8), 3.6);
		this.wreck.shake(0.8, pos);
		u.alive = false;
		u.act = u.prey = null;
		u.car.stash();
		u.car.group.visible = false;
		u.back = 7;
		this.wrecked++;
		this.onWreck?.(pos);
	}

	// Breaks someone's cuffs. The officer goes down in a heap.
	free(p) {
		const u = p.cuffed;
		if (!u) return;
		const d = u.at.pos.clone().sub(p.pos).setY(0).normalize();
		u.officer.fling(new THREE.Vector3(d.x * 5, 5, d.z * 5));
		this._letGo(u);
	}

	_letGo(u) {
		if (u.prey?.cuffed === u) { u.prey.cuffed = null; u.prey.safe = 2.5; u.prey.free = 0; }
		u.prey = null;
		u.act &&= 'back';
	}

	_wanted(p) {
		return !p.cuffed && !p.jailed && !(p.safe > 0) && [STATE.DAZED, STATE.STANDING, STATE.WALKING].includes(p.c.state);
	}

	_spot(u, from, range) {
		return this.people.filter((p) => this._wanted(p) && p.pos.distanceTo(from) < range && !this.units.some((o) => o !== u && o.prey === p))
			.sort((a, b) => a.pos.distanceTo(from) - b.pos.distanceTo(from))[0] ?? null;
	}

	// The officer on foot: run over, cuff them, drag them back, drive on.
	_officer(u, dt, target) {
		const o = u.officer, at = u.at, door = u.car.group.localToWorld(new THREE.Vector3(-1.9, 0, 0)).setY(0);
		if (o.state === STATE.STANDING) {
			const t = o.torsoBody.translation();
			at.pos.set(t.x, 0, t.z);
			o.stepOut();
		}
		if (o.state !== STATE.WALKING) return;

		// Run over by the getaway car
		const v = target.body.linvel(), speed = Math.hypot(v.x, v.z), l = target.group.worldToLocal(at.pos.clone());
		if (speed > 5 && Math.abs(l.x) < 1.6 && Math.abs(l.z) < 2.7) {
			o.fling(new THREE.Vector3(v.x * 0.8, 6, v.z * 0.8));
			this._letGo(u);
			return;
		}

		let moving = false;
		const go = (to, pace, stop) => {
			const d = to.clone().sub(at.pos).setY(0), len = d.length();
			if (len <= stop) return true;
			d.normalize();
			at.pos.addScaledVector(d, Math.min(len, pace * dt));
			at.yaw = Math.atan2(d.x, d.z);
			moving = true;
			return false;
		};
		if (u.act === 'run') {
			if (!u.prey || !this._wanted(u.prey)) u.prey = this._spot(u, at.pos, 14);
			if (!u.prey) u.act = 'back';
			else if (go(u.prey.pos, OFFICER.run, 1)) { u.act = 'cuff'; u.wait = OFFICER.cuff; u.prey.cuffed = u; u.prey.free = 0; this.onCuff?.(u.prey); }
		} else if (u.act === 'cuff') {
			u.wait -= dt;
			// Someone still lying there gets hauled up first.
			if (u.wait <= 0 && u.prey.c.state === STATE.WALKING) u.act = 'drag';
		} else if (u.act === 'drag') {
			const there = go(door, OFFICER.drag, 0.6);
			u.prey.pos.copy(at.pos).add(new THREE.Vector3(-Math.sin(at.yaw), 0, -Math.cos(at.yaw)).multiplyScalar(0.85));
			u.prey.yaw = at.yaw;
			if (there) {
				const p = u.prey;
				p.cuffed = null;
				p.jailed = true;
				p.c.jail(u.car);
				u.prisoners.push(p);
				u.prey = null;
				u.act = 'back';
				this.onJail?.(p);
			}
		} else if (go(door, OFFICER.run, 1)) {
			u.act = null;
			o.putBack(u.car);
			return;
		}
		o.walk(at.pos, at.yaw, moving, u.act === 'cuff' || u.act === 'drag', dt);
	}

	// target: the getaway car. Call before the physics step.
	update(dt, target) {
		if (!this.active) return;
		this.clock -= dt;
		const tp = target.group.position, tv = target.body.linvel();
		if (this.clock <= 0 || !this.dist) {
			this.clock = 0.4;
			this.dist = roadDistances(tp.x, tp.z);
		}
		if (target.horizontalSpeed() > 8) this.chaseTime += dt;
		const fresh = this.chaseTime < FRESH;
		this.units.forEach((u, n) => {
			u.officer.update(dt, u.car);
			if (!u.alive) {
				u.back -= dt;
				if (u.back <= 0 && this.reserve > 0) { this.reserve--; this._send(u, n, this._waysIn(tp, target.forward(), 9), 17); this.onBackup?.(); }
				return;
			}
			u.sore -= dt;
			const p = u.car.group.position, inp = u.input, v = u.car.body.linvel();

			// Bounced into the air: wrecked on landing.
			if (u.air > 0) {
				u.air = Math.max(0.01, u.air - dt);
				u.car.update({}, dt);
				if (u.air <= 0.01 && p.y < 0.6) { u.air = 0; u.sore = 0; this.hurt(u, 9); }
				return;
			}

			// A hard knock hurts the car, and shakes loose anyone in the back.
			u.recent.push({ x: v.x, z: v.z });
			if (u.recent.length > 6) u.recent.shift();
			const was = u.recent[0], jolt = Math.hypot(was.x - v.x, was.z - v.z), away = Math.hypot(tp.x - p.x, tp.z - p.z);
			if (jolt > 9 && u.sore <= 0) {
				u.recent = [];
				this._spill(u);
				const theirRam = away < 6 && Math.hypot(was.x, was.z) > target.horizontalSpeed() + 2;
				if (!theirRam) { this.hurt(u, 1); if (!u.alive) return; }
			}

			if (u.act) {
				Object.assign(inp, { up: false, down: u.car.forwardSpeed > 0.5, left: false, right: false, handbrake: true });
				u.car.update(inp, dt);
				this._officer(u, dt, target);
				return;
			}

			u.car.tune.maxSpeed = u.flat ? 10 : fresh ? (away > 25 ? 27 : 21.5) : 18;
			u.car.tune.engineAccel = fresh && away > 25 && !u.flat ? 19 : COP_TUNE.engineAccel;
			u.prey = this._spot(u, p, OFFICER.spot);
			if (u.treat) { u.treat.left -= dt; if (u.treat.left <= 0) u.treat = null; }
			if (fresh && away > 62 && target.horizontalSpeed() > 12 && !u.prey && !u.treat && !u.prisoners.length) {
				// Left behind early on: another cruiser joins from a street behind you.
				const hp = u.hp, flat = u.flat;
				this._send(u, n, this._waysIn(tp, target.forward(), 7), 18);
				Object.assign(u, { hp, flat });
				return;
			}

			// Donuts first, then anyone lying in the road, then your car.
			const lure = u.treat?.pos ?? u.prey?.pos ?? null, gap = lure ? Math.hypot(lure.x - p.x, lure.z - p.z) : away;
			let aim = lure ? lure.clone() : new THREE.Vector3(tp.x + tv.x * 0.35 * n, 0, tp.z + tv.z * 0.35 * n);
			if (!lure && away > DIRECT) aim = this._alongRoad(p) ?? aim;
			const fwd = u.car.forward(), to = aim.sub(p).setY(0).normalize();
			const cross = fwd.z * to.x - fwd.x * to.z, dot = fwd.dot(to);
			// Slow down in time for the next corner, or for whoever they're stopping for.
			const corner = lure ? Math.sqrt(36 * Math.max(0, gap - 6)) : away > DIRECT ? Math.sqrt(10 * 10 + 2 * 18 * Math.max(0, this.toCorner - 5)) : Infinity;
			const sharp = (dot < 0.75 && u.car.forwardSpeed > 11) || u.car.forwardSpeed > corner;
			// They take turns: whoever is closest goes for you, the other hangs back.
			const mine = !this.units.some((o) => o !== u && o.alive && !o.act && !o.treat && o.backing <= 0 && o.car.group.position.distanceTo(tp) < away);
			const wants = lure ? gap > 6.5 : away > (!mine ? 13 : target.horizontalSpeed() < 4 ? 7.6 : 5);   // give a stopped car a little room

			// Wedged against something: back off for a moment.
			u.stuck = wants && Math.abs(u.car.forwardSpeed) < 1.5 && u.backing <= 0 ? u.stuck + dt : 0;
			if (u.prey && !u.treat && Math.abs(u.car.forwardSpeed) < 3 && (gap < 9 || (u.stuck > 0.5 && gap < 20))) {
				// Close enough: get out and chase them on foot.
				u.act = 'run';
				u.stuck = 0;
				u.at.pos.copy(u.car.group.localToWorld(new THREE.Vector3(-1.9, 0, 0))).setY(0);
				u.officer.stepOut();
				return;
			}
			if (u.stuck > 0.9) { u.backing = 0.9; u.stuck = 0; }
			// After a ram they bounce back, which is your chance to pull away.
			const pace = u.car.forwardSpeed;
			if (away < 5.5 && u.last - pace > 1.5 && u.backing <= 0) u.backing = 2;
			u.last = pace;
			u.backing -= dt;
			if (u.backing > 0) Object.assign(inp, { up: false, down: true, left: cross < 0, right: cross >= 0, handbrake: false });
			else Object.assign(inp, {
				up: !sharp && (wants || (!lure && mine && target.horizontalSpeed() > 4)), down: sharp || (!wants && (lure || !mine || target.horizontalSpeed() < 2) && u.car.forwardSpeed > 1),
				left: cross > 0.07 || (dot < 0 && cross >= 0), right: cross < -0.07 || (dot < 0 && cross < 0), handbrake: false,
			});
			u.car.update(inp, dt);
		});
	}

	// A point two or three cells further along the road toward the target.
	_alongRoad(p) {
		let i = cellOf(p.x), j = cellOf(p.z);
		const at = (a, b) => (Math.abs(a) > EDGE || Math.abs(b) > EDGE ? -1 : this.dist[index(a, b)]);
		if (at(i, j) < 0) {
			// Off the road: head for the closest road cell.
			let best = null;
			for (let r = 1; r < 8 && !best; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (at(i + a, j + b) >= 0) best ??= [i + a, j + b];
			return best && new THREE.Vector3(best[0] * TILE, 0, best[1] * TILE);
		}
		// How far the road runs before it turns.
		this.toCorner = 60;
		for (let k = 0, a = i, b = j, d = null; k < 9; k++) {
			const s = d && at(a + d[0], b + d[1]) === at(a, b) - 1 ? d : STEPS.find(([x, z]) => at(a + x, b + z) === at(a, b) - 1);
			if (!s) break;
			if (d && s !== d) { this.toCorner = Math.max(0, k * TILE - Math.abs((p.x - i * TILE) * d[0] + (p.z - j * TILE) * d[1])); break; }
			d = s; a += s[0]; b += s[1];
		}
		let dir = null;
		for (let k = 0; k < 3; k++) {
			const s = STEPS.find(([a, b]) => at(i + a, j + b) === at(i, j) - 1);
			if (!s) break;
			if (dir && s !== dir) break;   // don't cut the corner
			dir = s;
			i += s[0]; j += s[1];
		}
		return new THREE.Vector3(i * TILE, 0, j * TILE);
	}

	draw(dt, night) {
		if (!this.active) { for (const l of this.lights) l.intensity = 0; for (const u of this.units) u.officer.syncVisual(); return; }
		this.units.forEach((u, n) => {
			u.officer.syncVisual();
			if (!u.alive) { this.lights[n * 2].intensity = this.lights[n * 2 + 1].intensity = 0; return; }
			u.car.animate(dt, u.input, night);
			u.car.siren(dt, night);
			u.car.bar.forEach((b, k) => {
				const l = this.lights[n * 2 + k];
				l.color.copy(b.color);
				l.position.copy(u.car.group.localToWorld(new THREE.Vector3(b.side * 1.3, 2.1, 0)));
				l.intensity = b.on ? 24 + 34 * night : 0;
			});
		});
	}
}
