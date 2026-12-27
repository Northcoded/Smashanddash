// Everybody on the street has a voice: nine people, recorded by ../tools/voices.py, about thirty lines each. This picks who says
// what, plays it from where they are, cuts it off when they hit the ground, and writes it over their heads as it's said.
import * as THREE from 'three';

const HERE = new URL('./assets/voices/', import.meta.url), pick = (l) => l[Math.floor(Math.random() * l.length)];
const CREW = ['adam', 'george', 'fenrir'], LAW = ['michael', 'george', 'puck', 'michael'], DOG = 'puck';

let hissing = null;
function hiss(ctx) {
	if (hissing?.sampleRate === ctx.sampleRate) return hissing;
	hissing = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hissing.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; d[i] = s / 1073741823.5 - 1; }
	return hissing;
}
// One line. rate: a little faster or slower makes two people out of one
export function speak(ctx, out, t, buffer, clip, rate = 1) {
	const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = buffer; n.playbackRate.value = rate; n.connect(g).connect(out); n.start(t, clip.a, clip.d);
	return { stop(at) { g.gain.setTargetAtTime(0, at, .018); try { n.stop(at + .15); } catch { /* already finished */ } } };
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
		this.mode = 'on'; this.live = []; this.log = null; this.sounds = {}; this.last = {};
		this.box = document.createElement('div'); this.box.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:4';
		document.body.append(this.box);
		const s = document.createElement('style'); s.textContent = '@keyframes yell{0%{transform:translate(-50%,-50%) scale(.2) rotate(-9deg)}55%{transform:translate(-50%,-50%) scale(1.25) rotate(4deg)}100%{transform:translate(-50%,-50%) scale(1) rotate(-2deg)}}.yell{position:absolute;font:900 20px/1 system-ui,Arial,sans-serif;color:#fff;white-space:nowrap;letter-spacing:.02em;text-shadow:0 0 2px #000,0 2px 0 #000,0 0 7px rgba(0,0,0,.75);animation:yell .22s ease-out both;transition:opacity .25s}';
		document.head.append(s);
		this.ready = fetch(new URL('index.json', HERE)).then((r) => r.json()).then((who) => { this.who = who; this.files = Object.fromEntries(Object.keys(who).map((n) => [n, fetch(new URL(`${n}.ogg`, HERE)).then((r) => r.arrayBuffer())])); }).catch((e) => console.warn('No voices:', e.message));
	}
	// Browsers stay silent until somebody presses something
	unlock() {
		if (this.mode === 'off') return;
		if (!this.ctx) {
			const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return; this.ctx = new C(); const c = this.ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 4; this.out = this.ctx.createGain(); this.out.gain.value = .9; this.out.connect(c).connect(this.ctx.destination);
			this.ready.then(async () => { for (const [n, f] of Object.entries(this.files ?? {})) try { this.sounds[n] = await this.ctx.decodeAudioData(await f); } catch (e) { console.warn('Voice', n, e.message); } });
		}
		this.auditions?.unlock();
		if (this.ctx.state === 'suspended') this.ctx.resume();
	}
	next() { this.mode = { on: 'clean', clean: 'off', off: 'on' }[this.mode]; if (this.mode === 'off') { this.clear(); this.auditions?.clear(); } return this.mode; }
	// Whose voice someone has. They keep it
	voiceOf(p) {
		if (p.voice) return p.voice; const l = p.f.look, high = l.has?.includes('long') || l.has?.includes('bun'), crowd = Object.keys(this.who).filter((n) => !!this.who[n].high === !!high);
		return p.voice = { name: p.mascot ? DOG : p.kind === 'cop' ? LAW[(this.law = (this.law ?? -1) + 1) % LAW.length] : p.kind === 'crew' ? CREW[(p.seat ?? 1) - 1] : p.kind ? pick(crowd) : CREW[0], rate: p.kind === 'crew' || !p.kind ? 1 : (p.mascot ? 1.08 : .95 + Math.random() * .1) * (1.03 - .05 * Math.min(1, l.girth ?? 0)) };
	}
	// A line for the occasion, not one of the last few heard
	_line(p, what) {
		const all = this.who[this.voiceOf(p).name].clips, kind = this.mode === 'clean' && all.some((c) => c.k === `clean-${what}`) ? `clean-${what}` : what, l = all.filter((c) => c.k === kind), name = (c) => written(c, 0, true);
		const heard = this.last[what] ??= [], fresh = l.filter((c) => !heard.includes(name(c))), c = pick(fresh.length ? fresh : l); if (c) { heard.push(name(c)); if (heard.length > 4) heard.shift(); } return c;
	}
	// Where their voice comes from
	_spot(p) {
		const d = p.pos.distanceTo(this.ear ?? p.pos), g = this.ctx.createGain(); g.gain.value = 1 / (1 + (d / 26) ** 2);
		const s = this.ctx.createStereoPanner?.(); if (s) { s.pan.value = THREE.MathUtils.clamp(this.side?.(p.pos) ?? 0, -.8, .8); g.connect(s).connect(this.out); } else g.connect(this.out);
		return g;
	}
	// what: 'fly', 'dive', 'rant', one of the performances, or 'mega' for the slow-motion one
	say(p, what) {
		if (this.mode === 'off' || !this.who) return; const take = this.auditions?.line(p, what);
		if (what === 'audition') { if (!take) return; this.clear(); }
		const mega = what === 'mega'; if (mega) this.clear();
		this.live = this.live.filter((v) => { if (v.p !== p) return true; this._drop(v); return false; });
		if (this.live.length >= 4) { const i = this.live.findIndex((v) => !v.p.doll?.grip && v.what !== 'mega'); if (what !== 'fly' && !p.doll?.grip || i < 0) return; this._drop(this.live.splice(i, 1)[0]); }
		const c = take?.clip ?? this._line(p, what); if (!c) return; const { name, rate } = this.voiceOf(p), v = { p, c, what, mega, t: 0, rate: mega ? 1 : rate, el: document.createElement('div') }; v.left = c.d / v.rate + .25;
		v.el.className = 'yell'; v.el.textContent = v.text = written(c, 0); this.box.append(v.el); this.log?.({ clip: c, name, rate: v.rate, mega, p, text: written(c, 0, true) });
		const b = take?.buffer ?? this.sounds[name]; if (b && this.ctx?.state === 'running') v.sound = mega ? epic(this.ctx, this.out, this.ctx.currentTime + .01, b, c) : speak(this.ctx, this._spot(p), this.ctx.currentTime + .01, b, c, rate);
		this.live.push(v); p.shout = c.d / v.rate;
	}
	// First bounce cuts the scream short
	land(p, force) {
		if (this.mode === 'off' || !this.who || p.oof > performance.now()) return; p.oof = performance.now() + 350;
		let cut = false; for (const v of this.live) if (v.p === p && v.what === 'fly') { cut = true; v.sound?.stop(this.ctx.currentTime); v.left = Math.min(v.left, .7); if (v.t > .5) { v.cut = 1; v.el.textContent = 'OOF!'; } }
		const { name, rate } = this.voiceOf(p), c = cut || Math.random() < .25 ? this._line(p, 'oof') : null; this.log?.({ land: force, clip: c, name, rate, p, cut });
		if (this.ctx?.state !== 'running') return; const at = this._spot(p), t = this.ctx.currentTime; thump(this.ctx, at, t, force); if (c && this.sounds[name]) speak(this.ctx, at, t + .03, this.sounds[name], c, rate);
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
			v.t += real; if (!v.cut) { const text = written(v.c, v.t * v.rate); if (text !== v.text) { if (v.mega && !text.startsWith(v.text.slice(0, 3))) { v.el.style.animation = 'none'; void v.el.offsetWidth; v.el.style.animation = ''; } v.el.textContent = v.text = text; } }
			const f = v.p.f.p, d = camera.position.distanceTo(q.set(f[0], f[1], f[2])); q.y += v.mega ? 1.25 : .75; q.project(camera);
			const on = q.z < 1 && Math.abs(q.x) < 1.05 && Math.abs(q.y) < 1.1; v.el.style.opacity = !on ? 0 : v.left < .25 ? 0 : 1;
			const size = (v.mega ? 58 : THREE.MathUtils.clamp(820 / d, 17, 38) * (v.c.t?.length > 22 ? .8 : 1)) * h / 800, wide = v.el.textContent.length * size * .36, x = THREE.MathUtils.clamp((q.x * .5 + .5) * w, wide + 10, Math.max(wide + 10, w - wide - 10)); let y = Math.max(h * .16, (.5 - q.y * .5) * h);
			// Nobody talks over anybody else, at least not in writing
			for (let i = 0; i < 6; i++) { const o = taken.find((o) => Math.abs(o.x - x) < o.wide + wide && Math.abs(o.y - y) < (o.size + size) * .56); if (!o) break; y = o.y + (o.size + size) * .57; }
			if (on) taken.push({ x, y, wide, size }); v.y = v.y === undefined ? y : v.y + (y - v.y) * Math.min(1, real * 14);
			v.el.style.left = `${x}px`; v.el.style.top = `${v.y}px`; v.el.style.fontSize = `${size}px`;
			return true;
		});
	}
}
