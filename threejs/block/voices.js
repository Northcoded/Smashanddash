// Everybody on the street talks nonsense, with the odd word you'd recognise. No recordings: a buzz for the vocal cords,
// three resonances for the mouth and some hiss for the consonants, moved about fast enough to sound like a language.
import * as THREE from 'three';

// Mouth shapes: the three resonances of each vowel, in hertz
const VOWEL = { a: [690, 1660, 2490], aa: [760, 1120, 2450], e: [530, 1840, 2480], i: [400, 1990, 2550], ih: [345, 2120, 2680], ee: [280, 2280, 3000], o: [570, 860, 2410], oo: [310, 870, 2250], u: [640, 1190, 2390], er: [490, 1350, 1690] };
// Consonants: [kind, length, resonances or pitch of the hiss]
const SOUND = {
	b: ['stop', .05, [250, 800, 2300]], d: ['stop', .045, [250, 1750, 2600]], g: ['stop', .05, [250, 2100, 2400]], p: ['pop', .055, 1000], t: ['pop', .05, 4200], k: ['pop', .055, 1700],
	m: ['hum', .075, [260, 1000, 2200]], n: ['hum', .065, [260, 1600, 2600]], l: ['glide', .06, [370, 1250, 2800]], r: ['glide', .065, [340, 1080, 1550]], w: ['glide', .06, [300, 680, 2250]],
	s: ['hiss', .09, 6200], z: ['buzz', .08, 5600], sh: ['hiss', .11, 2700], f: ['hiss', .09, 3000], h: ['hiss', .05, 1500],
};
// How loud and how sharp each hiss is: 'f' is a soft breath, 'sh' is a jet
const JET = { f: [.12, .7], sh: [1.25, 1.6], s: [1, 2.2], z: [.8, 2.2], h: [.7, 1.2], k: [2.2, 2.4], t: [1.1, 1.0], p: [.7, .6] };
// Where the mouth is heading as a vowel closes on the next sound. This is most of how you tell 'fuck' from 'shut'
const CLOSE = { k: (v) => [v[0] * .72, v[1] < 1500 ? v[1] * 1.22 : v[1] * 1.08, v[1] < 1500 ? v[1] * 1.55 : v[2] * .96], g: (v) => CLOSE.k(v), t: (v) => [v[0] * .78, v[1] * .6 + 720, 2750], d: (v) => CLOSE.t(v), s: (v) => CLOSE.t(v), z: (v) => CLOSE.t(v), n: (v) => CLOSE.t(v), p: (v) => [v[0] * .7, v[1] * .82, v[2] * .9], b: (v) => CLOSE.p(v), m: (v) => CLOSE.p(v), l: (v) => [v[0] * .8, 900, 2700] };
export const TUNE = { SOUND, JET };
// Words with a history. Each is [how it's written, how it's said]
const RUDE = [['SHIT', 'sh i t'], ['BOLLOCKS', 'b o l u k s'], ['ARSE', 'aa s'], ['DAMN', 'd a m'], ['BUGGER', 'b u g er'], ['BASTARD', 'b aa s t er d'], ['CRAP', 'k r a p'], ['BLOODY', 'b l u d ee'], ['PISS', 'p i s'], ['HELL', 'h e l']];
const MILD = [['FLIP', 'f l i p'], ['BOTHER', 'b o z er'], ['FIDDLESTICKS', 'f i d l s t i k s'], ['BLIMEY', 'b l aa m ee'], ['CRUMBS', 'k r u m z'], ['PANTS', 'p a n t s'], ['SUGAR', 'sh oo g er'], ['KNICKERS', 'n i k er z']];
const START = ['b', 'd', 'g', 'p', 'w', 'z', 'f', 'sh', 'n', 'm', 'h', 'b l', 'f l', 'g l', 's n', 'k r', 'g r', 's p', 's k w'], MIDDLE = ['b', 'd', 'g', 'z', 'b l', 'm b', 'n g', 'f', 'p', 'r', 'n k'], END = ['b', 'p', 'k', 'n k', 'n', 'z', 'm', 'r b', 'r t', ''], INNER = ['a', 'aa', 'e', 'i', 'o', 'oo', 'u'], LAST = [['a', 'a'], ['er', 'er'], ['o', 'o'], ['ee', 'y'], ['oo', 'oo']];
const pick = (l) => l[Math.floor(Math.random() * l.length)], spell = (s) => s.replace(/k w/g, 'qu').replace(/aa/g, 'a').replace(/ /g, '');
const COARSE = /shit|f[aeiou]c?k|boloc?k|arse|damn?|buger|basta?rd|crap|krap|blod|blud|pis|hel|bitch|bitsh|wank|cunt|tit|dic?k|coc?k/;
// Shuffled syllables sooner or later spell something that isn't funny. Compared with double letters squashed, as written and as said
const NEVER = /nib|n[aeiou]g|honk[yi]|[kc]rip|bud[ao]|gok|spok|spi[kc]|wop|wog|dag[oe]|fag|pof|nip|spaz|paki?|gip|gimp|mong|kon|kik|ped[oe]|naz|rape|dike|hom[oa]|trani|chink|hun|heb|shen[yi]|gola|gol[iy]|sambo|zip|tard|yid|abo|bon?g[ao]|wetb|gas|jap/;
const squash = (t) => t.toLowerCase().replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
const fine = (...t) => t.every((q) => !NEVER.test(squash(q)));
// One made-up word, written and said
function nonsense(long = Math.random() < .6) { for (;;) { const w = invent(long); if (fine(...w)) return w; } }
function invent(long) {
	const a = pick(START), v = pick(INNER);
	if (!long) { const e = pick(END); return [spell(`${a}${v}${e}`).toUpperCase(), `${a} ${v} ${e}`]; }
	const m = pick(MIDDLE), [v2, w2] = pick(LAST), dbl = m.length === 1 && 'bdgpz'.includes(m) ? m : '';
	return [(spell(a + v) + dbl + spell(m) + w2).toUpperCase(), `${a} ${v} ${m} ${v2}`];
}
// How a line goes, for each occasion. Words can run together, so the whole line is checked too
export function line(what, clean) { for (;;) { const l = compose(what, clean); const said = l.words.map((w) => w.say.join('')).join(''); if (fine(l.text, said) && !(clean && COARSE.test(squash(l.text) + ' ' + squash(said)))) return l; } }
// Real ones, dragged out for as long as they're in the air. [spoken first, start, the bit that stretches, end, how it's said: start | stretched | end]
const DRAG = [
	[[['AH', 'aa']], 'SH', 'I', 'T', 'sh|ih|t'], [[['OH', 'o oo']], 'D', 'A', 'MN', 'd|a|m'], [[], 'FFFF', 'A', 'CK', 'f|a|k'], [[], 'FFFF', 'A', 'CK', 'f|a|k'], [[['OH', 'o oo']], 'F', 'U', 'CK', 'f|u|k'], [[], 'SH', 'I', 'T', 'sh|ih|t'],
	[[['HOLY', 'h o l ee']], 'SH', 'I', 'T', 'sh|ih|t'], [[['WHAT', 'w o t'], ['THE', 'd er']], 'F', 'A', 'CK', 'f|a|k'], [[['SON', 's u n'], ['OF A', 'u v er']], 'B', 'I', 'TCH', 'b|i|t sh'], [[['OH', 'o oo'], ['BOLL', 'b o l']], '', 'O', 'CKS', '|u|k s'], [[['AW', 'o']], 'H', 'E', 'LL', 'h|e|l'], [[['BLOODY', 'b l u d ee']], 'H', 'E', 'LL', 'h|e|l'],
];
const NICE = [[[['AH', 'aa']], 'SH', 'OO', 'GAR', 'sh|oo|g er'], [[['OH', 'o oo']], 'CR', 'U', 'MBS', 'k r|u|m z'], [[], 'FFFFL', 'I', 'P', 'f l|i|p'], [[['HOLY', 'h o l ee']], 'M', 'O', 'LY', 'm|o|l ee'], [[['OH', 'o oo']], 'P', 'A', 'NTS', 'p|a|n t s'], [[], 'BL', 'I', 'MEY', 'b l|aa|m ee']];
// Quick ones, for when there's no time
const QUICK = [[['SHIT', 'sh i t']], [['OH', 'o'], ['SHIT', 'sh i t']], [['OH', 'o oo'], ['DAMN', 'd a m']], [['FUCK', 'f u k']], [['WHAT THE', 'w o t d er'], ['FUCK', 'f u k']], [['SHIT', 'sh i t'], ['SHIT', 'sh i t'], ['SHIT', 'sh i t']]];
const TIDY = [[['CRIKEY', 'k r aa k ee']], [['OH', 'o'], ['CRUMBS', 'k r u m z']], [['YIKES', 'ee aa k s']], [['WHOA', 'w o er']]];
const PIECE = ([text, say]) => [text, say, 1];
// After the fall, the performance. Same shapes as above: plain ones, or one with a stretch in it
const SHOW = {
	tada: [[[['TA', 't aa']], 'D', 'A', '', 'd|aa|'], [[["I'M", 'aa m']], 'F', 'I', 'NE', 'f|aa|ee n'], [['NAILED', 'n e l d'], ['IT', 'i t']]],
	cool: [[['MEANT', 'm e n t'], ['THAT', 'd a t']], [[], 'SM', 'O', 'OTH', 's m|oo|z'], [['NOBODY', 'n o b o d ee'], ['SAW', 's o'], ['THAT', 'd a t']], [[["I'M", 'aa m']], 'F', 'I', 'NE', 'f|aa|ee n']],
	bow: [[['THANK YOU', 'f a n k oo'], ['THANK YOU', 'f a n k oo']], [['SAME TIME', 's e m t aa m'], ['TOMORROW', 't u m o r o']]],
	jelly: [[[["I'M", 'aa m'], ['O', 'o']], '-K', 'A', 'Y', 'k|e|ee'], [[], 'W', 'O', 'AH', 'w|o|a'], [['WHERE', 'w e r'], ['ARE MY', 'aa m aa'], ['LEGS', 'l e g z']]],
	faint: [[['NOPE', 'n o p']], [[], 'N', 'O', '', 'n|o|'], [['SHIT', 'sh i t']], [['OH', 'o'], ['BUGGER', 'b u g er']]],
};
// The big one. Each part: start, stretch, end, how it's said, seconds of stretch
const EPIC = [
	[['AA', 'A', 'H', '|aa|h', .55], ['F', 'U', 'CK', 'f|u|k', .85], ['SH', 'I', 'T', 'sh|ih|t', .75], ['F', 'U', 'CK', 'f|u|k', 0]],
	[['O', 'O', 'H', '|o|h', .45], ['SH', 'I', 'T', 'sh|ih|t', .95], ['F', 'A', 'CK', 'f|a|k', .75], ['SH', 'I', 'T', 'sh|ih|t', 0]],
	[['N', 'O', '', 'n|o|', .55], ['F', 'A', 'CK', 'f|a|k', 1.0], ['AA', 'A', 'H', '|aa|h', .6], ['D', 'A', 'MN', 'd|a|m', 0]],
], EPICLEAN = [[['N', 'O', '', 'n|o|', .7], ['CR', 'U', 'MBS', 'k r|u|m z', .8], ['AA', 'A', 'H', '|aa|h', .6], ['P', 'A', 'NTS', 'p|a|n t s', 0]]];
let before = null;
function compose(what, clean) {
	const rude = () => [...pick(clean ? MILD : RUDE), 1], w = (l) => [...nonsense(l), 0], dragged = () => { const l = clean ? NICE : DRAG; let d; do d = pick(l); while (d === before); before = d; return [...d[0].map(PIECE), ['', '', 1, d]]; };
	const show = SHOW[what] && pick(what === 'faint' && clean ? SHOW.faint.slice(0, 2) : SHOW[what]);
	const l = show ? (typeof show[1] === 'string' ? [...show[0].map(PIECE), ['', '', 1, show]] : show.map(PIECE)) : what === 'fly' ? pick([dragged, dragged, dragged, dragged, () => [w(), ...dragged()], dragged])()
		: what === 'dive' ? pick([() => pick(clean ? TIDY : QUICK).map(PIECE), () => pick(clean ? TIDY : QUICK).map(PIECE), () => [w(true), rude()]])()
		: what === 'rant' ? pick([() => [w(), w(false), rude(), w(), rude()], () => [...pick(clean ? TIDY : QUICK).map(PIECE), w(), w(), w(false), rude()], () => [w(false), rude(), w(), rude(), w()]])()
		: [w(), rude()];
	const words = l.map(([, say, strong, d]) => d ? { drag: d[4].split('|').map((q) => q.split(' ').filter(Boolean)), say: d[4].replace(/\|/g, ' ').split(' ').filter(Boolean), strong } : { say: say.split(' ').filter(Boolean), strong });
	// The stretched word gets longer on screen for as long as it's being shouted
	const at = l.findIndex((q) => q[3]), head = l.filter((q) => !q[3]).map((q) => q[0]).join(' ').replace(/(BOLL|\bO)$/, '$1\u2060'), d = at < 0 ? null : l[at][3], gap = !d || !head ? '' : head.endsWith('\u2060') ? '' : ' ';
	const grow = d && ((n, done = true) => (head + gap + d[1] + d[2].repeat(n) + (done ? d[3] + '!!' : '')).replace('\u2060', ''));
	return { text: grow ? grow(6) : head + (what === 'rant' ? '!' : '!!'), words, grow };
}

let hissing = null;
function hiss(ctx) {
	if (hissing?.sampleRate === ctx.sampleRate) return hissing;
	hissing = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hissing.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; d[i] = s / 1073741823.5 - 1; }
	return hissing;
}
// Says something. words: from line(). wail: seconds of scream on the end. voice: { pitch, mouth, pace }. Returns { end, stop(when) }
export function speak(ctx, out, t, words, { pitch = 120, mouth = 1, pace = 1, deep = 0 } = {}, wail = 0) {
	const t0 = t, cords = ctx.createOscillator(), rasp = ctx.createOscillator(), air = ctx.createBufferSource(), voice = ctx.createGain(), all = ctx.createGain(), wob = ctx.createOscillator(), wobble = ctx.createGain();
	cords.type = 'sawtooth'; rasp.type = 'square'; air.buffer = hiss(ctx); air.loop = true; wob.frequency.value = 6.2; wobble.gain.value = 0;
	const rough = ctx.createGain(); rough.gain.value = .18; voice.gain.value = 0;
	cords.connect(voice); rasp.connect(rough).connect(voice); wob.connect(wobble); wobble.connect(cords.detune); wobble.connect(rasp.detune);
	const F = [0, 1, 2].map((i) => { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = [5.5, 9, 11][i]; f.frequency.value = 500 * (i + 1); g.gain.value = [1.5, 1.5, .8][i]; voice.connect(f).connect(g).connect(all); return f; });
	const chest = ctx.createBiquadFilter(), cg = ctx.createGain(); chest.type = 'lowpass'; chest.frequency.value = 320; cg.gain.value = .22; voice.connect(chest).connect(cg).connect(all);
	const teeth = ctx.createBiquadFilter(), breath = ctx.createGain(); teeth.type = 'bandpass'; teeth.Q.value = 1.3; breath.gain.value = 0; air.connect(teeth).connect(breath).connect(all);
	all.gain.value = 1; all.connect(out);
	const shape = (at, f, tc = .014) => f.forEach((v, i) => F[i].frequency.setTargetAtTime(v * mouth, at, tc)), loud = (at, v, tc = .010) => voice.gain.setTargetAtTime(v, at, tc);
	const note = (at, hz, tc = .03) => { cords.frequency.setTargetAtTime(hz, at, tc); rasp.frequency.setTargetAtTime(hz * .5, at, tc); };
	const noise = (at, hz, v, len, s) => { const [l, q] = JET[s] ?? [1, 1.3]; v *= l; teeth.frequency.setValueAtTime(hz, at); teeth.Q.setValueAtTime(q, at); breath.gain.setTargetAtTime(v, at, .006); breath.gain.setTargetAtTime(0, at + len, .010); };
	cords.frequency.value = pitch * 1.3; rasp.frequency.value = pitch * .65;
	let first = null;
	const marks = [];
	words.forEach(({ say, strong, drag, hold }, n) => {
		marks.push(t); if (deep && hold === 0) { deep = 0; pitch *= 2.3; mouth /= .82; pace = 1.1; hold = .16; }
		if (drag) {
			const [on, [vowel], off] = drag, long = hold ?? Math.max(.35, wail); if (hold === undefined) wail = 0;
			// Ffffff...
			for (const s of on) { const [kind, , f] = SOUND[s] ?? SOUND.b; if (kind === 'hiss') { const l = s === 'h' ? .06 : deep ? .34 : .22; loud(t, 0); noise(t, f, .62, l, s); t += l; } else if (kind === 'pop') { loud(t, 0); t += .03; noise(t, f, .5, .03, s); t += .035; } else if (kind === 'stop') { loud(t, .12); shape(t, f); t += .06; noise(t - .008, f[1] * 1.3, .12, .012); } else { loud(t, .5); shape(t, f, .01); t += .09; } }
			first = t; const V = VOWEL[vowel];
			// ...aaaaaaa: up into a yell, mouth opening wider, cracking once or twice, and away down
			shape(t, V, .012); if (CLOSE[off[0]]) shape(t + long - .07, CLOSE[off[0]](V), .022); loud(t, 1.05, .015); wobble.gain.setValueAtTime(0, t); wobble.gain.linearRampToValueAtTime(95, t + Math.min(.5, long)); rough.gain.setTargetAtTime(deep ? .9 : .5, t + .1, .15);
			// Like a tape with a thumb on it
			if (deep) { wob.frequency.setValueAtTime(3.1, t); note(t, pitch * (n ? 1.5 : 2.6), .02); note(t + .08, pitch * 1.05, long * .45); t += long; } else {
			note(t, pitch * 1.7, .02); note(t + .10, pitch * 2.45, .07); const crack = t + long * (.3 + Math.random() * .25); note(crack, pitch * 3.3, .012); note(crack + .07, pitch * 2.3, .015); note(crack + .12, pitch * 1.25, long * .5); t += long; }
			wobble.gain.setTargetAtTime(0, t, .02);
			for (const s of off) { const [kind, l, f] = SOUND[s] ?? [], v = VOWEL[s]; if (v) { shape(t, v); loud(t, .6); t += .12; } else if (kind === 'pop') { loud(t, 0, .005); t += .055; noise(t, f, .75, .05, s); t += .07; } else if (kind === 'hiss' || kind === 'buzz') { loud(t, 0); noise(t, f, .5, .13, s); t += .13; } else { loud(t, .5); shape(t, f, .01); t += l * 2; } }
			return;
		}
		const last = n === words.length - 1, lift = strong ? 1.55 : 1.12 + Math.random() * .35;
		say.forEach((s, i) => {
			const v = VOWEL[s], next = say.slice(i + 1).find((q) => VOWEL[q]);
			if (v) {
				const len = (strong ? .15 : .085 + Math.random() * .04) / pace; shape(t, v); loud(t, strong ? .95 : .7);
				note(t, pitch * lift * (1.08 + Math.random() * .1)); note(t + len * .5, pitch * lift * (last && i > say.length - 3 ? .82 : .96)); if (CLOSE[say[i + 1]]) shape(t + len - .045, CLOSE[say[i + 1]](v), .016); t += len;
			} else {
				const [kind, l0, f] = SOUND[s] ?? SOUND.b, l = l0 / pace;
				if (kind === 'stop') { loud(t, .10); shape(t, f); t += l; noise(t - .008, f[1] * 1.3, .10, .012); loud(t, .5); }
				else if (kind === 'pop') { loud(t, 0); t += l * .6; noise(t, f, strong ? .55 : .38, .03, s); t += .036; }
				else if (kind === 'hum') { loud(t, .34); shape(t, f, .008); t += l; }
				else if (kind === 'glide') { loud(t, .55); shape(t, f, .010); t += l; }
				else { loud(t, kind === 'buzz' ? .28 : 0); noise(t, f * (next && s === 'h' ? VOWEL[next][1] / f : 1), strong ? .42 : .30, l * .8, s); t += l; }
			}
		});
		loud(t, last && wail ? .6 : .04, .012); t += (last ? .01 : .045) / pace;
	});
	if (wail) {
		// Aaaaaaah, up and then all the way down
		shape(t, VOWEL.aa, .03); loud(t, 1.0, .02); wobble.gain.setValueAtTime(0, t); wobble.gain.linearRampToValueAtTime(85, t + .35);
		note(t, pitch * 2.35, .05); note(t + .28, pitch * 1.05, wail * .75); shape(t + wail * .55, VOWEL.o, .25); t += wail;
	}
	loud(t, 0, .025);
	const end = t + .15; for (const n of [cords, rasp, air, wob]) { n.start(t0); n.stop(end); }
	return { end, first, marks, stop(at) { if (at >= end) return; all.gain.cancelScheduledValues(at); all.gain.setTargetAtTime(0, at, .018); for (const n of [cords, rasp, air, wob]) n.stop(at + .15); } };
}
// Hitting the ground: a grunt with the wind knocked out of it, and the thump of the body
export function thump(ctx, out, t, { pitch = 120, mouth = 1 } = {}, force = 8, grunt = true) {
	const o = ctx.createOscillator(), g = ctx.createGain(), k = Math.min(1, force / 14); o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .13); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.55 + .5 * k, t + .005); g.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(g).connect(out); o.start(t); o.stop(t + .26);
	const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), h = ctx.createGain(); n.buffer = hiss(ctx); f.type = 'lowpass'; f.frequency.value = 900; h.gain.setValueAtTime(.5 * k, t); h.gain.exponentialRampToValueAtTime(.001, t + .09); n.connect(f).connect(h).connect(out); n.start(t); n.stop(t + .1);
	if (grunt) speak(ctx, out, t + .03, [{ say: pick([['oo', 'f'], ['u', 'n', 'g'], ['oo', 'f'], ['a', 'k']]), strong: 1 }], { pitch: pitch * .72, mouth, pace: 1 });
}
const EPICVOICE = { pitch: 60, mouth: .82, pace: .55, deep: 1 };
// The slow-motion yell, with an echo, on top of a boom that keeps sinking
export function epic(ctx, out, t, words) {
	const mix = ctx.createGain(), low = ctx.createBiquadFilter(), wet = ctx.createGain(), late = ctx.createDelay(1), back = ctx.createGain(); mix.gain.value = 1.25; low.type = 'lowshelf'; low.frequency.value = 240; low.gain.value = 7;
	late.delayTime.value = .23; back.gain.value = .42; wet.gain.value = .38; mix.connect(low).connect(out); low.connect(late); late.connect(back).connect(late); late.connect(wet).connect(out);
	const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(27, t + 1.8); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(1.1, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + 2.4); o.connect(g).connect(out); o.start(t); o.stop(t + 2.5);
	const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), h = ctx.createGain(); n.buffer = hiss(ctx); n.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(90, t + 1.2); h.gain.setValueAtTime(.7, t); h.gain.exponentialRampToValueAtTime(.02, t + 1.6); h.gain.linearRampToValueAtTime(0, t + 2.6); n.connect(f).connect(h).connect(out); n.start(t); n.stop(t + 2.7);
	return speak(ctx, mix, t + .06, words, EPICVOICE);
}
export function boing(ctx, out, t) {
	const o = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(420, t + .32); m.frequency.setValueAtTime(34, t); m.frequency.linearRampToValueAtTime(14, t + .5); mg.gain.value = 70; m.connect(mg).connect(o.frequency);
	g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.55, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .55); o.connect(g).connect(out); o.start(t); m.start(t); o.stop(t + .6); m.stop(t + .6);
}

// Who's shouting at the moment, and the words over their heads
export class Voices {
	constructor() {
		this.mode = 'on'; this.live = []; this.log = null;
		this.box = document.createElement('div'); this.box.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:4';
		document.body.append(this.box);
		const s = document.createElement('style'); s.textContent = '@keyframes yell{0%{transform:translate(-50%,-50%) scale(.2) rotate(-9deg)}55%{transform:translate(-50%,-50%) scale(1.25) rotate(4deg)}100%{transform:translate(-50%,-50%) scale(1) rotate(-2deg)}}.yell{position:absolute;font:900 20px/1 system-ui,Arial,sans-serif;color:#fff;white-space:nowrap;letter-spacing:.02em;text-shadow:0 0 2px #000,0 2px 0 #000,0 0 7px rgba(0,0,0,.75);animation:yell .22s ease-out both;transition:opacity .25s}';
		document.head.append(s);
	}
	// Browsers stay silent until somebody presses something
	unlock() { if (this.mode === 'off') return; if (!this.ctx) { const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return; this.ctx = new C(); const c = this.ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; this.out = this.ctx.createGain(); this.out.gain.value = .55; this.out.connect(c).connect(this.ctx.destination); } if (this.ctx.state === 'suspended') this.ctx.resume(); }
	next() { this.mode = { on: 'clean', clean: 'off', off: 'on' }[this.mode]; if (this.mode === 'off') this.clear(); return this.mode; }
	voiceOf(p) { return p.voice ??= p.mascot ? { pitch: 235, mouth: 1.22, pace: 1.15 } : (() => { const l = p.f.look, high = l.has?.includes('long') || l.has?.includes('bun'); return { pitch: (high ? 195 : 112) * (.88 + Math.random() * .3) * (1.08 - .14 * Math.min(1, l.girth ?? 0)), mouth: (high ? 1.14 : 1) * (1.06 - .07 * Math.min(1.5, l.girth ?? 0)), pace: .95 + Math.random() * .3 }; })(); }
	// Where their voice comes from
	_spot(p) {
		const d = p.pos.distanceTo(this.ear ?? p.pos), g = this.ctx?.createGain(); if (!g) return null;
		g.gain.value = 1 / (1 + (d / 26) ** 2); const s = this.ctx.createStereoPanner?.(); if (s) { s.pan.value = THREE.MathUtils.clamp(this.side?.(p.pos) ?? 0, -.8, .8); g.connect(s).connect(this.out); } else g.connect(this.out);
		return g;
	}
	// what: 'fly', 'dive', 'rant'. wail: how long a scream follows
	say(p, what, wail = 0) {
		if (this.mode === 'off' || p.hush > performance.now()) return;
		this.live = this.live.filter((v) => { if (v.p !== p) return true; this._drop(v); return false; });
		if (this.live.length >= 4) { const i = this.live.findIndex((v) => !v.p.doll?.grip && v.what !== 'mega'); if (what !== 'fly' && !p.doll?.grip || i < 0) return; this._drop(this.live.splice(i, 1)[0]); }
		const l = line(what, this.mode === 'clean'), v = { p, t: 0, grow: l.grow, wail, left: .8 + wail, el: document.createElement('div'), what };
		v.el.className = 'yell'; v.el.textContent = l.grow ? l.grow(1, false) : l.text; this.box.append(v.el);
		const voice = this.voiceOf(p); this.log?.({ say: l.words, voice, wail, p, v, text: l.text });
		if (this.ctx?.state === 'running') v.sound = speak(this.ctx, this._spot(p), this.ctx.currentTime + .01, l.words, voice, wail);
		this.live.push(v); p.shout = v.left;
	}
	// Everything slows down, voice included: deep, stretched, echoing, with the rest of the street heard through a wall
	mega(p, time) {
		if (this.mode === 'off') return; this.clear();
		const parts = pick(this.mode === 'clean' ? EPICLEAN : EPIC), words = parts.map((q) => ({ drag: q[3].split('|').map((s) => s.split(' ').filter(Boolean)), say: [], strong: 1, hold: q[4] }));
		const v = { p, t: 0, left: time + .5, el: document.createElement('div'), what: 'mega', parts, marks: null }; v.el.className = 'yell'; this.box.append(v.el); p.shout = 1;
		let t = 0; v.marks = parts.map((q) => { const s = t; t += (q[3].split('|')[0] ? .34 : 0) + q[4] + .2; return s; });
		this.log?.({ mega: 1, say: words, voice: { ...EPICVOICE }, p, v, text: parts.map((q) => q[0] + q[1].repeat(q[4] ? 6 : 1) + q[2]).join(' ') });
		if (this.ctx?.state === 'running') { const now = this.ctx.currentTime + .02; v.sound = epic(this.ctx, this.out, now, words); v.marks = v.sound.marks.map((m) => m - now); }
		this.live.push(v);
	}
	// First bounce cuts the scream short
	land(p, force) {
		if (this.mode === 'off' || p.oof > performance.now()) return; p.oof = performance.now() + 350;
		let first = false; for (const v of this.live) if (v.p === p && v.what === 'fly') { first = true; v.sound?.stop(this.ctx.currentTime); v.left = Math.min(v.left, .8); v.cut = 1; v.el.textContent = v.t > .5 ? 'OOF!' : v.el.textContent; }
		this.log?.({ land: force, voice: this.voiceOf(p), p, grunt: first });
		if (this.ctx?.state === 'running') thump(this.ctx, this._spot(p), this.ctx.currentTime, this.voiceOf(p), force, first || Math.random() < .3);
	}
	bounce(p) { this.log?.({ boing: 1, p }); if (this.mode !== 'off' && this.ctx?.state === 'running') boing(this.ctx, this._spot(p), this.ctx.currentTime); }
	_drop(v) { v.sound?.stop(this.ctx.currentTime); v.el.remove(); }
	clear() { for (const v of this.live) this._drop(v); this.live = []; }
	// Keeps the words over their heads
	update(dt, camera, ear) {
		this.ear = ear; const q = this.q ??= new THREE.Vector3(), w = innerWidth, h = innerHeight;
		const taken = [], real = this.real ?? dt;
		this.side = (at) => q.copy(at).project(camera).x * .8;
		this.live = this.live.filter((v) => {
			if ((v.left -= real) <= 0 || !v.p.out) { this._drop(v); return false; }
			v.t += real;
			if (v.parts) { let n = 0; while (n < 3 && v.t >= v.marks[n + 1]) n++; const [a, b, c, , long] = v.parts[n], k = v.t - v.marks[n], done = k > long + .3 || !long, m = long ? Math.min(16, 1 + Math.floor(k * 13)) : 1, text = a + b.repeat(m) + (done ? c + (long ? '' : '!') : ''); if (n !== v.n) { v.n = n; v.el.style.animation = 'none'; void v.el.offsetWidth; v.el.style.animation = ''; } if (v.el.textContent !== text && !(done && v.shown === n)) v.el.textContent = text; if (done) v.shown = n; }
			if (v.grow && !v.cut) { const n = Math.min(14, 1 + Math.floor(v.t * 9)), done = v.t > v.wail + .25; if (n !== v.n || done !== v.done) { v.el.textContent = v.grow(done ? v.n : n, done); if (!done) v.n = n; v.done = done; } }
			const f = v.p.f.p, d = camera.position.distanceTo(q.set(f[0], f[1], f[2])); q.y += v.parts ? 1.25 : .75; q.project(camera);
			const on = q.z < 1 && Math.abs(q.x) < 1.05 && Math.abs(q.y) < 1.1; v.el.style.opacity = !on ? 0 : v.left < .25 ? 0 : 1;
			const size = (v.parts ? 58 : THREE.MathUtils.clamp(820 / d, 17, 38)) * h / 800, wide = v.el.textContent.length * size * .36, x = THREE.MathUtils.clamp((q.x * .5 + .5) * w, wide + 10, Math.max(wide + 10, w - wide - 10)); let y = Math.max(h * .16, (.5 - q.y * .5) * h);
			// Nobody talks over anybody else, at least not in writing
			for (let i = 0; i < 6; i++) { const o = taken.find((o) => Math.abs(o.x - x) < o.wide + wide && Math.abs(o.y - y) < (o.size + size) * .56); if (!o) break; y = o.y + (o.size + size) * .57; }
			if (on) taken.push({ x, y, wide, size }); v.y = v.y === undefined ? y : v.y + (y - v.y) * Math.min(1, real * 14);
			v.el.style.left = `${x}px`; v.el.style.top = `${v.y}px`; v.el.style.fontSize = `${size}px`;
			return true;
		});
	}
}
