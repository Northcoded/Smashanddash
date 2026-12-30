// The car's body on its suspension: rolls, dives, squats, bounces over kerbs and goes up on two wheels.
// All of it is for show. The physics box underneath only ever turns, so none of this can tip you over or get you stuck.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Springs {
	constructor() { this.reset(); }
	reset() { Object.assign(this, { roll: 0, rollV: 0, pitch: 0, pitchV: 0, heave: 0, heaveV: 0, tip: 0, tipV: 0, air: 0, airV: 0, landed: 0, last: null }); }
	get flying() { return this.air > .04; }
	// Over a kerb, off a shove, or something heavy landing on the boot
	kick(up, roll = 0, pitch = 0) { this.heaveV += up * .25; this.rollV += roll; this.pitchV += pitch; if (up > 1.6) this.airV = Math.max(this.airV, up); }
	// v: speed over the ground, f: which way it faces. load: what the cargo does to it
	step(dt, v, f, { soft = 1, sway = 0, tail = 0 } = {}) {
		if (dt <= 0) return; const was = this.last ?? v, side = (dx, dz) => -dx * f.z + dz * f.x; this.last = { x: v.x, z: v.z }; this.landed = 0;
		const ax = clamp((v.x - was.x) / dt, -70, 70), az = clamp((v.z - was.z) / dt, -70, 70), right = side(ax, az), ahead = ax * f.x + az * f.z;
		this.push = (this.push ?? 0) + (right - (this.push ?? 0)) * Math.min(1, dt * 16); this.drive = (this.drive ?? 0) + (ahead - (this.drive ?? 0)) * Math.min(1, dt * 14);
		for (let left = dt; left > 0; left -= 1 / 120) {
			const h = Math.min(left, 1 / 120), spring = (key, to, rate, damp) => { const w = key + 'V'; this[w] += ((to - this[key]) * rate * rate - 2 * damp * rate * this[w]) * h; this[key] += this[w] * h; };
			// Turning right throws the body left. Low damping: it should wobble when you straighten up
			spring('roll', clamp(this.push * .0088 * (1 + sway), -.24, .24), 10.5 / soft, .26);
			spring('pitch', clamp(this.drive * .0062, -.13, .11) + tail, 9.5 / soft, .28);
			spring('heave', 0, 13 / soft, .2);
			// Past that, the inside wheels come up. Gravity brings them back with a bump
			const over = Math.max(0, Math.abs(this.push) - (28 - 11 * sway)), want = Math.sign(this.push) * clamp(over * .021, 0, .3);
			this.tipV += ((want - this.tip) * (Math.abs(want) > Math.abs(this.tip) ? 60 : 46) - this.tipV * 7) * h; this.tip += this.tipV * h;
			if (!want && this.tip * this.tipV < 0 && Math.abs(this.tip) < .012) { if (Math.abs(this.tipV) > .35) this.heaveV -= .7; this.tip = this.tipV = 0; }
			if (this.airV || this.air) {
				this.airV -= 17 * h; this.air += this.airV * h;
				if (this.air <= 0) { this.landed = Math.max(this.landed, -this.airV); this.heaveV -= -this.airV * .34; this.airV = -this.airV > 3 ? -this.airV * .28 : 0; this.air = 0; }
			}
		}
		this.roll = clamp(this.roll, -.32, .32); this.pitch = clamp(this.pitch, -.2, .2); this.heave = clamp(this.heave, -.13, .16);
	}
	// lean: the group that leans. wheels: groups inside it, which stay on the road while the body moves over them
	pose(lean, wheels, base = 0, half = .8) {
		const tip = this.tip, x = Math.sign(tip) * -half, low = -.3, c = Math.cos(tip), s = Math.sin(tip);
		// Two wheels: turn the whole car about the pair still on the road
		lean.rotation.z = this.roll + tip; lean.rotation.x = this.pitch;
		lean.position.x = x - (x * c - low * s); lean.position.y = base + this.air + this.heave + low - (x * s + low * c);
		const slack = this.flying ? .11 : 0;
		for (const w of wheels) w.position.y = .345 - clamp(-w.position.x * this.roll + w.position.z * this.pitch + this.heave, -.15, .15) - slack;
	}
}
