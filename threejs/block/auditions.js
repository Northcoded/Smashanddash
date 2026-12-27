const base = new URL('./assets/auditions/', import.meta.url);
const cast = ['driver', 'red', 'green', 'goldie'];
const reactions = ['nav-fast', 'rant', 'dive', 'tada'];

export class Auditions {
	constructor(voices) {
		this.voices = voices;
		this.loaded = new Map();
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
	clear() { this.nextLine = 0; }
}
