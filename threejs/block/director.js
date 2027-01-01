// Where the replay camera goes. It films a crash the way you'd film a race: one camera waiting at the scene while the car comes at it, slow
// motion for the hit, then one move round whoever came off worst. Two shots. No physics and no drawing, so the tests can run it.

const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Seconds before and after the moment that are worth keeping
export const LEAD = 3.2, TAIL = 3.8;
// How fast time runs, by how far from the moment it is. It eases in and out, so you feel it slow instead of seeing it change gear
export const pace = (beat) => 1 - .74 * smooth(beat, -.32, -.04) * (1 - smooth(beat, .5, 1.25));
export const shotAt = (beat) => beat < .42 ? 'wait' : 'round';

// The cut for the end of a job, as the telly would do it. part 0: the run up and the hit. 1: the hit again, slower, from down close.
// 2: alongside whoever got thrown, until they stop. Then it holds the last frame. Gives what to show, and how fast
export const START = -2.5, AGAIN = -.34, CUT = .78, HOLD = 1;
export const cut = (part, beat) => part === 0 ? { shot: beat < -1.6 ? 'air' : 'wait', rate: 1 - .5 * smooth(beat, -.2, 0) } : part === 1 ? { shot: 'low', rate: .34 } : { shot: 'track', rate: .55 + .45 * smooth(beat, CUT, CUT + .7) };
// Round about where you'd like to stand, but somewhere you can see from. sight(eye): can you
export function vantage(target, prefer, r, h, sight) {
	for (const far of [1, 1.7]) for (const up of [0, 2.2, 5]) for (const d of [0, .45, -.45, .9, -.9, 1.5, -1.5, 2.2, -2.2, 3.1]) { const a = prefer + d, eye = { x: target.x + Math.sin(a) * r * far, y: target.y + h + up, z: target.z + Math.cos(a) * r * far }; if (sight(eye)) return { a, up, r: r * far }; }
	return { a: prefer, up: 7, r: r * 1.4 };
}

// Somewhere to stand. path: where the car was, in order, each { x, y, z }. focus: where it happened. clear(eye, point): can you see it from there.
// busy: other cars about, { x, z }, that would park in front of the lens.
// Wants: to see the whole approach, to be ahead of the car and off to one side of it, and not to get run over
// How far a point is from the line between two others, on the ground
export const off = (p, a, b) => { const x = b.x - a.x, z = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1))); return Math.hypot(a.x + x * t - p.x, a.z + z * t - p.z); };
export function stand(path, focus, clear, busy = []) {
	const from = path[0], ax = focus.x - from.x, az = focus.z - from.z, l = Math.hypot(ax, az), come = l > 2 ? Math.atan2(ax, az) : 0;
	let best = null, most = -Infinity;
	for (const h of [1.5, 2.6, 5, 9]) for (const r of [8.5, 12, 16]) for (let i = 0; i < 16; i++) {
		const a = come + i * Math.PI / 8 + .2, eye = { x: focus.x + Math.sin(a) * r, y: h, z: focus.z + Math.cos(a) * r };
		let near = Infinity, seen = 0; for (const p of path) near = Math.min(near, Math.hypot(p.x - eye.x, p.z - eye.z));
		if (near < 4.2) continue;
		for (const p of path) if (clear(eye, p)) seen++;
		if (!clear(eye, focus)) continue;
		const side = Math.abs(Math.atan2(Math.sin(a - come), Math.cos(a - come)));   // 0 is dead ahead of the car
		const score = seen / path.length * 6 - Math.abs(side - .95) * 1.1 - Math.abs(r - 12) * .06 - Math.max(0, h - 2.6) * .28 - (h < 4 ? Math.min(3, busy.filter((c) => off(c, eye, focus) < 2.6).length) * 3.5 : 0);
		if (score > most) { most = score; best = eye; }
	}
	return best ?? { x: focus.x + 3, y: 14, z: focus.z + 4 };
}
// A long lens from far off, a wide one up close, so the car stays about the same size
export const lens = (d, size = 7.5) => Math.min(58, Math.max(16, 2 * Math.atan(size / 2 / Math.max(1, d)) * 57.3));
// Round the scene, starting from the side the first camera was on so left stays left
export function round(from, focus, beat, r = 7.2) { const a = Math.atan2(from.x - focus.x, from.z - focus.z) + (beat - .42) * .3, k = r - 1.4 * smooth(beat, .4, 3); return { x: focus.x + Math.sin(a) * k, y: Math.max(1.3, focus.y * .55 + 1.1), z: focus.z + Math.cos(a) * k }; }
