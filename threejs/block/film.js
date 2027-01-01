// The whole run, kept small. Very little changes from one frame to the next, so each one only stores what moved, with a complete one every
// couple of seconds to start from. Two minutes of chaos fits where ten seconds used to. No three.js in here, so the tests can run it.
const EVERY = 48, SMALL = 4e-4;
export class Film {
	constructor(width, limit = 110e6) { this.width = width; this.limit = limit; this.last = new Float32Array(width); this.at = new Uint32Array(width); this.Index = width > 65535 ? Uint32Array : Uint16Array; this.reset(); }
	reset() { this.frames = []; this.bytes = 0; this.last.fill(0); }
	get start() { return this.frames[0]?.time ?? 0; }
	get end() { return this.frames.at(-1)?.time ?? 0; }
	add(data, time) {
		const { last, at } = this, whole = this.frames.length % EVERY === 0; let n = 0;
		for (let i = 0; i < data.length; i++) { const v = data[i], d = v - last[i]; if (whole ? v !== 0 : d > SMALL || d < -SMALL) { at[n++] = i; } if (whole || d > SMALL || d < -SMALL) last[i] = v; }
		const idx = new this.Index(n), val = new Float32Array(n); for (let k = 0; k < n; k++) { idx[k] = at[k]; val[k] = data[at[k]]; }
		this.frames.push({ time, whole, idx, val }); this.bytes += n * (4 + idx.BYTES_PER_ELEMENT);
	}
	// Out of room: lose the dullest two seconds, by how far they are from anything worth seeing
	trim(times) {
		while (this.bytes > this.limit && this.frames.length > EVERY * 3) {
			let worst = -1, most = -1; for (let i = 0; i + EVERY < this.frames.length - EVERY; i += EVERY) { const mid = this.frames[i + EVERY / 2].time, far = Math.min(1e6, ...times.map((t) => Math.abs(t - mid))); if (far > most) { most = far; worst = i; } }
			if (worst < 0) return; for (const f of this.frames.splice(worst, EVERY)) this.bytes -= f.val.length * (4 + f.idx.BYTES_PER_ELEMENT);
		}
	}
	find(time) { let a = 0, b = this.frames.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (this.frames[m].time <= time) a = m; else b = m - 1; } return a; }
	// Fills in one whole frame, carrying on from whatever's in it already if that's quicker
	load(out, index) {
		const key = index - index % EVERY; let from = out.film === this && out.index <= index && out.index >= key ? out.index + 1 : key;
		for (let i = from; i <= index; i++) { const f = this.frames[i]; if (f.whole) out.data.fill(0); for (let k = 0; k < f.idx.length; k++) out.data[f.idx[k]] = f.val[k]; }
		out.index = index; out.film = this; out.time = this.frames[index].time; return out;
	}
	// The two frames either side of a moment, and how far between them it is
	read(time, a, b) { const i = Math.min(this.find(time), this.frames.length - 2); this.load(a, i); this.load(b, i + 1); return Math.min(1, Math.max(0, (time - a.time) / (b.time - a.time || 1))); }
}
