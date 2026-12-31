// Everybody has a voice: nine people for the street and the four crew, recorded by ../tools/voices.py. This picks who says what,
// plays it from where they are, cuts it off when they hit the ground, and writes it over their heads as it's said.
// When nothing's going on, the crew talk to each other. A crash cuts them off, and they pick it up again afterwards.
import * as THREE from 'three';
import { COLOUR } from './banter.js';
import { vowel, stretch, lettersIn } from './mouth.js';

const HERE = new URL('./assets/voices/', import.meta.url), pick = (l) => l[Math.floor(Math.random() * l.length)];
// Who plays whom, unless index.json brings a cast of its own
const CAST = { crew: ['michael', 'adam', 'george', 'fenrir'], law: ['michael', 'george', 'puck', 'michael'], dog: 'puck' };
const ARROW = { left: ['\u25C0 ', ''], right: ['', ' \u25B6'], up: ['\u25B2 ', ''], down: ['\u25BC ', ''] };

let hissing = null;
function hiss(ctx) {
	if (hissing?.sampleRate === ctx.sampleRate) return hissing;
	hissing = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hissing.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; d[i] = s / 1073741823.5 - 1; }
	return hissing;
}
// One line. rate: a little faster or slower makes two people out of one
export function speak(ctx, out, t, buffer, clip, rate = 1) {
	const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = buffer; n.playbackRate.value = rate; n.connect(g).connect(out); n.start(t, clip.a, clip.d);
	let tail = null; const stop = (at) => { if (tail) try { tail.stop(at); } catch { /* already finished */ } g.gain.setTargetAtTime(0, at, .018); try { n.stop(at + .15); } catch { /* already finished */ } };
	return { stop, bend(r) { n.playbackRate.setTargetAtTime(r, ctx.currentTime, .02); },
		// Get stuck on the next vowel, pos seconds into the line, higher and higher until it's knocked out of them
		hold(pos, force) {
			const now = ctx.currentTime, v = vowel(buffer, clip.a + pos, Math.min(clip.a + clip.d, clip.a + pos + .3)); if (!v) { stop(now); return { held: 0, wait: 0 }; }
			const held = .28 + .55 * Math.min(1, force), wait = Math.max(0, (v.at - clip.a - pos) / rate), at = now + wait, b = ctx.createBuffer(1, Math.ceil(held * 1.8 * buffer.sampleRate), buffer.sampleRate); b.copyToChannel(stretch(buffer.getChannelData(0), Math.round(v.at * buffer.sampleRate), v.period, b.length), 0);
			const h = ctx.createBufferSource(), e = ctx.createGain(); h.buffer = b; h.connect(e).connect(out); h.playbackRate.setValueAtTime(rate, at); h.playbackRate.linearRampToValueAtTime(rate * (1.2 + .35 * force), at + held * .45); h.playbackRate.linearRampToValueAtTime(rate * 1.05, at + held);
			e.gain.setValueAtTime(0, now); e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(1.25, at + .02); e.gain.setValueAtTime(1.25, at + held - .05); e.gain.linearRampToValueAtTime(0, at + held); g.gain.setValueAtTime(1, at); g.gain.linearRampToValueAtTime(0, at + .02); try { n.stop(at + .05); } catch { /* already finished */ }
			h.start(at); h.stop(at + held + .02); tail = h; return { held, wait };
		} };
}
// The body hitting the ground
export function thump(ctx, out, t, force = 8) {
	const o = ctx.createOscillator(), g = ctx.createGain(), k = Math.min(1, force / 14); o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .13); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.55 + .5 * k, t + .005); g.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(g).connect(out); o.start(t); o.stop(t + .26);
	const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), h = ctx.createGain(); n.buffer = hiss(ctx); f.type = 'lowpass'; f.frequency.value = 900; h.gain.setValueAtTime(.5 * k, t); h.gain.exponentialRampToValueAtTime(.001, t + .09); n.connect(f).connect(h).connect(out); n.start(t); n.stop(t + .1);
}
// The slow-motion yell, with an echo, on top of a boom that keeps sinking
export function epic(ctx, out, t, buffer, clip) {
	const mix = ctx.createGain(), low = ctx.createBiquadFilter(), wet = ctx.createGain(), late = ctx.createDelay(1), back = ctx.createGain(); mix.gain.value = 1.5; low.type = 'lowshelf'; low.frequency.value = 240; low.gain.value = 5;
	late.delayTime.value = .23; back.gain.value = .42; wet.gain.value = .36; mix.connect(low).connect(out); low.connect(late); late.connect(back).connect(late); late.connect(wet).connect(out);
	const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(27, t + 1.8); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(1.0, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + 2.4); o.connect(g).connect(out); o.start(t); o.stop(t + 2.5);
	const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), h = ctx.createGain(); n.buffer = hiss(ctx); n.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(90, t + 1.2); h.gain.setValueAtTime(.6, t); h.gain.exponentialRampToValueAtTime(.02, t + 1.6); h.gain.linearRampToValueAtTime(0, t + 2.6); n.connect(f).connect(h).connect(out); n.start(t); n.stop(t + 2.7);
	return speak(ctx, mix, t, buffer, clip);
}
export function boing(ctx, out, t) {
	const o = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(420, t + .32); m.frequency.setValueAtTime(34, t); m.frequency.linearRampToValueAtTime(14, t + .5); mg.gain.value = 70; m.connect(mg).connect(o.frequency);
	g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.55, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .55); o.connect(g).connect(out); o.start(t); m.start(t); o.stop(t + .6); m.stop(t + .6);
}

// What's on screen this far into a line. Held words get longer for as long as they're held
export function written(c, t, all = false) {
	if (c.t) return c.t;
	const held = (from, to) => Math.min(14, 1 + Math.floor(Math.max(0, Math.min(t, to) - from) * 11));
	if (c.g) { const [head, a, b, z] = c.g, [from, to] = c.s, h = head ? head + (head === "I'M" || a ? ' ' : '') : ''; return all ? h + a + b.repeat(6) + z + '!' : t < c.h ? head : h + a + b.repeat(held(from, to)) + (t > to ? z + '!' : ''); }
	if (all) return c.m.map(([a, b, z, , from, to]) => a + b.repeat(to - from > .3 ? 6 : 1) + z).join(' ');
	const [a, b, z, , from, to] = c.m.findLast((m) => t >= m[3]) ?? c.m[0]; return a + (to - from > .3 ? b.repeat(held(from, to)) : b) + (t > to || to - from < .3 ? z : '') + (to - from < .3 ? '!' : '');
}

// Who's shouting at the moment, and the words over their heads
export class Voices {
	constructor() {
		this.mode = 'on'; this.live = []; this.log = null; this.sounds = {}; this.last = {}; this.queue = []; this.clock = 0; this.quiet = { street: 0, car: 0, yelp: 0, oof: 0 }; this.asked = {};
		this.box = document.createElement('div'); this.box.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:4';
		document.body.append(this.box);
		const s = document.createElement('style'); s.textContent = '@keyframes yell{0%{transform:translate(-50%,-50%) scale(.2) rotate(-9deg)}55%{transform:translate(-50%,-50%) scale(1.25) rotate(4deg)}100%{transform:translate(-50%,-50%) scale(1) rotate(-2deg)}}.yell{position:absolute;font:900 20px/1 system-ui,Arial,sans-serif;color:#fff;white-space:nowrap;letter-spacing:.02em;text-shadow:0 0 2px #000,0 2px 0 #000,0 0 7px rgba(0,0,0,.75);animation:yell .22s ease-out both;transition:opacity .25s}';
		s.textContent += '.yell.chat{font-weight:700;letter-spacing:0;animation:none;transform:translate(-50%,-50%)}';
		document.head.append(s);
		this.ready = fetch(new URL('index.json', HERE)).then((r) => r.json()).then(({ cast, chats, answers, ...who }) => { this.chats = chats ?? {}; this.answers = answers ?? {}; this.cast = cast ?? CAST; this.who = who; this.files = Object.fromEntries(Object.keys(who).map((n) => [n, fetch(new URL(`${n}.ogg`, HERE)).then((r) => r.arrayBuffer())])); }).catch((e) => console.warn('No voices:', e.message));
	}
	// Browsers stay silent until somebody presses something
	unlock() {
		if (this.mode === 'off') return;
		if (!this.ctx) {
			const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return; this.ctx = new C(); const c = this.ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 4; this.out = this.ctx.createGain(); this.out.gain.value = .9; this.out.connect(c).connect(this.ctx.destination);
			this.bus = {}; for (const k of ['street', 'car', 'yelp', 'effects']) { this.bus[k] = this.ctx.createGain(); this.bus[k].gain.value = k === 'yelp' ? .6 : 1; this.bus[k].connect(this.out); }
			this.ready.then(async () => { for (const [n, f] of Object.entries(this.files ?? {})) try { this.sounds[n] = await this.ctx.decodeAudioData(await f); } catch (e) { console.warn('Voice', n, e.message); } });
		}
		this.auditions?.unlock();
		if (this.ctx.state === 'suspended') this.ctx.resume();
	}
	next() { this.mode = { on: 'clean', clean: 'off', off: 'on' }[this.mode]; if (this.mode === 'off') { this.clear(); this.auditions?.clear(); } return this.mode; }
	// Whose voice someone has. They keep it
	voiceOf(p) {
		if (p.voice) return p.voice; const l = p.f.look, high = l.has?.includes('long') || l.has?.includes('bun'), crowd = Object.keys(this.who).filter((n) => !!this.who[n].high === !!high && !this.who[n].shy);
		return p.voice = { name: p.mascot ? this.cast.dog : p.kind === 'cop' ? this.cast.law[(this.law = (this.law ?? -1) + 1) % this.cast.law.length] : p.kind === 'crew' ? this.cast.crew[p.seat ?? 0] : p.kind ? pick(crowd) : this.cast.crew[0], rate: p.kind === 'crew' || !p.kind ? 1 : (p.mascot ? 1.08 : .95 + Math.random() * .1) * (1.03 - .05 * Math.min(1, l.girth ?? 0)) };
	}
	// A line for the occasion, not one of the last few heard
	_line(p, what) {
		const all = this.who[this.voiceOf(p).name].clips, kind = this.mode === 'clean' && all.some((c) => c.k === `clean-${what}`) ? `clean-${what}` : what, l = all.filter((c) => c.k === kind && !(what === 'nav-lost' && this.wayIs?.() !== 'left' && /^left/i.test(written(c, 0, true)))), name = (c) => written(c, 0, true);
		const heard = this.last[what] ??= [], fresh = l.filter((c) => !heard.includes(name(c))), ago = (q) => this.saidAt?.get(q) ?? -1e9, c = this.saidAt && l.length ? pick((fresh.length ? fresh : l).slice().sort((a, b) => ago(a) - ago(b)).filter((q, i, all) => ago(q) === ago(all[0]))) : pick(fresh.length ? fresh : l); if (c) { (this.saidAt ??= new Map()).set(c, this.clock ?? 0); heard.push(name(c)); if (heard.length > 4) heard.shift(); } return c;
	}
	// Where their voice comes from
	_spot(p, lane = 'street') {
		const d = p.pos.distanceTo(this.ear ?? p.pos), g = this.ctx.createGain(); g.gain.value = 1 / (1 + (d / 26) ** 2);
		const s = this.ctx.createStereoPanner?.(); if (s) { s.pan.value = THREE.MathUtils.clamp(this.side?.(p.pos) ?? 0, -.8, .8); g.connect(s).connect(this.bus[lane]); } else g.connect(this.bus[lane]);
		return g;
	}
	// Whether somebody has the floor. There's one on the street and one in the car, and nobody talks over them
	_busy(lane) { return this.live.some((v) => v.lane === lane && !v.cut && v.t < v.c.d / v.rate); }
	// what: 'fly', 'dive', 'rant', one of the performances, 'mega' for the slow-motion one, or 'nav-...' from the map reader
	say(p, what) {
		if (this.mode === 'off' || !this.who) return; if (what === 'mega') { this.clear(); this._speak(p, what, 'mega'); return; }
		if (what === 'audition') { if (!this.auditions?.line(p, what)) return; this.clear(); this._speak(p, what, 'car'); return; }
		if (this._busy('mega')) return;
		if (what.startsWith('nav-')) { if (!this._busy('car') && !this.queue.length && !this._busy('street')) this._speak(p, what, 'car'); return; }
		const air = what === 'fly' || what === 'dive', ours = p.kind === 'crew' && what === 'fly', free = !this._busy('street') && this.clock > this.quiet.street;
		if (ours) for (const v of this.live) if (v.lane === 'street') { v.sound?.stop(this.ctx.currentTime); v.left = 0; }
		// Whoever's first gets the big line. Everybody else gets a yelp, if that
		if (ours || free && !(air && Math.random() < .4)) { this._speak(p, what, 'street'); return; }
		if (!air || this.clock < this.quiet.yelp || this.live.filter((v) => v.lane === 'yelp').length > 1) return;
		this.quiet.yelp = this.clock + .22; this._speak(p, 'yelp', 'yelp');
	}
	// A passenger pointing the way. They wait their turn; asking again only changes what they're about to say, or makes them cross
	point(p, seat, way) {
		if (this.mode === 'off' || !this.who || this._busy('mega')) return; this.onpoint?.(); const a = this.asked[seat] ??= { way: null, n: 0, at: -9 };
		a.n = a.way === way && this.clock - a.at < 4 ? a.n + 1 : 1; a.way = way; a.at = this.clock;
		const waiting = this.queue.find((q) => q.seat === seat), saying = this.live.find((v) => v.seat === seat && v.way === way && v.t < v.c.d / v.rate);
		if (waiting) { waiting.way = way; waiting.born = this.clock; } else if (!saying && this.queue.length < 3 && !(this.clock - a.spoke < 1.8)) this.queue.push({ p, seat, way, born: this.clock });
	}
	_next() {
		if (!this.queue.length || this._busy('car') || this._busy('mega') || this.clock < this.quiet.car) return;
		// Too late to be any use: never mind
		const q = this.queue.shift(); if (this.clock - q.born > 2.2) return this._next();
		const a = this.asked[q.seat], cross = a.n >= 3; if (cross) a.n = 0; const v = this._speak(q.p, `go-${q.way}${cross ? '-again' : ''}`, 'car'); if (!v) return;
		a.spoke = this.clock; v.seat = q.seat; v.way = q.way; v.el.style.color = COLOUR[q.seat % 4];
	}
	// For the crew's director, banter.js: whether there's a line, how far through one they are, saying one, and stopping one
	has(seat, what) { return !!this.who?.[this.cast.crew[seat]]?.clips.some((c) => c.k === what); }
	busy(lane) { return this._busy(lane); }
	get solo() { return this._busy('mega') || this.queue.length > 0 || this.live.some((v) => v.way && !v.cut && v.t < v.c.d / v.rate); }
	progress(v) { return Math.min(1, v.t * v.rate / v.c.d); }
	// Anything left for them to say about it that we haven't just heard? A good line's only good once
	fresh(seat, what, rest = 300) { return !!this.who?.[this.cast.crew[seat]]?.clips.some((c) => c.k === what && this.clock - (this.saidAt?.get(c) ?? -1e9) > rest); }
	speak(p, what) { return this._speak(p, what, 'car'); }
	// Stopped mid-word. Hit hard enough, they're caught on the vowel they were saying, and it turns into a yell
	stop(v, force = 0) {
		if (v.cut) return; const u = this.progress(v), text = v.c.t ?? v.text, at = lettersIn(text, u); v.cut = 1; v.left = .55; let held = 0, wait = 0, key = at;
		if (force > .3 && v.sound?.hold) ({ held, wait } = v.sound.hold(v.t * v.rate, force)); else v.sound?.stop(this.ctx.currentTime);
		if (held) { for (key = at; key < text.length && !/[aeiouy]/i.test(text[key]); key++); if (key >= text.length) for (key = at; key > 0 && !/[aeiouy]/i.test(text[key]); key--); v.caught = { t: 0, wait, held, head: text.slice(0, key), ch: text[key] }; v.left = wait + held + .5; }
		else v.el.textContent = text.slice(0, Math.max(3, at)).trimEnd() + '\u2014';
	}
	// Bumps in the road, in their voices
	shake(much) { for (const v of this.live) if (v.lane === 'car' && !v.cut) v.sound?.bend(v.rate * (1 + Math.max(-.09, Math.min(.09, much)))); }
	_speak(p, what, lane) {
		this.live = this.live.filter((v) => { if (v.p !== p) return true; this._drop(v); return false; });
		const take = lane === 'mega' ? null : this.auditions?.line(p, what), c = take?.clip ?? this._line(p, what); if (!c) return null; const { name, rate } = this.voiceOf(p), mega = lane === 'mega', v = { p, c, what, lane, mega, t: 0, rate: mega ? 1 : rate, el: document.createElement('div') }; v.left = c.d / v.rate + (lane === 'yelp' ? .1 : .25);
		v.el.className = 'yell'; v.el.textContent = v.text = written(c, 0); this.box.append(v.el); this.log?.({ clip: c, name, rate: v.rate, mega, lane, p, text: written(c, 0, true) });
		const b = take?.buffer ?? this.sounds[name]; if (b && this.ctx?.state === 'running') v.sound = mega ? epic(this.ctx, this.out, this.ctx.currentTime + .01, b, c) : speak(this.ctx, this._spot(p, lane), this.ctx.currentTime + .01, b, c, rate);
		this.live.push(v); p.shout = c.d / v.rate; this.quiet[lane] = this.clock + c.d / v.rate + (lane === 'street' ? .45 : lane === 'car' ? .3 : 0); return v;
	}
	// First bounce cuts the scream short
	land(p, force) {
		if (this.mode === 'off' || !this.who || p.oof > performance.now()) return; p.oof = performance.now() + 350;
		let cut = false; for (const v of this.live) if (v.p === p && (v.what === 'fly' || v.lane === 'yelp')) { cut = true; v.sound?.stop(this.ctx.currentTime); v.left = Math.min(v.left, .6); v.cut = 1; if (v.t > .5 && v.lane === 'street') v.el.textContent = 'OOF!'; }
		const { name, rate } = this.voiceOf(p), c = cut && this.clock > this.quiet.oof ? this._line(p, 'oof') : null; if (c) this.quiet.oof = this.clock + .5; this.log?.({ land: force, clip: c, name, rate, p, cut });
		if (this.ctx?.state !== 'running') return; const at = this._spot(p, 'yelp'), t = this.ctx.currentTime; thump(this.ctx, at, t, force); if (c && this.sounds[name]) speak(this.ctx, at, t + .03, this.sounds[name], c, rate);
	}
	bounce(p) { this.log?.({ boing: 1, p }); if (this.mode !== 'off' && this.ctx?.state === 'running') boing(this.ctx, this._spot(p, 'yelp'), this.ctx.currentTime); }
	_drop(v) { v.sound?.stop(this.ctx.currentTime); v.el.remove(); }
	clear() { for (const v of this.live) this._drop(v); this.live = []; this.queue = []; }
	// Keeps the words over their heads
	update(dt, camera, ear) {
		this.ear = ear; const q = this.q ??= new THREE.Vector3(), w = innerWidth, h = innerHeight;
		const taken = [], real = this.real ?? dt; this.clock += real; this._next();
		// The street drops back while someone in the car is talking
		const low = this._busy('car'); if (this.bus && low !== this.low) { this.low = low; for (const k of ['street', 'yelp']) this.bus[k].gain.setTargetAtTime((k === 'yelp' ? .6 : 1) * (low ? .4 : 1), this.ctx.currentTime, .05); }
		this.side = (at) => q.copy(at).project(camera).x * .8;
		this.live = this.live.filter((v) => {
			if ((v.left -= real) <= 0 || !v.p.out) { this._drop(v); return false; }
			v.t += real; if (v.caught) { const k = v.caught, on = (k.t += real) - k.wait; if (on > 0) { const text = k.head + k.ch.toUpperCase().repeat(Math.min(12, 2 + Math.floor(Math.min(on, k.held) * 16))) + (on > k.held ? '\u2014' : ''); if (text !== v.text) v.el.textContent = v.text = text; } } else if (!v.cut) { const [a, z] = ARROW[v.way] ?? ['', ''], text = a + written(v.c, v.t * v.rate) + z; if (text !== v.text) { if (v.mega && !text.startsWith(v.text.slice(0, 3))) { v.el.style.animation = 'none'; void v.el.offsetWidth; v.el.style.animation = ''; } v.el.textContent = v.text = text; } }
			const f = v.p.f.p, d = camera.position.distanceTo(q.set(f[0], f[1], f[2])); q.y += v.mega ? 1.25 : .75; q.project(camera);
			const on = q.z < 1 && Math.abs(q.x) < 1.05 && Math.abs(q.y) < 1.1; v.el.style.opacity = !on ? 0 : v.left < .25 ? 0 : 1;
			const size = (v.mega ? 58 : THREE.MathUtils.clamp(820 / d, 17, 38) * (v.lane === 'yelp' ? .62 : v.chat ? .78 : v.c.t?.length > 22 ? .8 : 1)) * h / 800, wide = v.el.textContent.length * size * (v.chat ? .27 : .36), x = THREE.MathUtils.clamp((q.x * .5 + .5) * w, wide + 10, Math.max(wide + 10, w - wide - 10)); let y = Math.max(h * .16, (.5 - q.y * .5) * h);
			// Nobody talks over anybody else, at least not in writing
			for (let i = 0; i < 6; i++) { const o = taken.find((o) => Math.abs(o.x - x) < o.wide + wide && Math.abs(o.y - y) < (o.size + size) * .56); if (!o) break; y = o.y + (o.size + size) * .57; }
			if (on) taken.push({ x, y, wide, size }); v.y = v.y === undefined ? y : v.y + (y - v.y) * Math.min(1, real * 14);
			v.el.style.left = `${x}px`; v.el.style.top = `${v.y}px`; v.el.style.fontSize = `${size}px`;
			return true;
		});
	}
}
