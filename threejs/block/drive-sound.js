// Original mono source material. All spatial placement happens at playback.
const clamp = x => Math.max(0, Math.min(1, x));
const tau = Math.PI * 2;
const rate = 24000;
const loops = ['engine', 'load', 'road', 'tyres', 'city', 'siren', 'pass', 'hiss'];
// These only exist as recordings. Silent until there are some, except an explosion, which borrows the crash
const recorded = { rain: null, alarm: null, cash: null, cardoor: null, blast: 'crash', brick: 'crash', water: 'metal', fruit: 'wood', shutter: 'metal' };
const hits = ['crash', 'metal', 'wood', 'plastic', 'window', 'glass', 'shelf', 'bumper', 'door', 'horn', 'nitro', 'oil', 'tick', 'bank', 'lost', 'boost', 'bolt'];

function source(ctx, kind, seed) {
	const motor = kind === 'engine' || kind === 'load';
	const loop = loops.includes(kind);
	const length = loop ? 2 : 1.2;
	const fade = loop ? 480 : 0, buffer = ctx.createBuffer(1, rate * length, rate);
	// A loop runs on a little past its end, to blend back into its beginning
	const data = new Float32Array(rate * length + fade);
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
		} else if (kind === 'hiss') {
			// A garden hose with a thumb over it
			y = (n-mid)*.62*(.8+.2*Math.sin(tau*31*t)) + mid*.22;
		} else if (kind === 'nitro' || kind === 'boost') {
			// A valve cracking open, then a jet that roars and tails off. The little one is a short version
			const long = kind === 'nitro' ? 1 : .55, k = t / long, e = Math.min(1, t * 60) * Math.exp(-Math.max(0, k - .55) * 7) * (k < 1.15 ? 1 : 0);
			phase += tau / rate * (150 + 240 * Math.min(1, k * 2.2)); y = Math.tanh(((n - mid) * .42 + mid * 1.25 + bass * 3.1 + .22 * Math.sin(phase) + .12 * Math.sin(phase * 2.02)) * 1.25) * e + (t < .05 ? n * .7 * (1 - t / .05) : 0);
		} else if (kind === 'oil') {
			// Glug, glug, slap
			const g = t * 7.5, a = g % 1, blob = Math.sin(tau * (150 + 210 * a) * t) * Math.exp(-a * 5) * (t < .5 ? 1 : 0), slap = t > .34 ? (mid * 1.5 + bass * 2.5) * Math.exp(-(t - .34) * 13) : 0; y = blob * .55 + slap;
		} else if (kind === 'tick') {
			// Two notes of a cash register bell. Pitch climbs with the chain
			y = (Math.sin(tau * 1046 * t) + .5 * Math.sin(tau * 2093 * t) + .25 * Math.sin(tau * 3141 * t)) * Math.exp(-t * 17) * .42 + n * Math.exp(-t * 240) * .4;
		} else if (kind === 'bank') {
			// The drawer, and a handful of change
			const bell = (Math.sin(tau * 1318 * t) + .6 * Math.sin(tau * 1976 * t) + .3 * Math.sin(tau * 2637 * t)) * Math.exp(-t * 5.5), c = Math.floor(t * 23), coin = t > .16 && t < .75 ? Math.sin(tau * (3400 + 700 * Math.sin(c * 7.1)) * t) * Math.exp(-(t * 23 - c) * 7) : 0, drawer = (bass * 3 + mid) * Math.exp(-t * 26); y = bell * .36 + coin * .16 + drawer * .8;
		} else if (kind === 'lost') {
			phase += tau / rate * (330 - 210 * Math.min(1, t * 2.4)); y = Math.tanh(2.2 * Math.sin(phase)) * Math.exp(-t * 4.2) * .42;
		} else if (kind === 'bolt') {
			// An air wrench: brrrp, clunk
			const on = t < .42 ? 1 : 0, a = (t * 46) % 1; y = on * (Math.exp(-a * 6) * (n * .6 + Math.sin(tau * 620 * t) * .5) + (n - mid) * .14) + (t > .44 ? (Math.sin(tau * 190 * t) * .8 + mid) * Math.exp(-(t - .44) * 30) : 0);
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
	for (let i = 0; i < fade; i++) data[i] = data[i]*i/fade + data[rate*length+i]*(1-i/fade);
	buffer.getChannelData(0).set(data.subarray(0, rate * length));
	return buffer;
}

// A wall and a shutter have sounds of their own. The rest go by what they're made of
const built = e => ['brick', 'shutter'].includes(e.kind) ? e.kind : e.material;

export function drivetrain(speed, lateral, throttle, brake, burn, gear) {
	const shifts = [0, 11, 21, 34, 51];
	if (gear < 3 && speed > shifts[gear+1]) gear++;
	else if (gear && speed < shifts[gear]-2) gear--;
	const rpm = clamp(.16 + .79*speed/shifts[gear+1] + .08*throttle + (burn ? .65 : 0));
	const slip = Math.max(clamp((Math.abs(lateral)-1.6)/6), brake ? clamp(speed/12) : 0, burn ? 1 : 0);
	return { gear, rpm, slip };
}

export class DriveSound {
	constructor(voices, events, pack, kit) {
		this.kit = kit;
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
		on('street.impact', e => ({ hydrant: 'water', market: 'fruit' })[e.kind] ?? (e.material === 'rubber' ? 'plastic' : e.material), e => clamp(e.speed / 11));
		on('building.cracked', e=>built(e), ()=>.32);
		on('building.breached', e=>built(e), ()=>.87);
		on('building.collapse', ()=>'crash', ()=>1);
		on('store.broken', e => e.kind, () => .85);
		on('street.blast', ()=>'blast', ()=>1);
		on('cargo.hit', e=>({swan:'glass',crates:'window',atm:'metal'})[e.kind], e=>e.kind==='atm'?.35+.6*e.force:.9);
		on('cargo.lost', e=>e.kind==='swan'?'window':'crash', ()=>.8);
		on('cargo.loaded', ()=>'bumper', ()=>.7);
		on('vehicle.landed', ()=>'metal', e=>clamp(e.speed/12));
		on('loot.grabbed', ()=>'cash', ()=>.7);
		on('crew.exited', ()=>'cardoor', ()=>.6);
		on('crew.aboard', ()=>'cardoor', ()=>.6);
		on('vehicle.rattle', ()=>'metal', ()=>.56);
		on('vehicle.glass', ()=>'glass', ()=>.78);
		on('vehicle.partLost', e => ({ hood: 'door', trunk: 'door', roof: 'crash', wheel: 'metal' })[e.part] ?? e.part, () => .77);
		on('vehicle.crash', () => 'crash', e => clamp(e.impactSpeed/15));
		on('police.collision', () => 'metal', () => .65);
		on('gadget.used', e => e.kind, e => e.kind === 'nitro' ? 1 : .8);
		on('police.slipped', () => 'bumper', () => .5);
		on('person.burst', () => 'oil', () => 1);
		on('slide.boost', () => 'boost', () => .7);
		on('hustle.bank', () => 'bank', () => .85);
		on('hustle.lost', () => 'lost', () => .7);
		events.addEventListener('hustle.add', ({ detail: e }) => this.hit('tick', e.position, .55, 2 ** (Math.min(14, e.count - 1) / 12)), { signal: this.controller.signal });
		// The film at the end has its own sound: every hit again, and the tape running fast in between
		events.addEventListener('film.hit', ({ detail: e }) => { for (const [cue, level, pitch] of { cop: [['crash', 1, .8], ['window', .8, 1]], eject: [['window', .9, 1], ['bumper', .6, .9]], slip: [['bumper', .6, 1]], wall: [['crash', 1, .7], ['wood', .8, .9]], blast: [['crash', 1, .55], ['metal', .9, .6]], shop: [['window', 1, .9], ['shelf', .8, 1]], crash: [['crash', .8, 1]], person: [['bumper', .8, .75]], gore: [['oil', 1, .8], ['bumper', .8, .6]], bits: [['plastic', .6, 1]], miss: [['boost', .4, 1.5]], loot: [['bank', .8, 1]] }[e.kind] ?? []) this.hit(cue, this.v.ear, level, pitch * (e.slow ? .72 : 1), true); }, { signal: this.controller.signal });
		events.addEventListener('film.skip', ({ detail: e }) => this.hit('boost', this.v.ear, .5, 1.1 / e.seconds, true), { signal: this.controller.signal });
		// On the pick screen, where everything else has gone quiet
		events.addEventListener('part.fitted', ({ detail: e }) => this.hit('bolt', e.position, .9, 1, true), { signal: this.controller.signal });
	}
	// Make the built-in hits a few at a time once sound is on, so none of them is made in the middle of a crash
	warm() {
		if (this.warming) return; this.warming = true;
		const next = () => { const cue = hits.find(q => !this.buffers.has(q) && !this.kit?.takes.has(q)); if (cue) { this.buffer(cue); setTimeout(next, 120); } };
		Promise.resolve(this.kit?.ready).then(() => setTimeout(next, 300));
	}
	buffer(cue) {
		if (!this.buffers.has(cue)) this.buffers.set(cue, source(this.v.ctx, cue, this.buffers.size+13));
		return this.buffers.get(cue);
	}
	hit(cue, position, level, pitch = 0, alone = false) {
		const v = this.v;
		if (!position || !v.ear || !alone && !this.sources.size || v.mode === 'off' || v.ctx?.state !== 'running') return;
		const now = v.ctx.currentTime;
		if (now - (this.last.get(cue) ?? -1) < .085 || this.hits.size >= 12 || level < .08) return;
		const sample = this.pack?.loaded.get(cue) ?? (take => take && { buffer: take })(this.kit?.hit(cue));
		if (!sample && cue in recorded) return recorded[cue] ? this.hit(recorded[cue], position, level) : undefined;
		this.last.set(cue, now);
		const node = v.ctx.createBufferSource(), gain = v.ctx.createGain();
		node.buffer = sample?.buffer ?? this.buffer(cue);
		node.playbackRate.value = pitch || .9 + (now*3.719 % 1)*.17;
		gain.gain.value = level * (cue === 'crash' || cue === 'blast' ? 1 : sample ? .78 : .52);
		node.connect(gain).connect(v._spot({ pos: v.ear.clone().copy(position) }, 'effects'));
		node.onended = () => this.hits.delete(node);
		this.hits.add(node);
		node.start();
		if (cue === 'crash' || cue === 'blast') this.duckUntil = now + .28;
	}
	layer(cue, volume, speed, pan = 0) {
		const ctx = this.v.ctx, now = ctx.currentTime;
		const audition = this.pack?.loaded.get(cue), sample = audition?.buffer ?? this.kit?.loop(cue);
		if (!sample && cue in recorded) return;
		let layer = this.sources.get(cue);
		if (!layer && !volume) return;
		if (!layer || layer.sample !== sample) {
			if (layer) {
				layer.gain.gain.setTargetAtTime(0, now, .01);
				layer.node.stop(now+.05);
			}
			const node = ctx.createBufferSource(), gain = ctx.createGain(), stereo = ctx.createStereoPanner();
			node.loop = true;
			node.buffer = sample ?? this.buffer(cue);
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
	// alarm: where the shop's bell is, while it's ringing
	update(car, wheel, police, wet, slow, traffic = [], alarm = null, spray = null) {
		const v = this.v;
		if (v.mode === 'off' || v.ctx?.state !== 'running') return this.clear();
		this.kit?.unlock(v.ctx); this.warm();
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
		this.layer('tyres', near*slip*(wet ? .30 : .40), (.81+.27*slip+.08*clamp(speed/24))*scale);
		this.layer('road', near*clamp(speed/25)*(wet ? .25 : .16), (.62+.66*clamp(speed/30))*scale);
		this.layer('city', loud*.078, 1);
		this.layer('rain', wet ? loud*.15 : 0, 1);
		this.layer('alarm', alarm ? loud*.42/(1+(v.ear.distanceTo(alarm)/16)**2) : 0, 1, alarm ? Math.max(-1,Math.min(1,v.side(alarm))) : 0);
		this.layer('hiss', spray ? loud*.30*spray.level/(1+(v.ear.distanceTo(spray.at)/16)**2) : 0, 1.05+.35*(spray?.level??0), spray ? Math.max(-1,Math.min(1,v.side(spray.at))) : 0);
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
