// A body with nobody in charge of it. The fourteen points fly, fall and drag each other about, kept apart by the
// bones between them, and bounce off the road, walls, lamp posts, awnings and every car on the street.
import { POINTS, REST, HEAD, NECK, SHL, SHR, ELL, ELR, HAL, HAR, HIL, HIR, KNL, KNR, FOL, FOR, pose, torso, frameOf } from './figure.js';

const RADIUS = [.15, .09, .10, .10, .06, .06, .06, .06, .12, .12, .075, .075, .075, .075];
const LIGHT = [.8, .5, .45, .45, 1, 1, 1.2, 1.2, .4, .4, .8, .8, 1, 1];   // how easily each point is pushed about
const BONES = [[SHL, SHR], [HIL, HIR], [SHL, HIL], [SHR, HIR], [SHL, HIR], [SHR, HIL], [NECK, SHL], [NECK, SHR], [NECK, HIL], [NECK, HIR], [HEAD, NECK], [SHL, ELL], [SHR, ELR], [ELL, HAL], [ELR, HAR], [HIL, KNL], [HIR, KNR], [KNL, FOL], [KNR, FOR]].map(([a, b]) => [a, b, Math.hypot(...REST[a].map((v, i) => v - REST[b][i]))]);
// Pairs that can't come closer than this, so nobody folds into a knot
const APART = [[HAL, SHL, .22], [HAR, SHR, .22], [FOL, HIL, .30], [FOR, HIR, .30], [HEAD, HIL, .62], [HEAD, HIR, .62], [HEAD, SHL, .27], [HEAD, SHR, .27], [KNL, KNR, .16], [FOL, FOR, .15], [KNL, SHL, .42], [KNR, SHR, .42], [HAL, HIL, .16], [HAR, HIR, .16], [HEAD, KNL, .35], [HEAD, KNR, .35], [HAL, HAR, .1]];
const GRAVITY = 16.5;

// What they do with their arms and legs on the way
const local = new Float64Array(POINTS * 3);
const STYLES = {
	windmill: (t) => ({ lean: 0, legs: [[.3 + Math.sin(t * 14) * 1.0, .15, 1.0 + Math.cos(t * 14) * .7], [.3 - Math.sin(t * 14) * 1.0, .15, 1.0 - Math.cos(t * 14) * .7]], arms: [[t * 15, .45, .1, 0], [t * 15 + Math.PI, .45, .1, 0]] }),
	starfish: (t) => ({ lean: -.15, legs: [[.1 + Math.sin(t * 19) * .25, .75, .15], [.1 - Math.sin(t * 19) * .25, .75, .15]], arms: [[1.6, 1.25 + Math.sin(t * 21) * .3, .1, 0], [1.6, 1.25 - Math.sin(t * 21) * .3, .1, 0]] }),
	dive: () => ({ lean: -.1, headPitch: -.5, legs: [[-.35, .08, .25], [-.2, .08, .5]], arms: [[3.0, .12, .05, 0], [2.9, .12, .1, 0]] }),
	run: (t) => ({ lean: .1, legs: [[.4 + Math.sin(t * 20) * .9, .05, 1.1 + Math.cos(t * 20) * .9], [.4 - Math.sin(t * 20) * .9, .05, 1.1 - Math.cos(t * 20) * .9]], arms: [[2.7 + Math.sin(t * 23) * .5, .35, .25, 0], [2.7 - Math.sin(t * 23) * .5, .35, .25, 0]] }),
	seat: (t) => ({ lean: .2, legs: [[1.5, .2, 1.3 + Math.sin(t * 9) * .5], [1.5, .2, 1.3 - Math.sin(t * 9) * .5]], arms: [[1.5 + Math.sin(t * 16) * .4, .3, .4, 0], [1.5 - Math.sin(t * 16) * .4, .3, .4, 0]] }),
};
export const STYLE_NAMES = ['windmill', 'starfish', 'run', 'windmill', 'seat'];

export class Doll {
	// p: the fourteen points as they are now. v: which way they're thrown. spin: tumble, radians a second about each axis
	constructor(p, size, v, spin = { x: 0, y: 0, z: 0 }, style = 'windmill') {
		this.p = p; this.size = size; this.style = style; this.t = Math.random() * 6; this.v = new Float64Array(POINTS * 3); this.old = new Float64Array(POINTS * 3);
		const c = torso(p).at; c[1] += .3 * size;
		for (let i = 0; i < POINTS; i++) { const o = i * 3, x = p[o] - c[0], y = p[o + 1] - c[1], z = p[o + 2] - c[2]; this.v[o] = v.x + spin.y * z - spin.z * y; this.v[o + 1] = v.y + spin.z * x - spin.x * z; this.v[o + 2] = v.z + spin.x * y - spin.y * x; }
		this.hit = Array.from({ length: POINTS }, () => null);
		this.fight = 1;      // how hard they're still flailing
		this.still = 0; this.air = 0; this.landed = 0; this.age = 0; this.thud = 0;
	}

	get speed() { const v = this.v; let x = 0, y = 0, z = 0; for (const i of [SHL, SHR, HIL, HIR]) { x += v[i * 3]; y += v[i * 3 + 1]; z += v[i * 3 + 2]; } return Math.hypot(x, y, z) / 4; }

	// world: { floor(x, z), walls: [boxes near here], poles: [{x, z}], cars: [...], awnings: [...], slip }
	update(dt, world) {
		this.age += dt; this.t += dt; this.thud = 0;
		const n = Math.max(1, Math.ceil(dt / .0095));
		for (let i = 0; i < n; i++) this._step(dt / n, world);
		const touching = this.hit.some((h, i) => h && (i < 4 || i === HIL || i === HIR));
		if (touching) { this.landed += dt; this.air = 0; } else this.air += dt;
		this.fight = touching ? Math.max(0, this.fight - dt * 7) : Math.min(this.landed > .4 ? .35 : 1, this.fight + dt * 2);
		this.still = this.speed < .55 && touching ? this.still + dt : 0;
	}

	_step(h, world) {
		const { p, v, old, size } = this;
		if (this.fight > .02) this._flail(h);
		const drag = Math.exp(-.12 * h);
		for (let i = 0; i < POINTS; i++) { const o = i * 3; v[o + 1] -= GRAVITY * h; old[o] = p[o]; old[o + 1] = p[o + 1]; old[o + 2] = p[o + 2]; for (let k = 0; k < 3; k++) { v[o + k] *= drag; p[o + k] += v[o + k] * h; } this.hit[i] = null; }
		for (let k = 0; k < 6; k++) {
			for (const [a, b, l] of BONES) this._pull(a, b, l * size, 0);
			for (const [a, b, l] of APART) this._pull(a, b, l * size, 1);
			if (k % 2) this._hinges();
			for (let i = 0; i < POINTS; i++) this._collide(i, world, h);
		}
		for (let i = 0; i < POINTS; i++) {
			const o = i * 3, was = v[o] , wy = v[o + 1], wz = v[o + 2], c = this.hit[i];
			v[o] = (p[o] - old[o]) / h; v[o + 1] = (p[o + 1] - old[o + 1]) / h; v[o + 2] = (p[o + 2] - old[o + 2]) / h;
			const s = Math.hypot(v[o], v[o + 1], v[o + 2]); if (s > 34) for (let k = 0; k < 3; k++) v[o + k] *= 34 / s;
			if (!c) continue;
			// Bounce, then scrape along
			const rx = v[o] - c.vx, ry = v[o + 1] - c.vy, rz = v[o + 2] - c.vz, into = (was - c.vx) * c.nx + (wy - c.vy) * c.ny + (wz - c.vz) * c.nz, vn = rx * c.nx + ry * c.ny + rz * c.nz;
			const up = into < -1.6 ? Math.max(vn, -into * c.e, into < -2.5 ? c.least : 0) : Math.max(vn, 0);
			if (into < -3 && (i < 4 || i > 7 && i < 10)) this.thud = Math.max(this.thud, -into);
			let tx = rx - c.nx * vn, ty = ry - c.ny * vn, tz = rz - c.nz * vn; const ts = Math.hypot(tx, ty, tz), rub = ts > 1e-6 ? Math.max(0, 1 - c.mu * (Math.abs(Math.min(into, 0)) + GRAVITY * h) / ts) : 0;
			v[o] = c.vx + tx * rub + c.nx * up; v[o + 1] = c.vy + ty * rub + c.ny * up; v[o + 2] = c.vz + tz * rub + c.nz * up;
		}
		if (this.spring) this._sprung(this.spring);
	}

	// Boing. The whole body goes back up, turning over, and out toward the road
	_sprung(a) {
		this.spring = null; this.boing = this.t + .6; this.fight = 1; this.landed = 0;
		const { p, v } = this, { at } = torso(p); let fall = 0; for (const i of [SHL, SHR, HIL, HIR]) fall -= v[i * 3 + 1] / 4;
		const up = Math.min(10.5, 5.8 + Math.max(0, fall) * .45), w = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 4);
		for (let i = 0; i < POINTS; i++) { const o = i * 3, y = p[o + 1] - at[1], n = (p[o] - at[0]) * a.nx + (p[o + 2] - at[2]) * a.nz; v[o] = a.nx * (2.6 + y * w) + v[o] * .25; v[o + 1] = up - n * w; v[o + 2] = a.nz * (2.6 + y * w) + v[o + 2] * .25; }
	}

	_pull(a, b, l, least) {
		const p = this.p, i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = Math.hypot(x, y, z) || 1e-6;
		if (least && d >= l) return;
		const wa = LIGHT[a], wb = LIGHT[b], k = (d - l) / d / (wa + wb) * (least ? .6 : 1);
		p[i] += x * k * wa; p[i + 1] += y * k * wa; p[i + 2] += z * k * wa; p[j] -= x * k * wb; p[j + 1] -= y * k * wb; p[j + 2] -= z * k * wb;
	}

	// Knees fold one way and elbows the other. Mostly.
	_hinges() {
		const p = this.p, { up } = torso(p), side = [p[HIL * 3] - p[HIR * 3], p[HIL * 3 + 1] - p[HIR * 3 + 1], p[HIL * 3 + 2] - p[HIR * 3 + 2]], f = frameOf(side, up)[2];
		for (const [a, m, b, dir] of [[HIL, KNL, FOL, 1], [HIR, KNR, FOR, 1], [SHL, ELL, HAL, -1], [SHR, ELR, HAR, -1]]) {
			const A = a * 3, M = m * 3, C = b * 3, out = ((p[M] - (p[A] + p[C]) / 2) * f[0] + (p[M + 1] - (p[A + 1] + p[C + 1]) / 2) * f[1] + (p[M + 2] - (p[A + 2] + p[C + 2]) / 2) * f[2]) * dir;
			if (out > -.03) continue;
			const k = (-.03 - out) * .35 * dir;
			for (let i = 0; i < 3; i++) { p[M + i] += f[i] * k; p[C + i] -= f[i] * k * .6; }
		}
	}

	_flail(h) {
		const { p, v, size } = this, q = STYLES[this.style](this.t), { at, up } = torso(p), F = frameOf([p[SHL * 3] - p[SHR * 3], p[SHL * 3 + 1] - p[SHR * 3 + 1], p[SHL * 3 + 2] - p[SHR * 3 + 2]], up);
		pose({ ...q, hip: 0 }, local);
		const m = [SHL, SHR, HIL, HIR], tv = [0, 1, 2].map((k) => m.reduce((s, i) => s + v[i * 3 + k], 0) / 4), k = 260 * this.fight * h, c = Math.min(.9, 13 * this.fight * h);
		for (const i of [HEAD, ELL, ELR, HAL, HAR, KNL, KNR, FOL, FOR]) { const o = i * 3, x = local[o] * size, y = local[o + 1] * size, z = local[o + 2] * size; for (let a = 0; a < 3; a++) v[o + a] += (at[a] + F[0][a] * x + F[1][a] * y + F[2][a] * z - p[o + a]) * k - (v[o + a] - tv[a]) * c; }
	}

	_touch(i, nx, ny, nz, deep, vx, vy, vz, e, mu, least = 0) {
		const p = this.p, q = this.old, o = i * 3; p[o] += nx * deep; p[o + 1] += ny * deep; p[o + 2] += nz * deep;
		q[o] += nx * deep * .92; q[o + 1] += ny * deep * .92; q[o + 2] += nz * deep * .92;   // being pushed out of something isn't speed
		const c = this.hit[i]; if (!c || deep > c.deep) this.hit[i] = { nx, ny, nz, deep, vx, vy, vz, e, mu, least };
	}

	_collide(i, world, h) {
		const p = this.p, o = i * 3, r = RADIUS[i] * this.size, big = i < 4 || i === HIL || i === HIR;
		const g = world.floor(p[o], p[o + 2]) + r;
		if (p[o + 1] < g) this._touch(i, 0, 1, 0, g - p[o + 1], 0, 0, 0, big ? .34 : .2, world.slip);
		for (const b of world.walls) {
			const x0 = b.min.x - r, x1 = b.max.x + r, z0 = b.min.z - r, z1 = b.max.z + r, y1 = b.max.y + r, x = p[o], y = p[o + 1], z = p[o + 2];
			if (x < x0 || x > x1 || z < z0 || z > z1 || y > y1) continue;
			const d = [x - x0, x1 - x, z - z0, z1 - z, y1 - y], m = d.indexOf(Math.min(...d));
			this._touch(i, m === 0 ? -1 : m === 1 ? 1 : 0, m === 4 ? 1 : 0, m === 2 ? -1 : m === 3 ? 1 : 0, d[m], 0, 0, 0, .3, .35);
		}
		for (const q of world.poles) {
			const x = p[o] - q.x, z = p[o + 2] - q.z, d = Math.hypot(x, z), R = r + .11;
			if (d < R && p[o + 1] < 7.4) this._touch(i, x / (d || 1), 0, z / (d || 1), R - d, 0, 0, 0, .15, .5);
		}
		// Awnings make fine trampolines
		for (const a of world.awnings) {
			const x = p[o] - a.x, z = p[o + 2] - a.z, u = x * a.tx + z * a.tz, w = x * a.nx + z * a.nz;
			if (Math.abs(u) > a.half || w < 0 || w > a.deep) continue;
			const top = a.y - w * a.drop + r, y = p[o + 1];
			if (y < top && y > top - .55 && this.v[o + 1] < 1) { if (big && this.v[o + 1] < -3 && this.t > (this.boing ?? 0)) this.spring = a; this._touch(i, a.nx * .25, .968, a.nz * .25, top - y, 0, 0, 0, .3, .2); }
		}
		for (const c of world.cars) {
			const x = p[o] - c.x, z = p[o + 2] - c.z;
			if (x * x + z * z > 12) continue;
			const a = x * c.fx + z * c.fz, s = x * c.fz - z * c.fx, da = c.half + r - Math.abs(a), ds = .90 + r - Math.abs(s);
			if (da < 0 || ds < 0) continue;
			// Bonnet, roof or boot
			const cab = Math.abs(a + .15) < 1.05, top = (cab ? 1.42 : .98) + r + (c.y ?? 0), dy = top - p[o + 1];
			if (dy < 0) continue;
			const vx = c.vx + c.spin * z, vz = c.vz - c.spin * x;
			if (dy < Math.min(da, ds) * 1.4 + .12) this._touch(i, 0, 1, 0, Math.min(dy, .25), vx, 0, vz, .25, .22);
			else if (da < ds) { const k = Math.sign(a); this._touch(i, c.fx * k, .15, c.fz * k, Math.min(da, .3), vx, 0, vz, .3, .2); }
			else { const k = Math.sign(s); this._touch(i, c.fz * k, .1, -c.fx * k, Math.min(ds, .3), vx, 0, vz, .3, .2); }
		}
	}
}
