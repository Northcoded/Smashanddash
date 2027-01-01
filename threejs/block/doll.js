import { carHeight, knobFace, wallFace } from './contact.js';
// A body with nobody in charge of it. The fifteen points fly, fall and drag each other about, kept apart by the
// bones between them, and bounce off the road, walls, lamp posts, awnings and every car on the street.
import { POINTS, REST, HEAD, NECK, SHL, SHR, ELL, ELR, HAL, HAR, HIL, HIR, KNL, KNR, FOL, FOR, WAIST, pose, torso, frameOf } from './figure.js';

const RADIUS = [.15, .09, .10, .10, .06, .06, .06, .06, .12, .12, .075, .075, .075, .075, .11];
const LIGHT = [.8, .5, .45, .45, 1, 1, 1.2, 1.2, .4, .4, .8, .8, 1, 1, .45];   // how easily each point is pushed about
const BONES = [[SHL, SHR], [HIL, HIR], [WAIST, HIL], [WAIST, HIR], [WAIST, SHL], [WAIST, SHR], [WAIST, NECK], [NECK, SHL], [NECK, SHR], [HEAD, NECK], [SHL, ELL], [SHR, ELR], [ELL, HAL], [ELR, HAR], [HIL, KNL], [HIR, KNR], [KNL, FOL], [KNR, FOR]].map(([a, b]) => [a, b, Math.hypot(...REST[a].map((v, i) => v - REST[b][i]))]);
// Pairs that can't come closer than this, so nobody folds into a knot
const APART = [[HAL, SHL, .14], [HAR, SHR, .14], [FOL, HIL, .20], [FOR, HIR, .20], [HEAD, HIL, .36], [HEAD, HIR, .36], [NECK, HIL, .34], [NECK, HIR, .34], [HEAD, SHL, .21], [HEAD, SHR, .21], [KNL, KNR, .15], [FOL, FOR, .12], [KNL, SHL, .24], [KNR, SHR, .24], [HAL, HIL, .14], [HAR, HIR, .14], [HEAD, KNL, .22], [HEAD, KNR, .22], [WAIST, KNL, .30], [WAIST, KNR, .30], [HAL, HAR, .1]];
// The waist folds freely, but a backbone keeps trying, feebly, to straighten and untwist
const SPINE = [[NECK, HIL], [NECK, HIR], [SHL, HIL], [SHR, HIR], [SHL, HIR], [SHR, HIL]].map(([a, b]) => [a, b, Math.hypot(...REST[a].map((v, i) => v - REST[b][i]))]);
// Someone holding on at speed: point, how far behind the hands, to which side, how high, how much it whips
const FLAG = [[HEAD, .42, 0, .34, .03], [SHL, .62, -.19, .22, .02], [SHR, .62, .19, .22, .02], [NECK, .60, 0, .26, .02], [WAIST, .88, 0, .30, .05], [HIL, 1.10, -.10, .36, .08], [HIR, 1.10, .10, .36, .08], [KNL, 1.52, -.13, .44, .16], [KNR, 1.52, .13, .44, .16], [FOL, 1.92, -.16, .50, .27], [FOR, 1.92, .16, .50, .27]];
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
	// p: the fifteen points as they are now. v: which way they're thrown. spin: tumble, radians a second about each axis
	constructor(p, size, v, spin = { x: 0, y: 0, z: 0 }, style = 'windmill') {
		this.p = p; this.size = size; this.style = style; this.t = Math.random() * 6; this.v = new Float64Array(POINTS * 3); this.old = new Float64Array(POINTS * 3);
		const c = torso(p).at; c[1] += .3 * size;
		for (let i = 0; i < POINTS; i++) { const o = i * 3, x = p[o] - c[0], y = p[o + 1] - c[1], z = p[o + 2] - c[2]; this.v[o] = v.x + spin.y * z - spin.z * y; this.v[o + 1] = v.y + spin.z * x - spin.x * z; this.v[o + 2] = v.z + spin.x * y - spin.y * x; }
		this.origin=new Float64Array(p.length);
		this.hit = Array.from({ length: POINTS }, () => null);
		this.fight = 1;      // how hard they're still flailing
		this.still = 0; this.air = 0; this.landed = 0; this.age = 0; this.thud = 0;
	}

	get speed() { const v = this.v; let x = 0, y = 0, z = 0; for (const i of [SHL, SHR, HIL, HIR]) { x += v[i * 3]; y += v[i * 3 + 1]; z += v[i * 3 + 2]; } return Math.hypot(x, y, z) / 4; }

	// world: { floor(x, z), walls: [boxes near here], poles: [{x, z}], cars: [...], awnings: [...], slip }
	update(dt, world) {
		this.support=null; this.roadContact = false; this.bracing = false; this.age += dt; this.t += dt; this.thud = 0;
		const n = Math.max(1, Math.ceil(dt / .0095));
		for (let i = 0; i < n; i++) this._step(dt / n, world);
		const touching = !this.grip && this.hit.some((h, i) => h && (i < 4 || i === HIL || i === HIR || i === WAIST));
		if (touching) { this.landed += dt; this.air = 0; } else this.air += dt;
		this.fight = touching ? Math.max(0, this.fight - dt * 7) : Math.min(this.landed > .4 ? .35 : 1, this.fight + dt * 2);
		// Slide off a bonnet before returning to the street-level walk cycle.
		if(this.support && !this.grip && this.speed<1.2 && this.landed>.2) {
			const c=this.support, x=this.p[HIL*3]-c.x, z=this.p[HIL*3+2]-c.z;
			const dv=(x*c.fz-z*c.fx<0?-1:1)*dt*6;
			for(let j=0;j<this.v.length;j+=3) {
				this.v[j]+=dv*c.fz;
				this.v[j+2]-=dv*c.fx;
			}
		}
		this.still = !this.support && this.speed < .55 && touching ? this.still + dt : 0;
	}

	_step(h, world) {
		const { p, v, old, size } = this;
		if (this.fight > .02 && !this.grip) this._flail(h);
		if (this.role && !this.grip) this._balance(h, world);
		if (this.reach > 0) this._plead(h);
		if (this.grip) this._wind(h);
		this.origin.set(p);
		const drag = Math.exp(-.12 * h);
		for (let i = 0; i < POINTS; i++) { const o = i * 3; v[o + 1] -= GRAVITY * h; old[o] = p[o]; old[o + 1] = p[o + 1]; old[o + 2] = p[o + 2]; for (let k = 0; k < 3; k++) { v[o + k] *= drag; p[o + k] += v[o + k] * h; } this.hit[i] = null; }
		for (let k = 0; k < 6; k++) {
			for (const [a, b, l] of BONES) this._pull(a, b, l * size, 0);
			for (const [a, b, l] of APART) this._pull(a, b, l * size, 1);
			for (const [a, b, l] of SPINE) this._pull(a, b, l * size, 0, .018);
			if (this.grip) this._cling(world, h);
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

	// Hanging on to the front edge of somebody's roof
	_cling(world, h) {
		const g = this.grip, c = world.cars.find((q) => q.id === g.id), p = this.p; if (!c) { this.grip = null; return; }
		const k = Math.min(1, .04 + g.t * .5);
		for (const [i, s] of [[HAL, -.30], [HAR, .30]]) { const o = i * 3, a = .72; p[o] += (c.x + c.fx * a + c.fz * s - p[o]) * k; p[o + 1] += (1.50 + c.y - p[o + 1]) * k; p[o + 2] += (c.z + c.fz * a - c.fx * s - p[o + 2]) * k; }
		// Laid out flat behind the hands, feet whipping about
		const w = Math.min(1, (g.speed ?? 0) / 16) * Math.min(1, g.t * 3), f = this.t * 15;
		if (w > .15) for (const [i, back, side, up, whip] of FLAG) { const o = i * 3, a = .72 - back * this.size, s = side + Math.sin(f * .7 - back * 2.2) * whip * 1.1, y = 1.62 + up * w + Math.sin(f - back * 2.6 + side * 5) * whip, q = .10 * w; p[o] += (c.x + c.fx * a + c.fz * s - p[o]) * q; p[o + 1] += (y + c.y - p[o + 1]) * q; p[o + 2] += (c.z + c.fz * a - c.fx * s - p[o + 2]) * q; }
		g.spin = c.spin; g.speed = Math.hypot(c.vx, c.vz);
	}
	// The faster you go the more they stream out behind, like washing
	_wind(h) {
		const { p, v } = this, g = this.grip; g.t += h;
		for (let i = 0; i < POINTS; i++) { const o = i * 3, loose = i === HAL || i === HAR ? 0 : 1; v[o] -= v[o] * 1.0 * h * loose; v[o + 2] -= v[o + 2] * 1.0 * h * loose; v[o + 1] += (Math.min(15.5, (g.speed ?? 0) * .95) + Math.sin(this.t * 17 + i * 1.7) * 26 * (i > 9 && i < 14 ? 1.4 : .5)) * h * loose; }
		if (g.t > g.hold || g.t > .7 && (Math.abs(g.spin ?? 0) > 2.0 || (g.speed ?? 9) < 2.5)) { this.grip = null; this.let = 1; this.fight = 1; for (let i = 0; i < POINTS; i++) { v[i * 3] *= .42; v[i * 3 + 2] *= .42; v[i * 3 + 1] = 5.2 + (i > 9 && i < 14 ? 2.6 : 0); } }
		else if (g.t > (g.next ??= 1.7)) { g.next = g.t + 1.1 + Math.random(); this.yelp = 1; }
	}
	// One hand to the heavens. Trembling
	_plead(h) {
		const { p, v, size } = this, s = this.plea ? SHL : SHR, e = this.plea ? ELL : ELR, a = this.plea ? HAL : HAR, r = this.reach -= h, k = 340 * Math.min(1, r * 4);
		for (const [i, y] of [[e, .27], [a, .53]]) { const o = i * 3; v[o] += ((p[s * 3] + Math.sin(this.t * 31) * .05 - p[o]) * k - v[o] * 16) * h; v[o + 1] += ((p[s * 3 + 1] + y * size - p[o + 1]) * k - v[o + 1] * 16 + GRAVITY) * h; v[o + 2] += ((p[s * 3 + 2] + Math.cos(this.t * 27) * .05 - p[o + 2]) * k - v[o + 2] * 16) * h; }
		v[HEAD * 3 + 1] += 26 * h * Math.min(1, r * 4);
	}

	// Boing. The whole body goes back up, turning over, and out toward the road
	_sprung(a) {
		this.spring = null; this.sprang = 1; this.boing = this.t + .6; this.fight = 1; this.landed = 0;
		const { p, v } = this, { at } = torso(p); let fall = 0; for (const i of [SHL, SHR, HIL, HIR]) fall -= v[i * 3 + 1] / 4;
		const up = Math.min(10.5, 5.8 + Math.max(0, fall) * .45), w = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 4);
		for (let i = 0; i < POINTS; i++) { const o = i * 3, y = p[o + 1] - at[1], n = (p[o] - at[0]) * a.nx + (p[o + 2] - at[2]) * a.nz; v[o] = a.nx * (2.6 + y * w) + v[o] * .25; v[o + 1] = up - n * w; v[o + 2] = a.nz * (2.6 + y * w) + v[o + 2] * .25; }
	}

	_pull(a, b, l, least, give = 1) {
		const p = this.p, i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], squared = x*x + y*y + z*z;
		if (least && squared >= l*l) return;
		const d = Math.sqrt(squared) || 1e-6;
		const wa = LIGHT[a], wb = LIGHT[b], k = (d - l) / d / (wa + wb) * (least ? .6 : give);
		p[i] += x * k * wa; p[i + 1] += y * k * wa; p[i + 2] += z * k * wa; p[j] -= x * k * wb; p[j + 1] -= y * k * wb; p[j + 2] -= z * k * wb;
	}

	// Knees fold one way and elbows the other. Mostly.
	_hinges() {
		const p = this.p, { up } = torso(p), side = [p[HIL * 3] - p[HIR * 3], p[HIL * 3 + 1] - p[HIR * 3 + 1], p[HIL * 3 + 2] - p[HIR * 3 + 2]], f = frameOf(side, up)[2];
		for (const [a, m, b, dir] of [[HIL, KNL, FOL, 1], [HIR, KNR, FOR, 1], [SHL, ELL, HAL, -1], [SHR, ELR, HAR, -1]]) {
			const A = a * 3, M = m * 3, C = b * 3, out = ((p[M] - (p[A] + p[C]) / 2) * f[0] + (p[M + 1] - (p[A + 1] + p[C + 1]) / 2) * f[1] + (p[M + 2] - (p[A + 2] + p[C + 2]) / 2) * f[2]) * dir;
			if (out > -.03) continue;
			const k = (-.03 - out) * .13 * dir;
			for (let i = 0; i < 3; i++) { p[M + i] += f[i] * k; p[C + i] -= f[i] * k * .6; }
		}
	}

	// Internal impulses: every push on a limb has a reaction at its root.
	// LIGHT is inverse mass, so reaching cannot propel the whole body.
	_motor(tip, root, x, y, z, strength) {
		const { p, v } = this, a = tip * 3, b = root * 3;
		for (let i = 0; i < 3; i++) {
			const goal = (i === 0 ? x : i === 1 ? y : z) * this.size;
			const error = goal - (p[a+i] - p[b+i]);
			const drive = error * 330 - (v[a+i] - v[b+i]) * 19;
			const impulse = Math.max(-75, Math.min(75, drive)) * strength / (LIGHT[tip] + LIGHT[root]);
			v[a+i] += impulse * LIGHT[tip];
			v[b+i] -= impulse * LIGHT[root];
		}
	}

	_balance(h, world) {
		// Commit to the first landing only. Let subsequent bounces settle freely.
		if (this.landed > .09 || this.age > 2.5) return;
		const { p, v, size, role } = this, waist = WAIST * 3;
		const gap = p[waist+1] - world.floor(p[waist], p[waist+2]);
		const fall = -v[waist+1];
		if (fall < 1 || gap > 1.05 * size + fall * .24) return;
		const effort = h * Math.min(1, fall / 4) * Math.max(0, 1 - this.landed / .09);
		const upright = p[NECK*3+1] > p[waist+1] + .12 * size;
		const acrossX = (p[SHL*3] - p[SHR*3]) / (.37 * size);
		const acrossZ = (p[SHL*3+2] - p[SHR*3+2]) / (.37 * size);
		const leadX = Math.tanh(v[waist] / 8), leadZ = Math.tanh(v[waist+2] / 8);
		this.bracing = true;
		for (let side = 0; side < 2; side++) {
			const s = side ? -1 : 1;
			if (upright) {
				// Reach ahead of the hips to catch a running landing.
				this._motor(FOL+side, HIL+side, leadX*.23 + s*acrossX*.11, -.73, leadZ*.23 + s*acrossZ*.11, effort);
				this._motor(HAL+side, SHL+side, s*acrossX*.46, role.guard*.26, s*acrossZ*.46, effort);
			} else {
				// Wrong way up. Get hands under the shoulders and tuck the knees.
				this._motor(HAL+side, SHL+side, leadX*.17, -.5, leadZ*.17, effort * (.8 + role.guard*.55));
				this._motor(KNL+side, HIL+side, -acrossZ*.26, .19, acrossX*.26, effort);
			}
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
		const p = this.p, o = i * 3, r = RADIUS[i] * this.size, big = i < 4 || i === HIL || i === HIR || i === WAIST;
		const g = world.floor(p[o], p[o + 2]) + r;
		if (big && p[o + 1] < g) this.roadContact = true;
		if (p[o + 1] < g) this._touch(i, 0, 1, 0, g - p[o + 1], 0, 0, 0, big ? (this.landed < .12 ? .62 : .3) : .25, world.slip, big && this.landed < .05 ? 3.2 : 0);
		for (const b of world.walls) {
			const from=this.origin;
			const hit=wallFace(p[o],p[o+1],p[o+2],from[o],from[o+1],from[o+2],b,r);
			if(hit) this._touch(i,hit.nx,hit.ny,hit.nz,hit.d,0,0,0,.12,.23);
		}
		if (world.knobs) for (const b of world.knobs) {
			const from = this.origin, hit = knobFace(p[o], p[o + 1], p[o + 2], from[o], from[o + 1], from[o + 2], b, r); if (!hit) continue;
			// Ledges shed people into the street
			if (b.out && hit.ny > 0) this._touch(i, b.out[0] * .3, .954, b.out[1] * .3, hit.d, 0, 0, 0, .2, .12); else this._touch(i, hit.nx, hit.ny, hit.nz, hit.d, 0, 0, 0, .15, .23);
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
			// Came up from the pavement: bang, and back down
			if (a.thick && this.origin[o + 1] < a.y - a.thick) { const under = a.y - a.thick - r; if (y > under && y < top) this._touch(i, 0, -1, 0, y - under, 0, 0, 0, .3, .2); continue; }
			if (y < top && y > top - .55 && this.v[o + 1] < 1) { if (big && this.v[o + 1] < -3 && this.t > (this.boing ?? 0)) this.spring = a; this._touch(i, a.nx * .25, .968, a.nz * .25, top - y, 0, 0, 0, .3, .2); }
		}
		for (const c of world.cars) {
			const x = p[o] - c.x, z = p[o + 2] - c.z;
			if (x * x + z * z > 12) continue;
			const a = x * c.fx + z * c.fz, s = x * c.fz - z * c.fx, da = c.half + r - Math.abs(a), ds = .90 + r - Math.abs(s);
			if (da < 0 || ds < 0) continue;
			// Bonnet, roof or boot
			const top=carHeight(c,a)+r+.035, dy = top - p[o + 1];
			if (dy < 0) continue;
			const vx = c.vx + c.spin * z, vz = c.vz - c.spin * x;
			// A side strike must not lift a deeply embedded point onto the roof.
			const ox=this.origin[o]-c.x, oz=this.origin[o+2]-c.z;
			const fromSide=Math.abs(ox*c.fz-oz*c.fx)>=.90+r-.001;
			const fromEnd=Math.abs(ox*c.fx+oz*c.fz)>=c.half+r-.001;
			if (this.origin[o+1]>=top-.025 || (!fromSide && !fromEnd && dy<Math.min(da,ds)+.045)) {
				this._touch(i, 0, 1, 0, dy, vx, 0, vz, .10, .18);
				if(big && !this.grip) this.support=c;
			}
			else if (fromEnd || (!fromSide && da<ds)) {
				const k=Math.sign(a)||1;
				this._touch(i,c.fx*k,0,c.fz*k,da,vx,0,vz,.12,.27);
			}
			else {
				const k=Math.sign(s)||1;
				this._touch(i,c.fz*k,0,-c.fx*k,ds,vx,0,vz,.12,.27);
			}
		}
	}
}
