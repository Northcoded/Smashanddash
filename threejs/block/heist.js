import { UseWindow } from './feedback.js';
import {nextJob} from './spree.js';
import { distance } from './layout.js';
import { emit, point } from './events.js';
import { bonus, stock, STREAK } from './twists.js';

export const names = ['SILAS', 'VERN', 'RAFE', 'PERRY'];
const free = p => p.out && p.mode === 'up' && !p.hop && !p.cuffed;
const byCar = (p, car) => distance(p.pos, car.pos) < 3.2 && car.speed < 6;
const note = (type, p) => emit('crew.' + type, { crewId: p.seat, position: point(p.pos) });

// The four riders are the same people in the car, on foot and in the air.
// Input ownership can change without moving anyone or losing their money.
export class Heist {
	constructor(crew, controls, state, hooks) {
		this.crew = crew;
		this.controls = controls;
		this.state = state;
		this.hooks = hooks;
		this.reset();
	}
	reset() {
		this.site=nextJob(this.state.drops??0);
		// The same job doesn't change its mind about what's in store for you
		if (this.dealt !== this.site.id + this.state.drops) { this.dealt = this.site.id + this.state.drops; this.twist = this.hooks.twist?.() ?? null; }
		this.loot = stock(this.site.loot, this.site.extra ?? [], this.twist);
		this.raid = this.told = false; this.run = this.since = this.gone = 0;
		this.safeTime = 0;
		this.timer = Math.max(5, this.site.seconds + (this.twist?.time ?? 0));
		this.alert = false;
		this.trapped = 0;
		this.hauled = false;
		for (const p of this.crew) Object.assign(p, { use: new UseWindow(), cash: 0, haul: false, target: null, cuffed: false, caught: 0, grace: 0, hop: 0, jump: null });
	}
	get robbing() { return this.state.phase === 'rob'; }
	get humansOut() { return this.crew.filter(p => p.out && this.controls.commands[p.seat]); }
	start() {
		this.state.phase = 'rob';
		this.hooks.beam(false);
		emit('job.started', { jobId: this.site.id, position: { ...this.site.curb, y: 0 } });
		for (const p of this.crew) if (!p.out && !this.controls.commands[p.seat]) this.exit(p);
		if (this.twist?.hot) this.alarm();
	}
	// Who needs a door? Drive in, and whatever you run over is yours. You don't get the big prize, and they all hear you
	smash() {
		this.state.phase = 'rob'; this.raid = true; this.gone = 0; this.hooks.beam(false);
		emit('job.started', { jobId: this.site.id, position: { ...this.site.curb, y: 0 } });
		this.alarm(); this.hooks.say('RAM RAID!  •  DRIVE OVER THE CASH', true);
	}
	// What it's worth, with a bit on top for not hanging about
	grab(s, seat, pos) {
		s.taken = true; this.run = this.since < STREAK ? this.run + 1 : 1; this.since = 0; const paid = Math.round(s.amount * bonus(this.run));
		if (s.hot) this.hooks.say(`JACKPOT!  +$${paid}`); else if (this.run > 1) this.hooks.say(`GRAB ×${this.run}  +$${paid}`);
		emit('loot.grabbed', { crewId: seat, amount: paid, safe: false, position: pos }); return paid;
	}
	exit(p) {
		this.hooks.exit(p);
		p.out = true;
		p.hop = 0;
		p.target = null;
		p.vel.set(0, 0, 0);
		p.pace(0, 0);
		note('exited', p);
	}
	alarm() {
		if (this.alert) return;
		this.alert = true;
		this.hooks.alarm();
	}
	leave() {
		this.alarm();
		this.hooks.beam(true);
		this.hooks.escape();
		for (const p of this.crew) p.target = null;
	}
	deposit(p) {
		// The shop's big prize goes on the car, not in the bag
		if (p.haul) { p.haul = false; this.hauled = true; this.hooks.aboard(p); }
		if (!p.cash) return;
		this.state.bag += p.cash;
		emit('loot.loaded', { crewId: p.seat, amount: p.cash, total: this.state.bag });
		p.cash = 0;
	}
	aboard(p) {
		this.deposit(p);
		p.target = null;
		note('aboard', p);
	}
	help(helper, mate) {
		mate.cuffed = false;
		mate.grace = 4;
		mate.caught = 0;
		this.hooks.say(names[mate.seat] + ' IS FREE');
		emit('crew.rescued', { crewId: mate.seat, helperId: helper.seat, position: point(mate.pos) });
	}
	// One action per button edge, even when physics takes multiple substeps.
	actions(car, dt = 1/60) {
		for (const p of this.crew) {
			const cmd = this.controls.commands[p.seat];
			if (!cmd || p.hop || p.cuffed) { p.use.reset(); continue; }
			const close = p.out && byCar(p, car);
			p.use.tick(dt, cmd.action, close);
			if (!p.use.pending && !cmd.send) continue;
			if (!p.out && car.speed >= 2.5) continue;
			if (!p.out) {
				// Give a stranded driver a deliberate exit after the alarm.
				if (cmd.send && this.robbing && this.alert && (this.state.bag || this.hauled) && !this.humansOut.length &&
					this.crew.some(q=>q.out) && !this.crew.some(q=>q.hop)) {
					this.leave();
					break;
				}
				if (this.state.phase === 'pickup' && distance(car.pos, this.site.curb) < 4.5 && car.speed < 2.5) {
					if (cmd.send && !this.controls.commands.includes(null)) {
						this.hooks.say('FULL CREW • PRESS E OR A TO GET OUT');
						continue;
					}
					this.start();
				}
				if (p.use.pending) this.exit(p);
				p.use.reset();
			} else if (p.use.pending && free(p)) {
				const mate = this.crew.find(q => q.cuffed && distance(q.pos, p.pos) < 2.4 && this.hooks.clear(p.pos, q.pos));
				if (mate) { this.help(p, mate); p.use.reset(); }
				else if (p.use.grace && car.speed < 7 && distance(p.pos, car.pos) < 3.95 && this.hooks.clear(p.pos, car.pos)) {
					p.use.reset();
					p.hop = 1;
					p.jump = p.pos.clone();
					p.want.panic = 0;
				}
			}
		}
		this.controls.consume();
	}
	// Supplied to People._mate. False lets the original running dive handle a return.
	steer(p, car, dir, dt, walls) {
		const cmd = this.controls.commands[p.seat];
		p.want.panic = 0;
		if (p.cuffed) {
			p.vel.set(0, 0, 0);
			p.pace(0, 0);
			return true;
		}
		if (cmd) {
			p.target = null;
			const f = +cmd.up - +cmd.down, r = +cmd.right - +cmd.left;
			const speed = (p.haul ? 5.4 : p.cash ? 6.9 : 7.2) / Math.max(1, Math.hypot(f, r));
			const ease = 1 - Math.exp(-dt * (f || r ? 25 : 38));
			p.vel.x += ((dir.x * f - dir.z * r) * speed - p.vel.x) * ease;
			p.vel.z += ((dir.z * f + dir.x * r) * speed - p.vel.z) * ease;
			if (Math.hypot(p.vel.x, p.vel.z) < .06) p.vel.set(0,0,0);
			// Keep the shared screen readable, while always allowing a return.
			if (distance(p.pos, car.pos) > 24 && (p.pos.x - car.pos.x) * p.vel.x + (p.pos.z - car.pos.z) * p.vel.z > 0) p.vel.set(0, 0, 0);
			const running = !!(p.vel.x || p.vel.z);
			if (running) p.face(Math.atan2(p.vel.x, p.vel.z), dt, 14);
			p.move(dt, walls);
			p.pace(0, running ? 1 : 0);
			return true;
		}
		const mate = this.crew.find(q => q.cuffed);
		if (mate) {
			if (distance(p.pos, mate.pos) < 2.1 && this.hooks.clear(p.pos, mate.pos)) this.help(p, mate);
			else {
				const to = this.hooks.route(p.pos, mate.pos);
				p.go(to.x, to.z, 7, dt, walls);
				p.pace(0, 1);
				return true;
			}
		}
		if (!this.robbing || p.cash || p.haul) return false;
		if (!p.target || p.target.taken) {
			// Vern goes for the big prize, unless a player's already on it
			const big = this.hooks.haul && p.seat === 1 && this.loot.find(s => s.safe && !s.taken && !this.humansOut.some(q => distance(q.pos, s) < 3));
			p.target = big || this.loot.find(s => !s.safe && !s.taken && !this.crew.some(q => q.out && q.target === s));
		}
		if (!p.target) return false;
		const to = this.site.way(p.pos, p.target) ?? p.target;
		p.go(to.x, to.z, 6.4, dt, walls);
		p.pace(0, 1);
		return true;
	}
	update(dt, car, police) {
		const players = this.humansOut;
		this.since += dt;
		const indoors = !!this.hooks.indoors?.(car.pos);
		if (this.state.phase === 'pickup' && indoors && car.speed > 2.5 && !this.crew.some(p => p.out)) this.smash();
		if (this.raid && this.robbing) {
			if (indoors) for (const s of this.loot) if (!s.safe && !s.taken && distance(car.pos, s) < 2.9) this.state.bag += this.grab(s, 0, point(car.pos));
			this.gone = indoors ? 0 : this.gone + dt;
			if (this.gone > .35 && !this.crew.some(p => p.out)) {
				if (this.state.bag) { this.raid = false; this.leave(); } else { this.reset(); this.state.phase = 'pickup'; this.hooks.beam(true); }
			}
		}
		if (this.robbing) {
			if (!this.twist?.dark || this.loot.some(s => s.taken)) this.timer = Math.max(0, this.timer - dt);
			if (!this.timer && !this.alert) {
				this.alarm();
				this.hooks.say('ALARM! GET BACK TO THE CAR', true);
			}
			const safe = this.loot.find(s => s.safe);
			const opener = this.crew.find(p => free(p) && (this.controls.commands[p.seat] || p.target === safe) && !safe.taken && distance(p.pos, safe) < 1.35);
			this.safeTime = opener ? Math.min(this.site.hold, this.safeTime + dt) : 0;
			for (const p of this.crew) {
				if (!free(p)) continue;
				const bundle = !p.haul && this.loot.find(s => !s.taken && !(p.target?.safe && !s.safe) && (s.safe ? p === opener && this.safeTime >= this.site.hold : distance(p.pos, s) < 1.1));
				if (bundle && !bundle.safe && this.site.delay) {
					bundle.work=(bundle.work??0)+dt;
					if(bundle.work<this.site.delay) continue;
				}
				if (bundle) {
					if (bundle.safe) bundle.taken = true;
					p.target = null;
					if (bundle.safe && this.hooks.haul) { if (this.hooks.haul(p, bundle.amount)) this.hauled = true; else p.haul = true; }
					else p.cash += bundle.safe ? bundle.amount : this.grab(bundle, p.seat, point(p.pos));
					if (bundle.safe) emit('loot.grabbed', { crewId: p.seat, amount: bundle.amount, safe: true, position: point(p.pos) });
				}
				if (byCar(p, car) && this.hooks.clear(p.pos, car.pos)) this.deposit(p);
			}
			// Cash can cross the sill before the person carrying it.
			if (!this.raid && (this.state.bag || this.hauled) && !this.crew.some(p => p.out)) this.leave();
			else if (!this.raid && !players.length && !this.crew.some(p => p.out) && !this.state.bag && !this.hauled && !this.alert) {
				this.reset();
				this.state.phase = 'pickup';
				this.hooks.beam(true);
			}
		}
		if (!this.alert) return;
		for (const p of this.crew) {
			p.grace -= dt;
			const caught = free(p) && p.grace <= 0 && police.some(c => c.out && c.mode === 'up' && distance(c.pos, p.pos) < 2.95 && this.hooks.clear(p.pos, c.pos));
			if (caught && p.caught < 1.1 && p.caught + dt >= 1.1) note('arrestWarning', p);
			p.caught = caught ? p.caught + dt : 0;
			if (p.caught >= 1.6) {
				p.cuffed = true;
				p.target = null;
				const badges=police.filter(c=>c.out && c.mode==='up' && distance(c.pos,p.pos)<2.95 && this.hooks.clear(p.pos,c.pos)).map(c=>c.badge);
				note('arrested', p);
				if(badges.length>=2) emit('police.incident',{kind:'claim',officerId:badges[0],partnerId:badges[1],crewId:p.seat});
				this.hooks.say(names[p.seat] + ' CUFFED • GET CLOSE TO RESCUE', true);
			}
		}
		const stuck = this.crew.every(p => p.cuffed || !this.controls.commands[p.seat]);
		if (stuck) {
			const rescuer = this.crew.find(p => !p.out && !this.controls.commands[p.seat]);
			if (rescuer && car.speed < 2.5 && !this.crew.some(free)) this.exit(rescuer);
		}
		this.trapped = stuck ? this.trapped + dt : 0;
		if (this.crew.every(p => p.cuffed) || this.trapped > 10) this.hooks.bust();
	}
}
