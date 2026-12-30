// Breaks a panel into pieces around the point it was hit. No drawing and no physics here, so the tests can run it without a browser.
// A panel is a pile of boxes sharing one flat face: u runs along it, v goes up it, w goes through it.
// three-pinata does this for any shape, but took about 40 ms a slab. These are only ever boxes, which clip in well under 1 ms.

// The part of a convex polygon where a*u + b*v <= c. tag remembers which neighbour made the new edge.
export function clip(poly, a, b, c, tag = -1) {
	const out = [];
	for (let i = 0; i < poly.length; i++) {
		const p = poly[i], q = poly[(i + 1) % poly.length], dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c;
		if (dp <= 0) out.push(dp === 0 && dq > 0 ? [p[0], p[1], tag] : p);
		if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
			const t = dp / (dp - dq), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
			m[2] = dp < 0 ? tag : p[2]; out.push(m);
		}
	}
	return out;
}
export const rect = (u0, u1, v0, v1) => [[u0, v0, -1], [u1, v0, -1], [u1, v1, -1], [u0, v1, -1]];
export function area(poly) { let s = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; }

// Where the cracks start. Small pieces near the hit, bigger ones further out
export function seeds(kind, L, H, hit, rnd) {
	const out = [], put = (u, v) => { if (u > 0 && u < L && v > 0 && v < H) out.push([u, v]); };
	if (kind === 'shutter') {   // Rolled steel comes apart along its slats
		for (let v = .2, row = 0; v < H; v += .4, row++) for (let u = row % 2 ? .5 : 1; u < L; u += 1.5) put(u + (rnd() - .5) * .5, v);
		return out;
	}
	const glass = kind === 'glass', rings = glass ? [.16, .4, .74, 1.15, 1.7] : [.34, .82, 1.35], step = glass ? .62 : .72;
	put(hit.u, hit.v);
	for (const [n, r] of rings.entries()) {
		const count = glass ? 6 + n * 2 : 5 + n * 4, turn = rnd() * 7;
		for (let i = 0; i < count; i++) { const a = turn + (i + (rnd() - .5) * .6) / count * Math.PI * 2, k = r * (.85 + rnd() * .3); put(hit.u + Math.cos(a) * k, hit.v + Math.sin(a) * k); }
	}
	const far = rings.at(-1) + step * .7;
	for (let v = step / 2; v < H; v += step) for (let u = step / 2; u < L; u += step) if (Math.hypot(u - hit.u, v - hit.v) > far) put(u + (rnd() - .5) * step * .8, v + (rnd() - .5) * step * .8);
	return out;
}
export function cells(points, L, H) {
	return points.map(([u, v], i) => {
		let poly = rect(0, L, 0, H);
		for (let j = 0; j < points.length && poly.length; j++) {
			if (j === i) continue; const [x, y] = points[j], a = x - u, b = y - v; if (a * a + b * b > 36) continue;
			poly = clip(poly, a, b, (x * x + y * y - u * u - v * v) / 2, j);
		}
		return { i, u, v, poly, next: [...new Set(poly.map((p) => p[2]).filter((t) => t >= 0))], state: 'up' };
	}).filter((c) => c.poly.length > 2 && area(c.poly) > 1e-4);
}

// How wide a gap something needs to get through: it might be going in at an angle, or sideways
export function gap(across, through, slip = 0, half = .9, length = 2.15) {
	const speed = Math.hypot(across, through) || 1, square = Math.max(.5, Math.abs(through) / speed);
	return Math.min(2.6, Math.max(1.2, (half * Math.abs(Math.cos(slip)) + length * Math.abs(Math.sin(slip))) / square + .35));
}

// What's still standing along the wall, and which pieces have nothing left to hold them up.
export class Standing {
	constructor(cells, L) { this.cells = cells; this.byId = new Map(cells.map((c) => [c.i, c])); this.spans = [[0, L]]; }
	breach(u, half, top) {
		const gone = [];
		const low = (c) => Math.min(...c.poly.map((p) => p[1]));
		for (const c of this.cells) if (c.state === 'up') {
			const x = (c.u - u) / half, y = Math.max(0, c.v - top * .45) / (top * .55);
			// Anything that would be in the way at bumper height goes, however the cracks fell
			if (x * x + y * y < 1 || (low(c) < 1.5 && c.poly.some((p) => Math.abs(p[0] - u) < half * .86) && c.v < top)) { c.state = 'hit'; gone.push(c); }
		}
		const spans = [];
		for (const [a, b] of this.spans) for (const [x, y] of [[a, Math.min(b, u - half)], [Math.max(a, u + half), b]]) if (y - x > .8) spans.push([x, y]);
		this.spans = spans;
		// A sliver left at the end wouldn't hold itself up
		for (const c of this.cells) if (c.state === 'up' && low(c) < .3 && !spans.some(([a, b]) => c.u > a - .25 && c.u < b + .25)) { c.state = 'hit'; gone.push(c); }
		return gone;
	}
	// Pieces hang on for a moment, and the ones furthest from any support let go first
	unsupported(reach = .75) {
		const far = new Map(), queue = [];
		for (const c of this.cells) if (c.state === 'up' && Math.min(...c.poly.map((p) => p[1])) < .25) { far.set(c.i, 0); queue.push(c); }
		while (queue.length) {
			queue.sort((a, b) => far.get(b.i) - far.get(a.i)); const c = queue.pop();
			for (const j of c.next) { const n = this.byId.get(j); if (!n || n.state !== 'up') continue; const d = far.get(c.i) + Math.max(0, Math.abs(n.u - c.u) - Math.max(0, n.v - c.v) * .6) + Math.max(0, c.v - n.v) * .5; if (d < (far.get(j) ?? 1e9)) { far.set(j, d); if (!queue.includes(n)) queue.push(n); } }
		}
		return this.cells.filter((c) => c.state === 'up' && (far.get(c.i) ?? 9) > reach).map((c) => ({ c, delay: .16 + Math.min(.5, .35 / Math.max(.4, (far.get(c.i) ?? 9) - reach)) }));
	}
}

// The boxes a cell owns. Small ones stay whole, so bricks break along the mortar and bottles stay bottles.
export function share(boxes, cells) {
	const own = new Map(cells.map((c) => [c.i, []]));
	for (const b of boxes) {
		const w = b.u1 - b.u0, h = b.v1 - b.v0, u = (b.u0 + b.u1) / 2, v = (b.v0 + b.v1) / 2;
		if (w < .95 && h < .5) {
			let best = cells[0], d = 1e9; for (const c of cells) { const q = (c.u - u) ** 2 + (c.v - v) ** 2; if (q < d) { d = q; best = c; } }
			own.get(best.i).push({ b, poly: rect(b.u0, b.u1, b.v0, b.v1) }); continue;
		}
		for (const c of cells) {
			if (c.poly.every((p) => p[0] <= b.u0) || c.poly.every((p) => p[0] >= b.u1) || c.poly.every((p) => p[1] <= b.v0) || c.poly.every((p) => p[1] >= b.v1)) continue;
			let p = c.poly.map((q) => [q[0], q[1], 1]); p = clip(p, -1, 0, -b.u0, 0); p = clip(p, 1, 0, b.u1, 0); p = clip(p, 0, -1, -b.v0, 0); p = clip(p, 0, 1, b.v1, 0);
			if (p.length > 2 && area(p) > 1e-4) own.get(c.i).push({ b, poly: p, cut: true });
		}
	}
	return own;
}
