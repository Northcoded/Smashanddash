// Seat identity follows the person through a controller handoff.
// All upright motion below is pose-only. Never write to the controller's velocity.
export const cast = [
	{ name: 'Driver', tempo: .94, bank: 1.3, guard: .42, flight: 'seat' },
	{ name: 'Red', tempo: .88, bank: .86, guard: .28, flight: 'windmill' },
	{ name: 'Green', tempo: 1.23, bank: 1.1, guard: 1, flight: 'run' },
	{ name: 'Goldie', tempo: 1.05, bank: .95, guard: .68, flight: 'starfish' }
];
const clamp = (x, limit = 1) => Math.max(-limit, Math.min(limit, x));
const mix = (a, b, w) => a + (b - a) * w;
function arm(a, target, weight) {
	for (let i = 0; i < 4; i++) a[i] = mix(a[i], target[i], weight);
}

// Damped angular springs. The shoulders lag the hips, the arms lag the shoulders.
class Spring {
	constructor() { this.x = this.v = 0; }
	step(target, h, rate) {
		this.v += ((target - this.x) * rate * rate - 1.24 * rate * this.v) * h;
		this.x += this.v * h;
	}
}
export class Balance {
	constructor(seat) {
		this.role = cast[seat];
		this.pitch = new Spring();
		this.roll = new Spring();
		this.arms = new Spring();
		this.reset();
	}
	reset() {
		for (const s of [this.pitch, this.roll, this.arms]) s.x = s.v = 0;
		this.vx = this.vz = this.flinch = this.load = this.scramble = this.wobble = 0;
	}
	recover(side) {
		this.reset();
		this.wobble = 1;
		this.roll.v = 4 * side;
		this.pitch.v = -3;
	}
	update(p, dt, wet) {
		if (dt <= 0) return;
		const { x, z } = p.vel, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
		const dx = x - this.vx, dz = z - this.vz;
		this.vx = x; this.vz = z;
		// Changes of direction feed a bounded impulse, including a little overshoot on stops.
		const longitudinal = dx * s + dz * c, lateral = dx * c - dz * s;
		this.pitch.v = clamp(this.pitch.v + longitudinal * .68, 8);
		this.roll.v = clamp(this.roll.v - lateral * .88 * this.role.bank, 9);
		const speed = Math.hypot(x, z);
		const skid = Math.hypot(dx, dz) * (1 + .6 * wet);
		this.scramble = Math.max(this.scramble * Math.exp(-6 * dt), Math.min(1, skid / 5));
		const danger = p.scared || p.caught > 0;
		this.flinch = mix(this.flinch, danger ? 1 : 0, 1 - Math.exp(-dt * (danger ? 20 : 4)));
		this.load = mix(this.load, Math.min(1, (p.cash || 0) / 600), 1 - Math.exp(-dt * 10));
		this.wobble = Math.max(0, this.wobble - dt * 1.35);
		const n = Math.ceil(dt * 120), h = dt / n;
		for (let i = 0; i < n; i++) {
			this.pitch.step(0, h, 15);
			this.roll.step(-clamp((x*c-z*s) / 7) * .22 * this.role.bank, h, 13);
			this.arms.step(clamp(this.roll.x * 2.2 + this.pitch.x), h, 10);
		}
		return this.role.tempo * speed + this.scramble * 3.2;
	}
	pose(p, q) {
		if (p.cuffed) return q;
		const [left, right] = q.arms, run = p.w.run, wave = Math.sin(p.phase);
		const panic = this.flinch * this.role.guard, load = this.load;
		const catchSelf = Math.min(1, this.wobble + .7 * this.scramble + Math.abs(this.arms.x));
		q.lean += clamp(this.pitch.x, .36);
		q.roll += clamp(this.roll.x, .44) + this.wobble * .18 * Math.sin(p.t * 17);
		q.twist += this.arms.x * .25;
		q.headPitch -= .45 * this.pitch.x;
		p.look += clamp(this.arms.x, .6);
		if (p.seat === 0) {
			// Chin up, then lean too far into the bend. One victorious fist on the return.
			q.lean -= .1;
			q.headPitch -= .17;
			q.twist += .21 * wave * run;
			arm(right, [2.65, .35, .48, .2], load * .95);
		} else if (p.seat === 1) {
			// Red leads with one shoulder and pumps his elbows like a prizefighter.
			q.lean += .19 * run;
			q.twist += .32 * run;
			left[1] += .38; right[1] += .38;
			right[2] += .65; left[2] += .65;
		} else if (p.seat === 2) {
			// Short, frantic strides. Guard the ears whenever traffic comes close.
			q.lean += .12;
			p.look += .64 * Math.sin(p.t * 6.2);
			for (const leg of q.legs) leg[0] *= .82;
			arm(left, [1.02, .42, 1.52, .34], .64);
			arm(right, [1.02, .42, 1.52, .34], .64);
		} else {
			// Goldie reaches for the till and then lists toward the heavy case.
			q.roll += wave * run * .18 - load * .25;
			q.sway += wave * run * .055;
			arm(right, [1.42, .19, .22, .16], run * (1 - load));
			p.look += .55 * load;
		}
		arm(left, [.72, 1.32, .28, .12], catchSelf);
		arm(right, [.74, 1.32, .3, .1], catchSelf);
		for (const a of q.arms) arm(a, [2.07, .55, 1.27, 1.12], panic);
		arm(left, [.1, .36, .33, .12], Math.min(1, load * 2));
		if (p.seat === 3) arm(right, [1.12, .85, .47, .16], load);
		if (p.hop) {
			const dive = Math.sin(Math.PI * clamp(p.hop - 1));
			q.lean = mix(q.lean, 1.35, dive);
			for (const a of q.arms) arm(a, [2.96, .2, .12, .04], dive);
		}
		return q;
	}
}
