// Recorded sound effects, made by ../tools/sounds.py into assets/sounds. index.json lists the versions of each one.
// Whatever isn't there falls back to the sound drive-sound.js makes for itself.
const HERE = new URL('./assets/sounds/', import.meta.url);

export class SoundKit {
	constructor(get = (url) => fetch(url)) { this.get = get; this.takes = new Map(); this.last = new Map(); }
	// Decoded up front, so the first crash of the night doesn't have to wait for its own noise
	unlock(ctx) { if (ctx) this.ready ??= this.load(ctx); return this.ready; }
	async load(ctx) {
		let index; try { const r = await this.get(new URL('index.json', HERE)); if (!r.ok) return; index = await r.json(); } catch { return; }
		await Promise.all(Object.entries(index).map(async ([cue, files]) => {
			const all = await Promise.all(files.map(async (f) => { try { const r = await this.get(new URL(f, HERE)); if (!r.ok) throw Error(r.status); return await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('Sound', f, e.message); } }));
			const good = all.filter(Boolean); if (good.length) this.takes.set(cue, good);
		}));
	}
	// For something that keeps going: always the same one
	loop(cue) { return this.takes.get(cue)?.[0]; }
	// For a hit: any version but the one just heard
	hit(cue) {
		const all = this.takes.get(cue); if (!all) return; if (all.length === 1) return all[0];
		const was = this.last.get(cue) ?? -1; let i = Math.floor(Math.random() * (all.length - (was < 0 ? 0 : 1))); if (was >= 0 && i >= was) i++; this.last.set(cue, i); return all[i];
	}
}
