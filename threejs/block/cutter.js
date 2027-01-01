// The editor. Takes everything that happened in a run and cuts it into a film: tear through the dull bits from the helicopter, slam into
// slow motion for each bit of chaos, and save the big treatment for the best one. Only times and choices in here, so the tests can run it.
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// What it costs the city, by what you did
export const COST = { cop: 38000, wall: 14500, blast: 61000, shop: 8200, crash: 2400, bits: 350, person: 1900, gore: 22000, eject: 600, slip: 250 };
// Things that happen together are one moment, named after the best of them
export function moments(marks, apart = 1.25) {
	const out = []; for (const m of [...marks].sort((a, b) => a.time - b.time)) { const g = out.at(-1); if (g && m.time - g.last < apart && m.time - g.first < 2.6) { g.all.push(m); g.last = m.time; if (m.score > g.top.score) g.top = m; } else out.push({ first: m.time, last: m.time, top: m, all: [m] }); }
	for (const g of out) g.score = g.top.score + Math.min(8, .3 * (g.all.reduce((n, m) => n + m.score, 0) - g.top.score));
	return out;
}
export const rate = (s, time) => { if (!s.slow) return s.rate; const b = time - s.mark.time; return s.rate + (s.slow - s.rate) * smooth(b, -.3, -.06) * (1 - smooth(b, s.ease ?? .45, (s.ease ?? .45) + .45)); };
export function length(s) { let n = 0; for (let t = s.from; t < s.to; n++) t += rate(s, t) / 60; return n / 60; }
const ANGLES = ['wait', 'side', 'low', 'cop', 'wait', 'low'];
// budget: seconds of chaos, on top of the getting from one to the next
export function cut(marks, start, end, budget = Math.min(30, Math.max(14, (end - start) * .5))) {
	const all = moments(marks.filter((m) => m.time > start + .3 && m.time < end - .2)).filter((g) => g.score >= 5), best = all.reduce((a, b) => !a || b.score > a.score ? b : a, null), keep = new Set(best && [best]); let spent = best ? 8 : 0;
	for (const g of [...all].sort((a, b) => b.score - a.score)) { const c = g.score >= 13 ? 3.2 : 2.2, must = g.all.some((m) => m.kind === 'cop' || m.kind === 'eject' || m.kind === 'blast' || m.kind === 'gore'); if (keep.has(g) || keep.size >= 12 || spent + c > (must ? 36 : budget)) continue; keep.add(g); spent += c; }
	const shots = []; let now = start, turn = 0;
	const add = (s) => { s.from = Math.max(start, s.from); s.to = Math.min(end, s.to); if (s.to - s.from > .08) shots.push(s); };
	// Everything in between, the whole way, just very quickly
	const skip = (to) => { const gap = to - now; if (gap > .5) { const secs = Math.min(1.5, Math.max(.45, gap / 13)); add({ from: now, to, rate: gap / secs, view: 'air', fast: true }); } };
	add({ from: start, to: start + 1.3, rate: 1, view: 'open' }); now = start + 1.3;
	const list = all.filter((g) => keep.has(g));
	list.forEach((g, i) => {
		const fire = g.all.some((x) => x.kind === 'blast'), m = g.top, t = m.time, next = list[i + 1]?.top.time ?? end, thrown = m.actor >= 0, big = g === best, room = Math.max(.5, next - t - .75), label = m.label, more = g.all.length;
		const lead = big ? 1.5 : g.score >= 13 ? .95 : .7, from = Math.max(now, t - lead); skip(from);
		if (big) {
			add({ from, to: t + .8, rate: 1, slow: .5, view: 'wait', mark: m, label });
			add({ from: t - .32, to: t + .75, rate: .34, view: fire ? 'wait' : 'low', mark: m, label: 'AGAIN. SLOWER', again: true, fire });
			const on = Math.min(room, 2.9); if (on > .85) add({ from: t + .75, to: t + on, rate: .75, view: thrown ? 'track' : 'round', mark: m, label });
			now = t + Math.max(.8, on);
		} else if (g.score >= 13) {
			add({ from, to: t + .62, rate: 1, slow: .36, view: fire ? 'wait' : ANGLES[turn++ % ANGLES.length], mark: m, label }); const on = Math.min(room, 1.75); if (on > .75) add({ from: t + .62, to: t + on, rate: .85, view: thrown ? 'track' : 'round', mark: m, label }); now = t + Math.max(.62, on);
		} else { const on = Math.min(room, .95); add({ from, to: t + on, rate: 1, slow: .5, ease: .3, view: ANGLES[turn++ % ANGLES.length], mark: m, label }); now = t + on; }
		shots.at(-1).more = more;
	});
	skip(end - 1); add({ from: Math.max(now, end - 1), to: end, rate: .9, view: 'round', last: true }); if (!shots.at(-1).last) shots.at(-1).last = true;
	return shots;
}
// What it all came to
export function tally(marks, time = Infinity) {
	const seen = marks.filter((m) => m.time <= time), n = (k) => seen.filter((m) => m.kind === k).length;
	return { cost: seen.reduce((a, m) => a + (COST[m.kind] ?? 0), 0), cops: n('cop'), people: n('person'), walls: n('wall'), mess: n('gore'), out: n('eject') + n('slip') };
}
const some = (n, one, many) => n ? `${n} ${n === 1 ? one : many}` : '';
export const bill = (t) => [some(t.cops, 'COP THROUGH THE WINDSCREEN', 'COPS THROUGH THE WINDSCREEN'), some(t.out, 'OF YOURS TOO', 'OF YOURS TOO'), some(t.people, 'PEDESTRIAN UPSET', 'PEDESTRIANS UPSET'), some(t.walls, 'WALL REMOVED', 'WALLS REMOVED'), some(t.mess, 'SERIOUS MESS', 'SERIOUS MESSES'), `$${t.cost.toLocaleString('en-US')} IN DAMAGE`].filter(Boolean);
