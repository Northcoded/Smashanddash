// What somebody's mouth is doing partway through a line, worked out from the recording itself. It works with any voice.

// The best place to get stuck between two times: somewhere loud that repeats itself, which is what a vowel is. Finds how long one buzz of it lasts
export function vowel(buffer, from, to) {
	const x = buffer.getChannelData(0), fs = buffer.sampleRate, n = Math.round(.018 * fs), lo = Math.round(fs / 420), hi = Math.round(fs / 75), hop = Math.max(1, Math.round(fs / 12000)); let best = null, top = 0;
	for (let i = Math.round(from * fs); i + n + hi < Math.min(x.length, to * fs + n); i += Math.round(.012 * fs)) {
		let e = 0; for (let k = 0; k < n; k += hop) e += x[i + k] ** 2; if (e * hop / n < 4e-4) continue; let most = 0, lag = 0;
		const alike = (l) => { let c = 0, q = 0; for (let k = 0; k < n; k += hop) { c += x[i + k] * x[i + k + l]; q += x[i + k + l] ** 2; } return c / (Math.sqrt(e * q) + 1e-9); };
		for (let l = lo; l < hi; l += hop) { const c = alike(l); if (c > most + .015) { most = c; lag = l; } } if (most < .6) continue;
		for (let l = lag - hop, b = lag; l <= b + hop; l++) { const c = alike(l); if (c > most) { most = c; lag = l; } }
		const score = most * Math.sqrt(e) * (1 - .4 * (i / fs - from) / Math.max(.01, to - from)); if (most > .72 && score > top) { top = score; best = { at: i / fs, period: lag }; }
	}
	return best;
}
// That vowel for as long as you like: a few buzzes at a time, never quite the same few, joined where they match
export function stretch(x, at, period, length) {
	const y = new Float32Array(length), join = period; let o = 0, step = 0;
	while (o < length) {
		const buzzes = 4 + step * 3 % 4, from = at + step * 5 % 3 * period, n = buzzes * period;
		for (let k = 0; k < n + join && o + k < length; k++) { const s = x[from + k] ?? 0, w = k < join ? (o ? k / join : 1) : k >= n ? 1 - (k - n) / join : 1; y[o + k] += s * w; }
		o += n; step++;
	}
	return y;
}
// Which letter somebody's on this far through a line. Vowels take longer to say, and full stops longer still
export function lettersIn(text, u) {
	const w = [...text].map((c, i) => /[aeiouy]/i.test(c) ? 1.7 : /[.?!]/.test(c) && i < text.length - 1 ? 6 : c === ',' ? 3 : c === ' ' ? .5 : /[a-z0-9]/i.test(c) ? 1 : .2); let left = u * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (left -= w[i]) > 0) i++; return i;
}
