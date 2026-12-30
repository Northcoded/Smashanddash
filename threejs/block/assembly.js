// What a car is made of. A frame, and parts bolted into sockets on it. Each part takes so much before it works loose, flaps about for
// a bit, and then it's gone. Crash damage and upgrades both go through here, so anything that can be bolted on can be knocked off.
// No drawing and no physics, so the tests can run it.

// where: which knocks it feels, by where they land on the car (x: left is +, z: forward is +). tough: how much it takes. loose: the share of
// that after which it starts to flap. mass in kilos. fly: how it leaves, as [back or forward, up, spin]
export const PARTS = {
	hood: { where: (at) => at.z > 1.5, tough: .62, loose: .5, mass: 16, fly: [-.35, 7.5, -7] },
	trunk: { where: (at) => at.z < -1.5, tough: .58, loose: .45, mass: 14, fly: [.3, 6.5, 6] },
	roof: { where: (at) => Math.abs(at.z) < 1.9, tough: 1.5, loose: .75, mass: 18, fly: [-.4, 8, 4] },
	'wheel-front-left': { where: (at) => at.x > 0 && at.z > .4, tough: 1.35, loose: 2, mass: 11, fly: [.2, 3, 0] },
	'wheel-front-right': { where: (at) => at.x < 0 && at.z > .4, tough: 1.35, loose: 2, mass: 11, fly: [.2, 3, 0] },
	'wheel-back-left': { where: (at) => at.x > 0 && at.z < -.4, tough: 1.55, loose: 2, mass: 11, fly: [.1, 3, 0] },
	'wheel-back-right': { where: (at) => at.x < 0 && at.z < -.4, tough: 1.55, loose: 2, mass: 11, fly: [.1, 3, 0] },
};
const LIGHT = .13;   // knocks softer than this only scratch the paint

export class Assembly {
	constructor(names, specs = PARTS) { this.specs = specs; this.parts = new Map(names.filter((n) => specs[n]).map((n) => [n, { taken: 0, state: 'on' }])); }
	state(name) { return this.parts.get(name)?.state; }
	// A knock. Returns what happened: [{ name, state: 'loose' or 'gone' }]
	hit({ at, deep }) {
		const out = []; if (deep < LIGHT) return out;
		const felt = [...this.parts].filter(([n, p]) => p.state !== 'gone' && this.specs[n].where(at));
		for (const [name, p] of felt) {
			// One wheel at a time, and never the last two: it still has to drive
			if (/^wheel/.test(name) && this.wheels() <= 2) continue;
			const s = this.specs[name]; p.taken += deep - LIGHT * .5;
			const next = p.taken >= s.tough ? 'gone' : p.taken >= s.tough * s.loose ? 'loose' : 'on'; if (next === p.state || next === 'on') continue; p.state = next; out.push({ name, state: next });
		}
		// Not everything at once. The toughest thing that let go hangs on for the next one
		const gone = out.filter((o) => o.state === 'gone'); for (const o of gone.slice(2)) { const p = this.parts.get(o.name); p.state = o.state = 'loose'; p.taken = this.specs[o.name].tough * .95; }
		return out.filter((o) => this.specs[o.name].loose < 1 || o.state === 'gone');
	}
	// The wind gets under anything that's flapping. Returns what it took
	blow(speed, dt, dice = Math.random()) { for (const [name, p] of this.parts) if (p.state === 'loose' && this.specs[name].loose < 1 && speed > 17 && dice < dt * .09 * (speed - 16)) { p.state = 'gone'; return name; } return null; }
	wheels() { let n = 4; for (const [name, p] of this.parts) if (/^wheel/.test(name) && p.state === 'gone') n--; return n; }
	// How it drives with bits missing. Lighter is quicker; a wheel short is slower and pulls to that side
	handling() {
		let pull = 1, turn = 1, drift = 0; for (const [name, p] of this.parts) { if (p.state !== 'gone') continue; if (/^wheel/.test(name)) { pull -= .10; turn -= .05; drift += /left/.test(name) ? .11 : -.11; } else pull += this.specs[name].mass * .0011; }
		return { pull, turn, drift };
	}
	mend() { for (const p of this.parts.values()) { p.taken = 0; p.state = 'on'; } }
}
// How far open something flapping is. t: how long it's been loose
export const flap = (t, speed) => { const lift = Math.min(1, speed / 15); return .10 + lift * (.34 + .20 * Math.sin(t * 13) + .10 * Math.sin(t * 29.3)) + .05 * Math.sin(t * 7); };
