// Original mono source material. All spatial placement happens at playback.
const clamp = x => Math.max(0, Math.min(1, x));
const tau = Math.PI * 2;
const rate = 24000;
const loops = ['engine', 'load', 'road', 'tyres', 'city', 'siren', 'pass'];

function source(ctx, kind, seed) {
	const motor = kind === 'engine' || kind === 'load';
	const loop = loops.includes(kind);
	const length = loop ? 2 : 1.2;
	const buffer = ctx.createBuffer(1, rate * length, rate);
	const data = buffer.getChannelData(0);
	const random = () => (seed = seed * 16807 % 2147483647) / 1073741824 - 1;
	const fire = [1,.58,.87,.47,.81,.68,.97,.52];
	let bass = 0, mid = 0, rumble = 0, phase = 0;
	const metal = ['metal','bumper','door','crash','shelf'].includes(kind);
	const glass = kind === 'window' || kind === 'glass';
	const hard = kind === 'crash';
	const body = hard ? 47 : metal ? 103 : kind === 'wood' ? 170 : 85;
	const ring = glass ? 3180 : metal ? 714 : kind === 'plastic' ? 380 : 225;
	for (let i = 0; i < data.length; ++i) {
		const t = i / rate, n = random();
		bass += .055 * (n - bass);
		mid += .32 * (n - mid);
		rumble += .018 * (n - rumble);
		let y;
		if (motor) {
			// Eight exhaust pulses every two crank revolutions. Unequal banks,
			// intake hiss and a short pipe resonance break up the steady pitch.
			const hot = kind === 'load';
			const cycle = t * (hot ? 192 : 64) + .07 * Math.sin(tau * 2 * t);
			const a = cycle % 1, pulse = fire[Math.floor(cycle) % 8];
			const pipe = Math.sin(tau * (1.1 * a + .11 * Math.sin(3 * a)));
			y = Math.tanh(pulse * Math.exp(-3.8*a) * (pipe * 3.2 + mid * (hot ? 3 : 1))
				+ .35 * Math.sin(tau * cycle / 2) + bass * (hot ? 1.55 : .8));
		} else if (kind === 'horn') {
			const tone = Math.sin(tau*394*t) + .84*Math.sin(tau*493*t);
			y = Math.tanh(2*tone)*Math.min(1, t*75)*Math.exp(-Math.max(0,t-.26)*29);
		} else if (kind === 'pass') {
			y = bass*1.9 + .15*n + .16*Math.sin(tau*107*t);
		} else if (kind === 'tyres') {
			phase += tau / rate * (910 + 87*Math.sin(13*t) + 31*Math.sin(47*t) + 330*bass);
			y = (.31*Math.sin(phase) + .17*Math.sin(1.43*phase) + mid*.65 + .09*n) * (.8 + .18*Math.sin(33*t));
		} else if (kind === 'road') y = bass * 1.7 + .12 * (n-mid);
		else if (kind === 'city') y = rumble * (2.3 + .7*Math.sin(tau*t)) + .14*mid;
		else if (kind === 'siren') {
			phase += tau/rate * (850 - 265*Math.cos(Math.PI*t));
			y = .43*Math.sin(phase) + .09*Math.sin(phase*3);
		} else {
			// A short falling body resonance, followed by several lighter impacts.
			const thud = Math.sin(tau * (body*t + 2.1*(1-Math.exp(-49*t)))) * Math.exp(-t*(hard ? 11 : 24));
			const attack = Math.exp(-t*48) * (mid + .24*n);
			const k = Math.floor(t*16);
			const tick = Math.exp(-(t*16-k)*5) * Math.exp(-t*(glass ? 4 : metal ? 6 : 13));
			const debris = (Math.sin(tau*t*ring*(1 + .15*Math.sin(k*13))) + n) * tick;
			y = Math.tanh((glass ? .13 : 1.45)*thud + attack + (glass ? .76 : metal ? .39 : .14)*debris
				+ (hard ? 5.2*bass + mid : glass ? n-mid : 1.9*bass) * Math.exp(-t*(hard ? 8 : 13)));
		}
		data[i] = y;
	}
	if (loop && !motor) {
		const fade = 480;
		for (let i = 0; i < fade; i++) data[i] = data[i]*i/fade + data[data.length-fade+i]*(1-i/fade);
	}
	return buffer;
}

export function drivetrain(speed, lateral, throttle, brake, burn, gear) {
	const shifts = [0, 11, 21, 34, 51];
	if (gear < 3 && speed > shifts[gear+1]) gear++;
	else if (gear && speed < shifts[gear]-2) gear--;
	const rpm = clamp(.16 + .79*speed/shifts[gear+1] + .08*throttle + (burn ? .65 : 0));
	const slip = Math.max(clamp((Math.abs(lateral)-1.6)/6), brake ? clamp(speed/12) : 0, burn ? 1 : 0);
	return { gear, rpm, slip };
}

export class DriveSound {
	constructor(voices, events, pack) {
		this.v = voices;
		this.pack = pack;
		this.sources = new Map();
		this.buffers = new Map();
		this.hits = new Set();
		this.last = new Map();
		this.gear = 0;
		this.nextHorn = 0;
		this.controller = new AbortController();
		const on = (type, cue, strength) => events.addEventListener(type, ({ detail: e }) =>
			this.hit(cue(e), e.position, strength(e)), { signal: this.controller.signal });
		on('street.impact', e => e.material, e => clamp(e.speed / 11));
		on('building.cracked', e=>e.material, ()=>.32);
		on('building.breached', e=>e.material, ()=>.87);
		on('building.collapse', ()=>'crash', ()=>1);
		on('store.broken', e => e.kind, () => .85);
		on('street.blast', ()=>'crash', ()=>1);
		on('vehicle.rattle', ()=>'metal', ()=>.56);
		on('vehicle.glass', ()=>'glass', ()=>.78);
		on('vehicle.partLost', e => e.part, () => .77);
		on('vehicle.crash', () => 'crash', e => clamp(e.impactSpeed/15));
		on('police.collision', () => 'metal', () => .65);
	}
	buffer(cue) {
		if (!this.buffers.has(cue)) this.buffers.set(cue, source(this.v.ctx, cue, this.buffers.size+13));
		return this.buffers.get(cue);
	}
	hit(cue, position, level) {
		const v = this.v;
		if (!position || !v.ear || !this.sources.size || v.mode === 'off' || v.ctx.state !== 'running') return;
		const now = v.ctx.currentTime;
		if (now - (this.last.get(cue) ?? -1) < .085 || this.hits.size >= 12 || level < .08) return;
		this.last.set(cue, now);
		const sample = this.pack?.loaded.get(cue);
		const node = v.ctx.createBufferSource(), gain = v.ctx.createGain();
		node.buffer = sample?.buffer ?? this.buffer(cue);
		node.playbackRate.value = .9 + (now*3.719 % 1)*.17;
		gain.gain.value = level * (cue === 'crash' ? 1 : sample ? .78 : .52);
		node.connect(gain).connect(v._spot({ pos: v.ear.clone().copy(position) }, 'effects'));
		node.onended = () => this.hits.delete(node);
		this.hits.add(node);
		node.start();
		if (cue === 'crash') this.duckUntil = now + .28;
	}
	layer(cue, volume, speed, pan = 0) {
		const ctx = this.v.ctx, now = ctx.currentTime;
		const sample = this.pack?.loaded.get(cue);
		let layer = this.sources.get(cue);
		if (!layer && !volume) return;
		if (!layer || layer.sample !== sample) {
			if (layer) {
				layer.gain.gain.setTargetAtTime(0, now, .01);
				layer.node.stop(now+.05);
			}
			const node = ctx.createBufferSource(), gain = ctx.createGain(), stereo = ctx.createStereoPanner();
			node.loop = true;
			node.buffer = sample?.buffer ?? this.buffer(cue);
			gain.gain.value = 0;
			node.playbackRate.value = speed;
			node.connect(gain).connect(stereo).connect(this.v.out);
			node.start();
			this.sources.set(cue, layer = { node, gain, stereo, sample });
		}
		layer.gain.gain.setTargetAtTime(volume, now, .05);
		layer.node.playbackRate.setTargetAtTime(speed, now, .055);
		layer.stereo.pan.setTargetAtTime(pan, now, .08);
	}
	update(car, wheel, police, wet, slow, traffic = []) {
		const v = this.v;
		if (v.mode === 'off' || v.ctx?.state !== 'running') return this.clear();
		const velocity = car.body.linvel(), f = car.forward();
		const speed = Math.hypot(velocity.x, velocity.z);
		const power = wheel.up || (wheel.down && car.forwardSpeed < 1) ? 1 : 0;
		const { gear, rpm, slip } = drivetrain(speed, velocity.x*f.z - velocity.z*f.x, power, wheel.handbrake, car.burning, this.gear);
		this.gear = gear;
		const scale = slow ? .64 : 1;
		const loud = v.ctx.currentTime < this.duckUntil ? .32 : v.live.length ? .55 : 1;
		const load = clamp((rpm-.26)*1.7) * (.48+.52*power);
		const distance = car.group.position.distanceTo(v.ear);
		const near = loud / (1 + (distance/22)**2);
		const {radiator=0,wheel:rim=0,exhaust=0}=car.damage ?? {};
		const sputter=1-radiator*.27*Math.max(0,Math.sin(v.ctx.currentTime*17))**5;
		this.layer('engine', near*(.25-.18*load)*sputter, (.5+rpm*1.7)*scale*(.93+.07*sputter));
		if(rim>.24 && speed>3 && v.ctx.currentTime>=(this.nextKnock??0)) {
			this.hit('metal',car.group.position,.34*rim);
			this.nextKnock=v.ctx.currentTime+Math.max(.15,2.25/speed);
		}
		this.layer('load', near*load*(.34+.26*exhaust), (.42+rpm*.94)*scale);
		this.layer('tyres', near*slip*(wet ? .18 : .24), (.81+.27*slip+.08*clamp(speed/24))*scale);
		this.layer('road', near*clamp(speed/25)*(wet ? .25 : .16), (.62+.66*clamp(speed/30))*scale);
		this.layer('city', loud*.078, 1);
		// Track the closest moving civilian car, with approach and recession.
		let closest = null, dist = 19;
		for (const other of traffic) {
			if (other.off || !(other.v > 3)) continue;
			const pos = other.body.translation(), range = v.ear.distanceTo(pos);
			if (range < dist) { closest = other; dist = range; }
		}
		let pan = 0, closing = 0;
		if (closest) {
			const pos = closest.body.translation(), other = closest.body.linvel();
			pan = Math.max(-1, Math.min(1, v.side(pos)));
			closing = ((pos.x-v.ear.x)*(velocity.x-other.x) + (pos.z-v.ear.z)*(velocity.z-other.z)) / Math.max(dist,1);
			if (dist < 7 && closing > 12 && v.ctx.currentTime > this.nextHorn) {
				this.hit('horn', pos, .39);
				this.nextHorn = v.ctx.currentTime + 4;
			}
		}
		this.layer('pass', loud*.28*(1-dist/19)**2, (.78 + .42*clamp((closing+30)/60))*scale, pan);
		const d = police ? police.distanceTo(v.ear) : Infinity;
		this.layer('siren', loud*.14/(1+(d/23)**2), scale, police ? Math.max(-1,Math.min(1,v.side(police))) : 0);
	}
	clear() {
		for (const { node } of this.sources.values()) node.stop();
		for (const node of this.hits) node.stop();
		this.sources.clear();
		this.hits.clear();
		this.last.clear();
		this.gear = this.duckUntil = this.nextHorn = this.nextKnock = 0;
	}
	dispose() { this.clear(); this.controller.abort(); }
}
