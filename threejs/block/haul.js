// What each shop's big prize does to the way you have to drive. Only numbers in here: cargo.js draws it and moves it about.
//   pull, stop, turn, hold, top   how the car goes, brakes, turns, grips, and its top speed (1 is as normal)
//   sway, soft, tail              how the body moves: more roll, softer springs, sat down at the back
export const HAULS = {
	corner_store: { kind: 'atm', name: 'ATM', task: 'HOOK UP THE ATM', aboard: 'ATM ON A ROPE  •  IT SMASHES, IT SPILLS', load: { pull: .94, sway: .12 } },
	liquor: { kind: 'crates', name: 'LIQUOR', task: 'TAKE THE TOP SHELF', aboard: 'LIQUOR ON THE ROOF  •  EASY ON THE CORNERS', load: { turn: .97, sway: .6, soft: 1.15 } },
	jewels: { kind: 'swan', name: 'SWAN', task: 'TAKE THE CRYSTAL SWAN', aboard: "CRYSTAL SWAN  •  DON'T HIT ANYTHING", load: { sway: .3, soft: 1.1 } },
	bank: { kind: 'vault', name: 'VAULT DOOR', task: 'TAKE THE WHOLE DOOR', aboard: "VAULT DOOR  •  IT WON'T STOP, SO DON'T", load: { pull: .72, stop: .5, turn: .82, hold: .85, top: .92, sway: .35, soft: 1.3, tail: .075 }, mass: 2.3 },
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Five crates on a roof. push: sideways pull in m/s². Says when the top one has had enough
export class Stack {
	constructor(count = 5) { this.count = this.full = count; this.lean = this.speed = this.over = 0; }
	step(dt, push) {
		if (!this.count) return false; const tall = this.count / this.full;
		for (let left = dt; left > 0; left -= 1 / 120) { const h = Math.min(left, 1 / 120); this.speed += (push * .26 * (.55 + .45 * tall) - this.lean * 21 - this.speed * 2.1) * h; this.lean += this.speed * h; }
		this.over = Math.abs(this.lean) > .52 ? this.over + dt : 0;
		if (this.over < .1 && Math.abs(this.lean) < .8) return false;
		this.count--; this.over = 0; this.lean *= .35; this.speed *= -.25; return true;
	}
	// How far across crate i is, and how far round it has turned
	at(i) { const k = (i + 1) / this.full; return { across: this.lean * k * 1.15, twist: -this.lean * .55 * k + (i % 2 ? .06 : -.05) }; }
}

// What it's worth by the time you get there
export class Prize {
	constructor(kind, value) { this.kind = kind; this.value = value; this.worth = 1; }
	get cash() { return Math.round(this.value * this.worth / 10) * 10; }
	// force: 0 to 1. Returns how much of it was lost
	hit(force) {
		const was = this.worth;
		if (this.kind === 'atm') this.worth = Math.max(.25, was - .02 - force * .05);
		if (this.kind === 'swan') { this.worth = was - Math.max(0, force - .22) * .62; if (this.worth < .12) this.worth = 0; }
		if (this.kind === 'vault' && force > .92) this.worth = 0;
		return was - this.worth;
	}
	crates(left, full) { this.worth = left / full; }
}

// A rope only pulls. a: the hook on the car, b: what's tied to it, each with x, z and vx, vz.
// Returns the change in speed for each end, or null while it's slack. heavy: how little the car minds
export function rope(a, b, length, heavy = .9) {
	const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d <= length || d < 1e-6) return null;
	const nx = dx / d, nz = dz / d, apart = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz, back = -clamp((d - length) * 7, 0, 9), dv = apart - back; if (dv <= 0) return null;
	return { b: { x: -nx * dv * heavy, z: -nz * dv * heavy }, a: { x: nx * dv * (1 - heavy), z: nz * dv * (1 - heavy) }, tight: dv, over: d - length };
}
