// Reuse the recording slots. Pin the winning clip by exchanging slots with
// the spare bank, so a long chase never copies a whole movie in one frame.
import { LEAD, TAIL } from './director.js';
export class Reel {
	constructor(make, capacity = 240) {
		this.ring = Array.from({length:capacity},make);
		this.spares = Array.from({length:capacity},make);
		this.reset();
	}
	reset() {
		this.release();
		this.count = this.head = this.time = this.due = 0;
		this.best = this.pending = null;
		this.chain = 0;
		this.last = -Infinity;
	}
	event(label,points,focus,actor) {
		this.chain = this.time-this.last < .7 ? this.chain+1 : 1;
		this.last = this.time;
		const score = points + Math.min(7,this.chain-1)*2;
		if (score <= (this.pending?.score ?? this.best?.score ?? 0)) return;
		const prev = this.pending;
		if (prev && this.time-prev.time<.6 && prev.actor && !actor) {
			prev.score = score;
			return;
		}
		this.pending = { label,score,focus:{x:focus.x,y:focus.y,z:focus.z},actor,time:this.time };
	}
	record(dt,write) {
		this.time += dt;
		if (this.time < this.due) return;
		this.due = Math.max(this.time,this.due+1/24);
		const i = this.head;
		if (this.pinned(i)) {
			const old = this.ring[i];
			this.ring[i] = this.spares.pop();
			this.best.pinned.delete(old);
		}
		const frame = this.ring[i];
		frame.time = this.time;
		write(frame);
		this.head = (i+1)%this.ring.length;
		this.count = Math.min(this.count+1,this.ring.length);
		if (this.pending && this.time-this.pending.time>=TAIL) this.finish();
	}
	pinned(i) { return this.best?.pinned.has(this.ring[i]); }
	recent() {
		const frames = [];
		for (let i=this.count;i>0;i--) frames.push(this.ring[(this.head-i+this.ring.length)%this.ring.length]);
		return frames;
	}
	release() {
		if (this.best) for (const f of this.best.frames) if (!this.best.pinned.has(f)) this.spares.push(f);
		this.best = null;
	}
	finish() {
		if (!this.pending || this.count<2) return;
		const frames = this.recent().filter(f=>f.time>=this.pending.time-LEAD);
		if (frames.length<2) return;
		this.release();
		this.best = {...this.pending,frames,pinned:new Set(frames)};
		this.pending = null;
	}
	capture() {
		const frames=this.recent().filter(f=>f.time>=this.time-5);
		if(frames.length<2) return null;
		return {frames,time:frames.at(-1).time-.52,label:'Boxed in',capture:true};
	}
	clip(highlight) {
		if (highlight) {
			this.finish();
			if (this.best?.score>=9 && this.best.frames.length>=12) return this.best;
			return null;
		}
		if (this.count<2) return null;
		const frames = this.recent();
		const moment = this.pending ?? (this.best?.time >= frames[0].time ? this.best : null);
		return {...moment,frames,label:moment?.label ?? 'Last few seconds'};
	}
}

export function sample(frames,time) {
	let i = 1;
	while (i<frames.length-1 && frames[i].time<time) i++;
	const a=frames[i-1], b=frames[i];
	return [a,b,Math.min(1,Math.max(0,(time-a.time)/(b.time-a.time)))];
}
