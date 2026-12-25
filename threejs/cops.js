// Police cruisers. They follow the streets toward the getaway car, then ram it once they're close.
import * as THREE from 'three';
import { Car } from './car.js';
import { isRoad, TILE, EDGE } from './map.js';

const DIRECT = 20;       // metres. Closer than this they drive straight at you.
const FRESH = 20;        // seconds they can keep up with you. After that you can shake them.
const COP_TUNE = { engineAccel: 17, maxSpeed: 28.5, steerRate: 2.4, mass: 850 };   // lighter than you, so you can shove them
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
	constructor(scene, world, model, count) {
		this.active = false;
		this.clock = 0;
		// The flashing lights exist from the start, switched off, so the game doesn't stall when cops arrive.
		this.lights = Array.from({ length: count * 2 }, () => { const l = new THREE.PointLight(0xffffff, 0, 14, 1.7); scene.add(l); return l; });
		this.units = Array.from({ length: count }, (_, n) => {
			const car = new Car(scene, world, new THREE.Vector3(20 * n, -40, 0), model.clone(true), { tune: COP_TUNE, police: true });
			car.body.setEnabled(false);
			car.group.visible = false;
			return { car, input: {}, stuck: 0, backing: 0 };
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
		u.car.body.setEnabled(true);
		u.car.body.setLinvel({ x: dx * speed, y: 0, z: dz * speed }, true);
		u.car.group.visible = true;
		u.stuck = u.backing = u.last = 0;
	}

	// Brings the cruisers in on the road behind you, so it starts as a chase.
	arrive(target, facing, cellsAway = 13, speed = 0) {
		this.chaseTime = 0;
		const ways = this._waysIn(target, facing, cellsAway);
		this.units.forEach((u, n) => this._send(u, n, ways, speed));
		this.active = true;
	}

	leave() {
		this.active = false;
		for (const u of this.units) {
			u.car.place(0, 0, 0, -40);
			u.car.body.setEnabled(false);
			u.car.group.visible = false;
		}
	}

	nearest(pos) {
		if (!this.active) return Infinity;
		return Math.min(...this.units.map((u) => Math.hypot(u.car.group.position.x - pos.x, u.car.group.position.z - pos.z)));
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
			const p = u.car.group.position, away = Math.hypot(tp.x - p.x, tp.z - p.z);
			u.car.tune.maxSpeed = fresh ? (away > 25 ? 38 : 32.5) : 27;
			if (fresh && away > 75 && target.horizontalSpeed() > 12) {
				// Left behind early on: another cruiser joins from a street behind you.
				this._send(u, n, this._waysIn(tp, target.forward(), 8), 24);
				return;
			}
			u.car.tune.engineAccel = fresh && away > 25 ? 26 : COP_TUNE.engineAccel;
			// One cruiser goes for the car, the next cuts in ahead of it.
			let aim = new THREE.Vector3(tp.x + tv.x * 0.35 * n, 0, tp.z + tv.z * 0.35 * n);
			if (away > DIRECT) aim = this._alongRoad(p) ?? aim;
			const fwd = u.car.forward();
			const to = aim.sub(p).setY(0).normalize();
			const cross = fwd.z * to.x - fwd.x * to.z, dot = fwd.dot(to);
			const inp = u.input;
			// Slow down in time for the next corner.
			const corner = away > DIRECT ? Math.sqrt(12 * 12 + 2 * 20 * Math.max(0, this.toCorner - 5)) : Infinity;
			const sharp = (dot < 0.75 && u.car.forwardSpeed > 13) || u.car.forwardSpeed > corner;

			// Wedged against something: back off for a moment.
			const wants = away > (target.horizontalSpeed() < 4 ? 7.6 : 5);   // give a stopped car a little room
			u.stuck = wants && Math.abs(u.car.forwardSpeed) < 1.5 && u.backing <= 0 ? u.stuck + dt : 0;
			if (u.stuck > 0.9) { u.backing = 0.9; u.stuck = 0; }
			// After a ram they bounce back, which is your chance to pull away.
			const v = u.car.forwardSpeed;
			if (away < 5.5 && u.last - v > 1.5 && u.backing <= 0) u.backing = 1.5;
			u.last = v;
			u.backing -= dt;
			if (u.backing > 0) Object.assign(inp, { up: false, down: true, left: cross < 0, right: cross >= 0, handbrake: false });
			else Object.assign(inp, {
				up: !sharp && (wants || target.horizontalSpeed() > 4), down: sharp || (!wants && target.horizontalSpeed() < 2 && u.car.forwardSpeed > 2),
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
		if (!this.active) { for (const l of this.lights) l.intensity = 0; return; }
		this.units.forEach((u, n) => {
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
