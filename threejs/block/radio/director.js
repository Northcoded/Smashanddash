import { lines } from './bank.js';

export const names = ['Dale · 12','Kit · 14','Len · 21','Walt · 23','Ruth · Dispatch'];
export const moods = ['Professional','Irritated','Frustrated','Furious','Nuclear'];
const types = ['job.started','police.heatChanged','police.collision','crew.ejected','crew.arrested',
	'crew.rescued','crew.exited','vehicle.crash','vehicle.partLost','store.broken'];

export class Director {
	constructor(events, radio) {
		this.radio = radio;
		this.abort = new AbortController();
		this.reset();
		for (const type of types) events.addEventListener(type, e => this.receive(type,e.detail), {signal:this.abort.signal});
	}
	reset() {
		this.clear();
		this.now = this.points = this.jobs = 0;
		this.mistakes = [0,0,0,0];
		this.last = new Map();
		this.alert = false;
		this.shop = null;
	}
	clear() {
		this.queue = [];
		this.until = this.quiet = this.priority = 0;
		this.radio.stop();
	}
	dispose() { this.abort.abort(); this.clear(); }
	get mood() { return Math.min(4, Math.floor(this.points/2)); }
	say(ids, priority=1, delay=.12) {
		if (this.now < this.quiet) return;
		const choices = ids.filter(id => lines[id] && !this.queue.some(q => q.id===id));
		choices.sort((a,b)=>(this.last.get(a) ?? -100)-(this.last.get(b) ?? -100));
		const id = choices[0];
		if (!id || this.now-(this.last.get(id) ?? -100)<13) return;
		this.queue.push({id, priority, at:this.now+delay, expires:this.now+delay+6});
		this.queue.sort((a,b)=>b.priority-a.priority || a.at-b.at);
		this.queue.length = Math.min(5,this.queue.length);
	}
	receive(type,e) {
		if (type==='job.started') { this.shop=e.jobId; return; }
		if (type==='police.heatChanged') {
			this.alert = !!e.currentLevel;
			this.clear();
			if (this.alert && this.shop==='corner_store') {
				this.say([this.jobs++ ? 'return' : 'call']);
				if (this.jobs>1) this.say(['again'],1,2);
			}
			this.shop=null;
			return;
		}
		if (!this.alert) return;
		switch(type) {
		case 'police.collision': {
			const i=e.officerId;
			if (!Number.isInteger(i) || i<0 || i>3) break;
			const before=this.mood;
			this.points+=e.target==='shopper'? 3:2;
			const count=++this.mistakes[i];
			if (Number.isInteger(e.partnerId) && e.partnerId>=0 && e.partnerId<4) this.mistakes[e.partnerId]++;
			if (this.mood===4 && before!==4) {
				this.clear();
				this.say(['silent','cold'],5,8);
				this.quiet=this.now+8;
				break;
			}
			if (this.mood===3) this.say(['hot','itch'],4);
			else if (this.mood===4) this.say(['cold','hot'],4);
			else {
				this.say([['rook','joker','big','old'][i]],2);
				this.say(count>1 ? ['repeat','repeat2'] : e.target==='shopper' ? ['shopper','civil'] : ['pair','pair2'],2,1.1);
			}
			break;
		}
		case 'crew.ejected': this.say(['air','air2','hatch'],2); this.say(['belt'],1,2); break;
		case 'crew.arrested': this.say(['cuffs'],2); break;
		case 'crew.rescued':
			this.queue=this.queue.filter(q=>q.id!=='cuffs');
			this.say(['rescue','lost','rescue2'],3); break;
		case 'crew.exited': if (e.crewId!==0) this.say(['feet','feet2']); break;
		case 'vehicle.crash': if(e.impactSpeed>10) this.say(['wreck','wreck2']); break;
		case 'vehicle.partLost': if(['door','bumper'].includes(e.part)) this.say([e.part]); break;
		case 'store.broken': if(['window','shelf'].includes(e.kind)) this.say([e.kind==='window'?'glass':'shelf']); break;
		}
	}
	tick(dt, busy=false) {
		this.now+=dt;
		this.radio.tick(this.now);
		if (!this.queue.length || this.now<this.quiet) return;
		this.queue=this.queue.filter(q=>q.expires>=this.now);
		const q=this.queue.find(q=>q.at<=this.now);
		if (!q || (busy && q.priority<4) || (this.now<this.until && (q.priority<3 || q.priority<=this.priority))) return;
		this.queue.splice(this.queue.indexOf(q),1);
		this.last.set(q.id,this.now);
		this.priority=q.priority;
		this.until=this.now+this.radio.play(q.id,this.now,this.mood)+.48;
	}
}
