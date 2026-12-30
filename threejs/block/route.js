// Which way to go, worked out before you get there. The town's a loop: two avenues joined by two cross streets.
// Everything's measured along that loop, so the next turn is known from the far end of the street.
export const AX = 38, SZ = 52;
const W = AX * 2, L = SZ * 2, ROUND = 2 * (W + L);
// Corners in order. Going this way round, every one is a right turn; the other way, a left
const CORNERS = [{ x: AX, z: SZ, s: 0 }, { x: -AX, z: SZ, s: W }, { x: -AX, z: -SZ, s: W + L }, { x: AX, z: -SZ, s: 2 * W + L }];
const DIRS = [[-1, 0], [0, -1], [1, 0], [0, 1]];
const wrap = (s) => ((s % ROUND) + ROUND) % ROUND, clamp = (x, a) => Math.max(-a, Math.min(a, x));

// Nearest spot on the loop: how far round it is, and how far off
export function project({ x, z }) {
	let best = null;
	for (const [px, pz, s] of [[clamp(x, AX), SZ, AX - clamp(x, AX)], [-AX, clamp(z, SZ), W + SZ - clamp(z, SZ)], [clamp(x, AX), -SZ, W + L + AX + clamp(x, AX)], [AX, clamp(z, SZ), 2 * W + L + SZ + clamp(z, SZ)]]) {
		const off = Math.hypot(x - px, z - pz); if (!best || off < best.off) best = { s: wrap(s), off };
	}
	return best;
}
const heading = (s, way) => { const i = s < W ? 0 : s < W + L ? 1 : s < 2 * W + L ? 2 : 3; return { x: DIRS[i][0] * way, z: DIRS[i][1] * way }; };

export class Route {
	constructor() { this.way = 0; this.goal = null; }
	// p: the car, f: which way it faces, to: where it's going
	// Gives: turn ('left', 'right', 'around' or null for the last stretch), distance to it, corner, and total distance left
	plan(p, f, to) {
		const me = project(p), end = project(to); if (!this.goal || Math.hypot(this.goal.x - to.x, this.goal.z - to.z) > 2) { this.goal = { x: to.x, z: to.z }; this.way = 0; }
		if (me.off > 15) return { turn: null, distance: Math.hypot(to.x - p.x, to.z - p.z), lost: true };
		const facing = (way) => { const h = heading(me.s, way); return h.x * f.x + h.z * f.z; };
		// In a junction the road you're on is whichever one you're pointing down
		const near = CORNERS.find((c) => Math.hypot(c.x - p.x, c.z - p.z) < 10);
		const cost = (way) => { const d = wrap((end.s - me.s) * way); return d + (d > 12 && !near && facing(way) < -.3 ? 34 : 0) - (this.way === way ? 14 : 0); };
		const way = this.way = cost(1) <= cost(-1) ? 1 : -1, left = wrap((end.s - me.s) * way), total = left + end.off;
		// Overshot by a little, or about to stop: just point at it
		if (left < 6 || left > ROUND - 12) return { turn: null, distance: Math.hypot(to.x - p.x, to.z - p.z), total };
		let next = null; for (const c of CORNERS) { let d = wrap((c.s - me.s) * way); if (d > ROUND - 9) d -= ROUND; const i = CORNERS.indexOf(c), out = way > 0 ? DIRS[i] : DIRS[(i + 3) % 4].map((k) => -k), into = way > 0 ? DIRS[(i + 3) % 4] : DIRS[i].map((k) => -k); if (d >= left) continue;
			// Already round it
			if (d < 9 && f.x * out[0] + f.z * out[1] > .62) continue; if (d < 0) continue; if (!next || d < next.distance) next = { distance: d, corner: c, into: { x: into[0], z: into[1] }, out: { x: out[0], z: out[1] } }; }
		if (!near && facing(way) < -.35) return { turn: 'around', distance: 0, total };
		return next ? { turn: way > 0 ? 'right' : 'left', ...next, total } : { turn: null, distance: total, total };
	}
}
// How long before a turn to make a fuss about it: about three seconds, and never less than you need to brake
export const soon = (distance, speed) => distance < 14 + speed * 2.6;
// Where the arrows go on the road, following the lane you'd be in. right: how far over that lane is
export function bend({ corner, into, out }, count = 9, lane = 4.2) {
	const side = (d) => ({ x: -d.z * lane, z: d.x * lane }), a = side(into), b = side(out), A = { x: corner.x - into.x * 19 + a.x, z: corner.z - into.z * 19 + a.z }, B = { x: corner.x + a.x + b.x, z: corner.z + a.z + b.z }, C = { x: corner.x + out.x * 17 + b.x, z: corner.z + out.z * 17 + b.z };
	return Array.from({ length: count }, (_, i) => { const t = i / (count - 1), u = 1 - t, dx = 2 * u * (B.x - A.x) + 2 * t * (C.x - B.x), dz = 2 * u * (B.z - A.z) + 2 * t * (C.z - B.z); return { x: u * u * A.x + 2 * u * t * B.x + t * t * C.x, z: u * u * A.z + 2 * u * t * B.z + t * t * C.z, yaw: Math.atan2(dx, dz) }; });
}
