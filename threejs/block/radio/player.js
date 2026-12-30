import { lines as bank } from './bank.js';
import { spree } from './spree.js';
const lines={...bank,...spree};
import { names } from './director.js';

export class Radio {
	constructor(display) {
		this.display=display;
		this.grit=.56;
		this.level=.76;
		this.bleed=.12;
	}
	unlock(ctx,out) {
		if (!ctx || this.ctx) return;
		this.ctx=ctx;
		this.out=out;
		this.spreeReady=fetch(new URL('./spree.ogg',import.meta.url))
			.then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
			.then(buffer=>{this.spree=buffer;}).catch(()=>console.warn('Spree radio using captions only'));
		this.ready=fetch(new URL('./scratch.ogg',import.meta.url))
			.then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
			.then(buffer=>{this.bank=buffer;}).catch(()=>console.warn('Radio using captions only'));
		this.noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
		const data=this.noise.getChannelData(0);
		let seed=91;
		for(let i=0;i<data.length;i++) data[i]=(seed=seed*16807%2147483647)/1073741824-1;
	}
	tick(now) { if (this.end && now>=this.end) this.stop(); }
	stop() {
		if (this.nodes) for(const node of this.nodes) node.stop();
		this.nodes=null;
		if (this.end) this.display(null);
		this.end=0;
	}
	play(id,now,mood) {
		this.stop();
		const [actor,text,start,duration]=lines[id];
		const rate=[1.11,1.03,.97,.89,1+mood*.026][actor];
		const length=duration/rate+.22;
		this.end=now+length;
		this.display({actor,name:names[actor],text,mood});
		const c=this.ctx;
		const audio=spree[id]?this.spree:this.bank;
		if (!audio || c.state!=='running') return length;
		const t=c.currentTime, bus=c.createGain(), hp=c.createBiquadFilter(), lp=c.createBiquadFilter(), clip=c.createWaveShaper();
		hp.type='highpass'; hp.frequency.value=260+this.grit*240;
		lp.frequency.value=4000-this.grit*1600;
		clip.curve=Float32Array.from({length:513},(_,i)=>Math.tanh((i/256-1)*(1+this.grit*4)));
		bus.gain.value=this.level*(actor===4?1:.86);
		hp.connect(lp).connect(clip).connect(bus).connect(this.out);
		const voice=c.createBufferSource();
		voice.buffer=audio;
		voice.playbackRate.value=rate;
		voice.connect(hp);
		voice.start(t+.085,start,duration);
		const hiss=c.createBufferSource(), g=c.createGain();
		hiss.buffer=this.noise; hiss.loop=true;
		hiss.connect(g).connect(hp);
		g.gain.setValueAtTime(.13,t);
		g.gain.exponentialRampToValueAtTime(.003+.018*this.grit,t+.075);
		g.gain.setValueAtTime(.11,t+length-.095);
		g.gain.exponentialRampToValueAtTime(.001,t+length);
		hiss.start(t); hiss.stop(t+length);
		this.nodes=[voice,hiss];
		// A relay click brackets the transmission. Only patrol mics pick up the street.
		for(const at of [t,t+length-.045]) {
			const click=c.createOscillator(), gain=c.createGain();
			click.type='square';
			click.frequency.setValueAtTime(1280,at);
			click.frequency.exponentialRampToValueAtTime(300,at+.027);
			gain.gain.setValueAtTime(.12,at);
			gain.gain.exponentialRampToValueAtTime(.001,at+.03);
			click.connect(gain).connect(hp);
			click.start(at); click.stop(at+.031); this.nodes.push(click);
		}
		if (actor!==4 && this.bleed) {
			const siren=c.createOscillator(), gain=c.createGain();
			siren.frequency.setValueAtTime(675,t);
			siren.frequency.linearRampToValueAtTime(1160,t+length*.55);
			siren.frequency.linearRampToValueAtTime(690,t+length);
			gain.gain.value=this.bleed*.08;
			siren.connect(gain).connect(hp);
			siren.start(t); siren.stop(t+length); this.nodes.push(siren);
		}
		return length;
	}
}
