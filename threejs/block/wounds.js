// How bad it is, and how it comes out. No drawing in here, so the tests can run it.
// How hard someone was hit decides everything: 0 a stumble, 1 thrown across the road
export const severity = (force) => Math.max(0, Math.min(1, (force - 2.5) / 11));
export function plan(force, luck = Math.random(), luck2 = Math.random()) {
	const s = severity(force);
	return { s, drops: Math.round(4 + s * s * 170), pool: s < .25 ? 0 : .28 + s * .62, stain: s < .12 ? .08 : .14 + s * .34,
		// The fountain. Only when it's really earned, and not every time, or it stops being funny
		jet: s > .45 && luck < .3 + s * .4 ? 1.1 + s * 1.3 : 0, bit: s > .35 && luck2 < .55 };
}
// Radius of a drop, in metres. Mostly mist, with a few proper globs
export const bead = (r = Math.random()) => .0065 + r ** 2 * .009 + (r > .93 ? .016 * (r - .93) / .07 : 0);
// Pressure in a fountain: a heartbeat, giving out
export const pressure = (t, long) => t >= long ? 0 : (1 - t / long) ** .55 * (.42 + .58 * Math.max(0, Math.sin(t * 15.5)) ** .7);
