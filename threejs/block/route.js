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
const ENDS = 40, axis = (a, b) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z); return l < .5 ? null : { x: x / l, z: z / l }; }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Every stretch of road: the four sides, and the eight ends that carry on past a junction. at: which corners it touches
const ROADS = [...CORNERS.map((c, i) => ({ a: c, b: CORNERS[(i + 1) % 4], at: [i, (i + 1) % 4] })), ...CORNERS.flatMap((c, i) => [{ a: c, b: { x: c.x + Math.sign(c.x) * ENDS, z: c.z }, at: [i] }, { a: c, b: { x: c.x, z: c.z + Math.sign(c.z) * ENDS }, at: [i] }])];
function onRoad(p) {
	let best = null; for (const r of ROADS) { const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, t = Math.max(0, Math.min(1, ((p.x - r.a.x) * dx + (p.z - r.a.z) * dz) / (dx * dx + dz * dz))), q = { x: r.a.x + dx * t, z: r.a.z + dz * t }, off = far(p, q); if (!best || off < best.off - .01) best = { q, off, road: r }; }
	return best;
}
// What the signs on the corner say. Going this way from here, which road are you on?
export const street = ({ x, z }) => Math.abs(Math.abs(x) - AX) < Math.abs(Math.abs(z) - SZ) ? x > 0 ? 'PALM AVENUE' : 'HARBOUR AVENUE' : z > 0 ? 'THIRD STREET' : 'NINTH STREET';

export class Route {
	constructor() { this.way = 0; this.goal = null; }
	// p: the car, f: which way it faces, to: where it's going
	// Gives: turn ('left', 'right', 'around' or null for the last stretch), distance to it, corner, and total distance left.
	// Every turn is worked out from the road you arrive on, so it's right whichever road that is
	plan(p, f, to) {
		if (!this.goal || far(this.goal, to) > 2) { this.goal = { x: to.x, z: to.z }; this.way = 0; }
		const me = onRoad(p), end = onRoad(to), crow = far(p, to);
		if (me.off > 15) return { turn: null, distance: crow, lost: true };
		// In a junction the road you're on is whichever one you're pointing down
		const near = CORNERS.findIndex((c) => far(c, p) < 9), S = near < 0 ? me.q : CORNERS[near], from = near < 0 ? me.road.at : [near], dot = (d) => d.x * f.x + d.z * f.z, ways = [];
		if (near < 0 ? me.road === end.road : end.road.at.includes(near)) ways.push([0, [S, end.q]]);
		for (const first of from) for (const way of [1, -1]) for (let n = 0; n < 4; n++) { const k = (first + way * n + 8) % 4, path = [S]; for (let i = 0; i <= n; i++) path.push(CORNERS[(first + way * i + 8) % 4]); if (end.road.at.includes(k)) { ways.push([way, [...path, end.q]]); break; } }
		let best = null; for (const [way, raw] of ways) {
			const path = raw.filter((q, i) => !i || far(q, raw[i - 1]) > .5), dirs = path.slice(1).map((q, i) => axis(path[i], q)); let total = 0; for (let i = 1; i < path.length; i++) total += far(path[i], path[i - 1]);
			// Doubling back at a corner isn't a way to go
			if (dirs.some((d, i) => i && d.x * dirs[i - 1].x + d.z * dirs[i - 1].z < -.5)) continue;
			const back = dirs.length && total > 12 && dot(dirs[0]) < (near < 0 ? -.35 : -.62), cost = total + (back ? 34 : 0) - (way && this.way === way ? 14 : 0); if (!best || cost < best.cost) best = { way, path, dirs, total, back, cost };
		}
		if (!best || crow < 9) return { turn: null, distance: crow, total: crow };
		if (best.way) this.way = best.way; const { path, dirs } = best, total = best.total + end.off;
		if (best.back) return { turn: 'around', distance: 0, total };
		const sharp = (into, out, corner, distance) => ({ turn: out.x * -into.z + out.z * into.x > 0 ? 'right' : 'left', distance, corner, into, out, total });
		// Still to make this one
		if (near >= 0 && dirs.length && dot(dirs[0]) < .62) { const d = dirs[0], into = Math.abs(d.x) > .5 ? { x: 0, z: Math.sign(f.z) || 1 } : { x: Math.sign(f.x) || 1, z: 0 }; return sharp(into, d, CORNERS[near], far(p, S)); }
		let along = near < 0 ? 0 : -far(p, S); for (let i = 1; i < dirs.length; i++) { along += far(path[i], path[i - 1]); if (dirs[i].x * dirs[i - 1].x + dirs[i].z * dirs[i - 1].z < .5) return sharp(dirs[i - 1], dirs[i], path[i], Math.max(0, along)); }
		return { turn: null, distance: crow, total };
	}
}
// How long before a turn to make a fuss about it: about three seconds, and never less than you need to brake
export const soon = (distance, speed) => distance < 14 + speed * 2.6;
// Where the arrows go on the road, following the lane you'd be in. right: how far over that lane is
export function bend({ corner, into, out }, count = 9, lane = 4.2) {
	const side = (d) => ({ x: -d.z * lane, z: d.x * lane }), a = side(into), b = side(out), A = { x: corner.x - into.x * 19 + a.x, z: corner.z - into.z * 19 + a.z }, B = { x: corner.x + a.x + b.x, z: corner.z + a.z + b.z }, C = { x: corner.x + out.x * 17 + b.x, z: corner.z + out.z * 17 + b.z };
	return Array.from({ length: count }, (_, i) => { const t = i / (count - 1), u = 1 - t, dx = 2 * u * (B.x - A.x) + 2 * t * (C.x - B.x), dz = 2 * u * (B.z - A.z) + 2 * t * (C.z - B.z); return { x: u * u * A.x + 2 * u * t * B.x + t * t * C.x, z: u * u * A.z + 2 * u * t * B.z + t * t * C.z, yaw: Math.atan2(dx, dz) }; });
}
