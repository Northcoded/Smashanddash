// How bad it is, and how it comes out. No drawing in here, so the tests can run it.
// How hard someone was hit decides everything: 0 a stumble, 1 thrown across the road
export const severity = (force) => Math.max(0, Math.min(1, (force - 2.5) / 11));
export function plan(force, luck = Math.random(), luck2 = Math.random()) {
	const s = severity(force);
	return { s, drops: Math.round(4 + s * s * 110), pool: s < .25 ? 0 : .28 + s * .62, stain: s < .12 ? .08 : .14 + s * .34,
		// The fountain. Only when it's really earned, and not every time, or it stops being funny
		jet: s > .45 && luck < .3 + s * .4 ? 1.1 + s * 1.3 : 0, bit: s > .35 && luck2 < .55 };
}
// Most people bounce. Now and then somebody's a burst water main. It gets likelier every time it doesn't happen, so you never know but you
// never wait long, and it's never twice running
export class Luck {
	constructor() { this.dry = 1; }
	roll(force, luck = Math.random()) { if (severity(force) < .28) return false; if (this.dry > 0 && luck < .09 * this.dry + .05) { this.dry = 0; return true; } this.dry++; return false; }
}
export const clean = (force) => ({ s: severity(force), drops: 0, pool: 0, stain: 0, jet: 0, bit: false, clean: true });
export function burst(force, luck = Math.random()) { const s = Math.max(.8, severity(force)); return { s, drops: Math.round(190 + s * 210), pool: 1.25 + s * .5, stain: .5, jet: 2.6 + s * 1.6, bit: true, arm: luck < .6, burst: true }; }
// Radius of a drop, in metres. Mostly mist, with a few proper globs
export const bead = (r = Math.random()) => .0065 + r ** 2 * .009 + (r > .93 ? .016 * (r - .93) / .07 : 0);
// Pressure in a fountain: a heartbeat, giving out
export const pressure = (t, long) => t >= long ? 0 : (1 - t / long) ** .55 * (.42 + .58 * Math.max(0, Math.sin(t * 15.5)) ** .7);
