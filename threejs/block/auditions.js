import { events } from './events.js';

const base = new URL('./assets/auditions/', import.meta.url);
const cast = ['driver', 'red', 'green', 'goldie'];
const reactions = ['nav-fast', 'rant', 'dive', 'tada'];

export class Auditions {
	constructor(voices) {
		this.voices = voices;
		this.loaded = new Map();
		this.active = new Set();
		this.loops = new Map();
		this.last = new Map();
		this.controller = new AbortController();
		const on = (type, fn) => events.addEventListener(type, ({ detail }) => fn(detail), { signal: this.controller.signal });
		on('store.broken', e => this.hit(e.kind, e.position));
		on('vehicle.partLost', e => { if (e.part === 'bumper') this.hit('bumper', e.position); });
		on('vehicle.crash', e => this.hit('crash', e.position, Math.min(1, e.impactSpeed / 14)));
	}
	unlock() {
		const ctx = this.voices.ctx;
		if (ctx) this.ready ??= this.load(ctx).catch(() => console.warn('No local audition pack. Using original sounds.'));
	}
	async load(ctx) {
		const index = await fetch(new URL('index.json', base));
		if (!index.ok) throw Error();
		await Promise.all(Object.entries(await index.json()).map(async ([cue, clip]) => {
			try {
				if (!/^[a-z]+-[a-f0-9]{16}\.ogg$/.test(clip.file)) throw Error();
				const response = await fetch(new URL(clip.file, base));
				if (!response.ok) throw Error();
				const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
				this.loaded.set(cue, { buffer, clip: { ...clip, d: buffer.duration } });
			} catch { console.warn('Unavailable audition', cue); }
		}));
	}
	line(person, what) {
		const seat = person.kind === 'crew' ? person.seat : person.kind == null ? 0 : -1;
		if (seat < 0 || (what !== 'audition' && what !== reactions[seat])) return;
		const take = this.loaded.get(cast[seat]);
		if (!take || this.voices.ctx.state !== 'running') return;
		if (what !== 'audition') {
			if (this.voices.live.length || performance.now() < this.nextLine) return;
			this.nextLine = performance.now() + 15000;
		}
		return take;
	}
	play(cue, output, loop, volume) {
		const ctx = this.voices.ctx, source = ctx.createBufferSource(), gain = ctx.createGain();
		source.buffer = this.loaded.get(cue).buffer;
		source.loop = loop;
		if (!loop) source.playbackRate.value = .96 + Math.random() * .08;
		gain.gain.value = volume;
		source.connect(gain).connect(output);
		source.onended = () => this.active.delete(source);
		this.active.add(source);
		source.start();
		return { source, gain };
	}
	hit(cue, position, level = 1) {
		const v = this.voices;
		if (!v.ear || !this.loaded.has(cue) || v.mode === 'off' || v.ctx.state !== 'running' || this.active.size >= 10) return;
		if (v.ctx.currentTime - (this.last.get(cue) ?? -1) < .12) return;
		this.last.set(cue, v.ctx.currentTime);
		this.play(cue, v._spot({ pos: v.ear.clone().copy(position) }), false, .65 * level);
	}
	update(car, slow) {
		const v = this.voices;
		if (v.mode === 'off' || v.ctx?.state !== 'running') return this.clear();
		if (!this.loaded.has('engine') && !this.loaded.has('tyres')) return;
		const { x, z } = car.body.linvel(), speed = Math.min(1, Math.hypot(x, z) / 28);
		for (const cue of ['engine', 'tyres']) {
			if (!this.loaded.has(cue)) continue;
			if (!this.loops.has(cue)) this.loops.set(cue, this.play(cue, v.out, true, 0));
			const { source, gain } = this.loops.get(cue), engine = cue === 'engine';
			const volume = engine ? .16 + .16 * speed : .36 * speed * Math.min(1, Math.abs(car.loose));
			gain.gain.setTargetAtTime(volume, v.ctx.currentTime, .08);
			source.playbackRate.setTargetAtTime((engine ? .8 + speed : 1) * (slow ? .65 : 1), v.ctx.currentTime, .1);
		}
	}
	clear() {
		for (const source of this.active) source.stop();
		this.active.clear();
		this.last.clear();
		this.loops.clear();
		this.nextLine = 0;
	}
	dispose() { this.controller.abort(); this.clear(); }
}
