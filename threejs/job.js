// One robbery from start to finish: pull in, everyone piles out, fill the bag, get back in, lose the cops.
// You run one person. The rest of the crew grab cash on their own.
import * as THREE from 'three';
import { STATE } from './crew.js';

const RUN = { player: 6.2, crew: 3.3 };
const CARRY = { player: 3, crew: 1 };     // bundles in hand
const GRAB_TIME = { player: 0.22, crew: 3 };
const HOP_IN = { near: 5, slow: 11, hear: 28 };   // crew run to the car, and jump in if it's slow enough
const NEAR_CAR = 3.6;
const ALARM_AFTER = 7;                    // seconds the clerk needs alone
const GUARD_RANGE = 3.4;
const NAMES = ['The driver', 'The mechanic', 'The lookout', 'The gunner'];
const WRECK_PAY = 100;
const FREE = { crew: 1.7, mash: 0.2, self: 0.055, fade: 0.12 };   // seconds for crew to break cuffs, share per key press
const BUST = { range: 8, slow: 3, time: 6.5 };
const ESCAPE = { fromCops: 48, time: 4 };
const PHONED_IN = 45;                     // metres from the store before someone calls the cops anyway

export class Job {
	constructor({ scene, def, station, car, crew, cops, hud, save, gadgets, wreck }) {
		Object.assign(this, { scene, def, station, car, crew, cops, hud, save, gadgets, wreck });
		this.me = crew[0];
		this.bundleValue = 25;
		this.people = crew.map((c) => ({ c, mine: c === this.me, pos: new THREE.Vector3(), yaw: 0, hands: [], wait: 0, spot: null, cuffed: null, jailed: false, free: 0, safe: 0 }));
		cops.people = this.people;
		cops.onCuff = (p) => hud.toast(p.mine ? "You're cuffed! Mash E" : `${this._name(p)} is being arrested!`, true);
		cops.onSpill = () => hud.toast('Prisoner loose! Go get them');
		cops.onBackup = () => hud.toast('Backup has arrived', true);
		cops.onJail = (p) => this._lost(p);
		cops.onWreck = () => {
			this.wrecks++;
			hud.toast(cops.remaining ? 'Cop wrecked!' : 'All cops wrecked!');
			gadgets.reward();
		};
		const cash = new THREE.MeshStandardMaterial({ color: 0x4fc46a, emissive: 0x2c8f45, emissiveIntensity: 0.5, roughness: 0.7 });
		const band = new THREE.MeshStandardMaterial({ color: 0xfff3cf });
		const wad = new THREE.BoxGeometry(0.46, 0.17, 0.27), strip = new THREE.BoxGeometry(0.13, 0.18, 0.28);
		this.newBundle = () => {
			const g = new THREE.Group();
			g.add(new THREE.Mesh(wad, cash), new THREE.Mesh(strip, band));
			g.children.forEach((m) => { m.castShadow = true; });
			scene.add(g);
			return g;
		};
		// The spot to park in.
		this.pad = new THREE.Mesh(new THREE.RingGeometry(2.6, 3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, depthWrite: false, fog: false }));
		this.pad.position.copy(station.toWorld(station.parkAt)).setY(0.09);
		// Floats over the clerk while they're reaching for the alarm.
		this.alert = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xff3b30, depthTest: false, transparent: true, fog: false }));
		this.alert.renderOrder = 6;
		scene.add(this.pad, this.alert);
		this.bundles = [];
		this.reset();
	}

	reset() {
		for (const b of this.bundles) this.scene.remove(b);
		this.bundles = [];
		this.spots = this.station.cash.map((s) => ({ ...s, stack: [] }));
		for (const s of this.spots) {
			for (let k = 0; k < s.count; k++) {
				const b = this.newBundle();
				b.position.copy(this.station.toWorld(s.at)).setY(s.y + k * 0.19);
				b.rotation.y = -Math.PI / 2 + ((k * 7) % 5 - 2) * 0.08;
				s.stack.push(b);
				this.bundles.push(b);
			}
		}
		for (const p of this.people) Object.assign(p, { hands: [], spot: null, wait: 0, cuffed: null, jailed: false, free: 0, safe: 0, mine: p === this.people[0] });
		this.me = this.people[0].c;
		this.wrecks = 0;
		this.gadgets.reset();
		this.tossed = [];
		this.phase = 'arrive';
		this.bag = 0;
		this.robTime = 0;
		this.timeLeft = this.def.timer_seconds;
		this.nerve = 0;
		this.alarm = false;
		this.leaving = false;
		this.leftAt = null;
		this.bust = 0;
		this.clear = 0;
		this.pad.visible = true;
		this.station.setRoof(true);
		this.cops.leave();
		this.hud.result(null);
		this.hud.toast(`${this.def.name}: ${this.def.goal}`);
	}

	get full() { return this.bag >= this.def.bag_limit; }
	get my() { return this.people.find((p) => p.mine); }
	_name(p) { return NAMES[this.people.indexOf(p)]; }

	// Someone's been locked up. If it was you, you carry on as whoever's left.
	_lost(p) {
		for (const b of p.hands) b.visible = false;
		p.hands = [];
		const next = this.people.find((q) => !q.jailed && q.c.state === STATE.HELD) ?? this.people.find((q) => !q.jailed);
		if (p.mine && next) {
			p.mine = false;
			next.mine = true;
			this.me = next.c;
			this.hud.toast(`Taken away! You're now ${this._name(next).toLowerCase()}`, true);
		} else this.hud.toast(`${this._name(p)} is gone. Wreck that car to get them back`, true);
	}

	// G: from the car, pull in the nearest person outside, cuffed or not.
	grab() {
		if (this.phase !== 'escape' || this.me.state !== STATE.HELD) return;
		for (const p of this.people) {
			const cuffed = p.cuffed;
			if (!p.jailed && p.c.tryGrab(this.car)) { if (cuffed) this.cops.free(p); return; }
		}
	}

	get onFoot() { return this.me.state === STATE.WALKING; }
	get robbing() { return this.phase === 'rob'; }

	// E: jump out at the store, or get back in.
	action() {
		if (this.phase === 'rob' || this.phase === 'escape') {
			// Break someone's cuffs, or fight your own.
			const me = this.my;
			if (me.cuffed) return this._pry(me, FREE.self);
			if (this.onFoot) {
				const mate = this.people.find((p) => p !== me && p.cuffed && p.pos.distanceTo(me.pos) < 2.4);
				if (mate) return this._pry(mate, FREE.mash);
			}
		}
		if (this.phase === 'escape' && this.onFoot && this._toCar(this.my) < NEAR_CAR) return this.me.stepIn();
		if (this.phase === 'arrive') {
			const at = this.station.toLocal(this.car.group.position);
			if (this.car.horizontalSpeed() > 3 || !this.station.canPark(at) || this.crew.some((c) => c.isOut)) return;
			this.phase = 'rob';
			this.pad.visible = false;
			this.station.setRoof(false);
			this.people.forEach((p) => {
				const side = Math.sign(p.c.seat.x);
				p.pos.copy(this.car.group.localToWorld(new THREE.Vector3(side * 1.6, 0, p.c.seat.z * 1.6))).setY(0);
				p.yaw = Math.atan2(-side, 0);
				p.c.stepOut();
			});
			this.hud.toast('Go, go, go!');
		} else if (this.phase === 'rob' && this.onFoot) {
			const me = this.my;
			if (this._toCar(me) > NEAR_CAR || this.robTime < 1.5) return;
			this._empty(me);
			this.me.stepIn();
			this.leaving = true;
			this.hud.toast('Everybody in!');
		}
	}

	_pry(p, share) {
		p.free += share;
		if (p.free >= 1) { this.cops.free(p); this.hud.toast(p.mine ? 'Broke free!' : `${this._name(p)} is free!`); }
	}

	// Crew run to anyone being arrested nearby. Returns true if they're busy with that.
	_rescue(p, dt) {
		const mate = this.people.filter((q) => q !== p && q.cuffed && q.pos.distanceTo(p.pos) < 30).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
		if (!mate) return false;
		if (p.pos.distanceTo(mate.pos) > 1.5) this._run(p, mate.pos, RUN.crew * 1.25, dt);
		else { p.moving = false; this._pry(mate, dt / FREE.crew); }
		return true;
	}

	_steer(p, input, ahead, dt) {
		const f = (input.up ? 1 : 0) - (input.down ? 1 : 0), s = (input.right ? 1 : 0) - (input.left ? 1 : 0);
		this._move(p, ahead.x * f - ahead.z * s, ahead.z * f + ahead.x * s, RUN.player, dt);
	}

	// Where everyone is, and getting back on their feet after a tumble.
	_track(dt) {
		for (const p of this.people) {
			p.safe = Math.max(0, p.safe - dt);
			if (p.cuffed) p.free = Math.max(0, p.free - FREE.fade * dt);
			if (!p.c.isOut || p.c.state === STATE.WALKING) continue;
			const t = p.c.torsoBody.translation();
			p.pos.set(t.x, 0, t.z);
			if (p.c.state === STATE.STANDING) p.c.stepOut();
		}
	}

	_toCar(p) {
		return Math.hypot(p.pos.x - this.car.group.position.x, p.pos.z - this.car.group.position.z);
	}

	// Hands into the bag.
	_empty(p) {
		for (const b of p.hands) {
			// Tossed into the car
			this.tossed.push({ b, from: b.position.clone(), u: -0.12 * this.tossed.length });
			this.bag = Math.min(this.def.bag_limit, this.bag + this.bundleValue);
		}
		if (p.hands.length) this.hud.pop(`+$${p.hands.length * this.bundleValue}`);
		p.hands = [];
	}

	// Moves someone, sliding round walls, shelves, pumps and the car.
	_move(p, dx, dz, speed, dt) {
		const len = Math.hypot(dx, dz);
		p.moving = len > 0.01;
		if (!p.moving) return;
		p.pos.x += (dx / len) * speed * dt;
		p.pos.z += (dz / len) * speed * dt;
		const want = Math.atan2(dx, dz);
		p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * (1 - Math.exp(-14 * dt));
		const r = 0.34, l = this.station.toLocal(p.pos);
		for (const [x0, x1, z0, z1] of this.station.walls) {
			const cx = Math.max(x0, Math.min(x1, l.x)), cz = Math.max(z0, Math.min(z1, l.z));
			let ox = l.x - cx, oz = l.z - cz;
			const d = Math.hypot(ox, oz);
			if (d >= r) continue;
			if (d > 1e-4) { l.x = cx + (ox / d) * r; l.z = cz + (oz / d) * r; }
			else {
				const out = [[l.x - x0, -1, 0], [x1 - l.x, 1, 0], [l.z - z0, 0, -1], [z1 - l.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
				l.x += out[1] * (out[0] + r); l.z += out[2] * (out[0] + r);
			}
		}
		p.pos.copy(this.station.toWorld(l));
		// Buildings that are still standing
		const atStore = p.pos.distanceTo(this.station.toWorld(this.station.clerk)) < 24;
		if (!atStore) for (const o of this.wreck.near(p.pos, 2)) {
			if (o.prop || o.crop || o.cells) continue;
			const { min, max } = o.bounds, x = p.pos.x, z = p.pos.z;
			if (x < min.x - r || x > max.x + r || z < min.z - r || z > max.z + r) continue;
			const out = [[x - min.x + r, -1, 0], [max.x + r - x, 1, 0], [z - min.z + r, 0, -1], [max.z + r - z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
			p.pos.x += out[1] * out[0];
			p.pos.z += out[2] * out[0];
		}
		// The car, as a box.
		const c = this.car.group.worldToLocal(p.pos.clone());
		if (Math.abs(c.x) < 1.3 && Math.abs(c.z) < 2.25) {
			if (1.3 - Math.abs(c.x) < 2.25 - Math.abs(c.z)) c.x = Math.sign(c.x || 1) * 1.3; else c.z = Math.sign(c.z || 1) * 2.25;
			p.pos.copy(this.car.group.localToWorld(c)).setY(0);
		}
	}

	// Runs to a point on the ground, going round the car rather than into it.
	_run(p, to, speed, dt) {
		const local = (v) => this.car.group.worldToLocal(v.clone().setY(0)).setY(0);
		const a = local(p.pos), b = local(to);
		// Does a straight line cut through the car?
		const cuts = (s, e) => {
			let t0 = 0, t1 = 1;
			for (const [u, v, h] of [[s.x, e.x, 1.4], [s.z, e.z, 2.35]]) {
				const d = v - u;
				if (Math.abs(d) < 1e-4) { if (Math.abs(u) > h) return false; continue; }
				t0 = Math.max(t0, Math.min((-h - u) / d, (h - u) / d));
				t1 = Math.min(t1, Math.max((-h - u) / d, (h - u) / d));
			}
			return t0 < t1;
		};
		let aim = to;
		// b sits inside the car when they're running to the car itself: then just run to it.
		if (Math.hypot(b.x, b.z) > 1.5 && cuts(a, b)) {
			// Go by the corners: the shortest way round that doesn't cut through.
			const corners = [[-1.8, -2.8], [1.8, -2.8], [1.8, 2.8], [-1.8, 2.8]].map(([x, z]) => new THREE.Vector3(x, 0, z));
			let best = Infinity;
			for (const c of corners) {
				if (c.distanceTo(a) < 0.35 || cuts(a, c)) continue;
				const cost = c.distanceTo(a) + c.distanceTo(b) + (cuts(c, b) ? 4 : 0);
				if (cost < best) { best = cost; aim = this.car.group.localToWorld(c.clone()); }
			}
		}
		this._move(p, aim.x - p.pos.x, aim.z - p.pos.z, speed, dt);
	}

	// Walks toward a spot in the station, using the door when it's on the other side of the glass.
	_walkTo(p, goal, speed, dt) {
		const here = this.station.toLocal(p.pos), { doorIn, doorOut, inside, aisle } = this.station;
		let next = goal;
		if (inside(here) !== inside(goal)) {
			const [first, then] = inside(here) ? [doorIn, doorOut] : [doorOut, doorIn];
			const lined = Math.abs(here.x - first.x) < 0.7 && Math.abs(here.z - first.z) < 1.4;
			next = lined ? then : first;
		} else if (inside(here) && (here.z > aisle.z) !== (goal.z > aisle.z) && Math.min(here.x, goal.x) < aisle.x) {
			// Go round the end of the shelves.
			next = { x: aisle.x, z: Math.abs(here.x - aisle.x) > 0.35 ? here.z : goal.z };
		}
		const a = this.station.toWorld(next);
		this._run(p, a, speed, dt);
	}

	_grabFrom(p, dt) {
		const kind = p.mine ? 'player' : 'crew';
		if (p.hands.length >= CARRY[kind]) return;
		const l = this.station.toLocal(p.pos);
		const s = this.spots.find((s) => s.stack.length && Math.hypot(s.stand.x - l.x, s.stand.z - l.z) < 1.15);
		if (!s) { p.wait = 0; return; }
		p.wait += dt;
		if (p.wait < GRAB_TIME[kind]) return;
		p.wait = 0;
		p.hands.push(s.stack.pop());
	}

	_crewMember(p, dt) {
		const loot = this.spots.some((s) => s.stack.length);
		const coming = this.people.reduce((n, q) => n + q.hands.length, 0) * this.bundleValue;
		const done = !loot || this.bag + coming >= this.def.bag_limit;
		if (this.leaving || p.hands.length >= CARRY.crew || (done && p.hands.length) || (done && !p.hands.length)) {
			p.spot = null;
			if (this._toCar(p) < NEAR_CAR - 0.6) {
				p.moving = false;
				this._empty(p);
				if (this.leaving) p.c.stepIn();
			} else this._walkTo(p, this.station.toLocal(this.car.group.position), RUN.crew * (this.leaving ? 1.35 : 1), dt);
			return;
		}
		if (!p.spot?.stack.length) {
			// Nearest cash that nobody else is heading for.
			const l = this.station.toLocal(p.pos);
			const taken = (s) => this.people.filter((q) => q !== p && q.spot === s).length * 6;
			p.spot = this.spots.filter((s) => s.stack.length).sort((a, b) => a.stand.distanceTo(l) + taken(a) - b.stand.distanceTo(l) - taken(b))[0];
		}
		const l = this.station.toLocal(p.pos);
		if (Math.hypot(p.spot.stand.x - l.x, p.spot.stand.z - l.z) > 0.5) this._walkTo(p, p.spot.stand, RUN.crew, dt);
		else p.moving = false;
	}

	// input is the shared control state. toCamera turns it into ground directions.
	update(dt, input, ahead) {
		const carPos = this.car.group.position;

		if (this.phase === 'rob' || this.phase === 'escape') this._track(dt);

		if (this.phase === 'rob') {
			this.robTime += dt;
			for (const p of this.people) {
				if (p.c.state !== STATE.WALKING) continue;
				if (p.cuffed) { p.c.walk(p.pos, p.yaw, p.cuffed.act === 'drag', false, dt, true); continue; }
				if (!p.mine && this._rescue(p, dt)) { p.c.walk(p.pos, p.yaw, p.moving, p.hands.length > 0, dt); continue; }
				if (p.mine) {
					this._steer(p, input, ahead, dt);
					if (p.hands.length && this._toCar(p) < NEAR_CAR - 0.6) this._empty(p);
				} else this._crewMember(p, dt);
				if (p.c.state === STATE.WALKING) this._grabFrom(p, dt);
				p.c.walk(p.pos, p.yaw, p.moving, p.hands.length > 0, dt);
			}

			// The clerk goes for the alarm when nobody's watching.
			const clerk = this.station.toWorld(this.station.clerk);
			const watched = this.people.some((p) => p.c.state === STATE.WALKING && Math.hypot(p.pos.x - clerk.x, p.pos.z - clerk.z) < GUARD_RANGE);
			if (!this.alarm) {
				this.nerve = Math.max(0, this.nerve + (watched ? -2.5 : 1) * dt);
				if (this.nerve >= ALARM_AFTER) {
					this.alarm = true;
					this.timeLeft = Math.min(this.timeLeft, this.def.police.response_seconds);
					this.hud.toast(`Alarm! Cops in ${Math.ceil(this.timeLeft)} seconds`, true);
				}
			}
			if (this.leaving && !this.crew.some((c) => c.isOut)) {
				this.phase = 'escape';
				this.leftAt = this.robTime;
				this.station.setRoof(true);
				this.hud.toast(this.cops.active ? 'Lose the cops!' : 'Get out of here!');
			}
		}

		if (this.phase === 'rob' || this.phase === 'escape') {
			if (!this.cops.active) {
				this.timeLeft -= dt;
				// There's always a chase: if you slip out early, someone phones it in as you leave.
				const gone = this.phase === 'escape' && carPos.distanceTo(this.station.toWorld(this.station.clerk)) > PHONED_IN;
				if (this.timeLeft <= 0 || gone) {
					this.timeLeft = 0;
					const chase = this.car.horizontalSpeed() > 10;
					this.cops.arrive(carPos, this.car.forward(), chase ? 6 : 13, chase ? 19 : 0);
					this.hud.toast(gone ? 'Someone called the cops!' : 'Cops are here!', true);
				}
			}
			// In the car, a cop pinning you is a bust. On foot, they have to arrest you.
			const caught = this.me.state === STATE.HELD && this.cops.nearest(carPos, true) < BUST.range && this.car.horizontalSpeed() < BUST.slow;
			this.bust = Math.max(0, this.bust + (caught ? dt : -dt * 0.8));
			if (this.bust >= BUST.time || this.people.every((p) => p.jailed)) return this._finish(false);
		}

		if (this.phase === 'escape') {
			for (const p of this.people) {
				if (p.c.state !== STATE.WALKING) continue;
				p.moving = false;
				if (p.cuffed) { p.c.walk(p.pos, p.yaw, p.cuffed.act === 'drag', false, dt, true); continue; }
				if (p.mine) this._steer(p, input, ahead, dt);
				else if (!this._rescue(p, dt)) {
					// Leg it to the car, and dive in once it's slow enough.
					const gap = this._toCar(p);
					if (gap < HOP_IN.near && this.car.horizontalSpeed() < HOP_IN.slow && this.car.group.position.y < 1) { p.c.stepIn(); this.hud.pop(`${this._name(p)} is in`); continue; }
					if (gap < HOP_IN.hear) this._move(p, carPos.x - p.pos.x, carPos.z - p.pos.z, RUN.crew * 1.2, dt);
					else p.yaw = Math.atan2(carPos.x - p.pos.x, carPos.z - p.pos.z);
				}
				p.c.walk(p.pos, p.yaw, p.moving, false, dt);
			}
			const away = this.cops.active && this.cops.nearest(carPos) > ESCAPE.fromCops;
			this.allIn = !this.crew.some((c) => c.isOut);
			this.clear = away && this.allIn ? this.clear + dt : Math.max(0, this.clear - dt * 2);
			if (this.clear >= ESCAPE.time) this._finish(true);
		}
	}

	_finish(escaped) {
		this.phase = 'result';
		this.escaped = escaped;
		const met = { no_alarm: !this.alarm, fast_exit: this.leftAt !== null && this.leftAt < 45 };
		const bonuses = this.def.bonus_objectives.map((b) => ({ ...b, met: escaped && !!met[b.id] }));
		const got = bonuses.filter((b) => b.met);
		// One star to escape, one more for a bonus, three for all of them. An empty bag earns nothing.
		const stars = !escaped || !this.bag ? 0 : got.length === bonuses.length ? 3 : got.length ? 2 : 1;
		const lost = this.people.filter((p) => p.jailed).length;
		const pay = escaped ? Math.round(this.def.base_payout * (this.bag / this.def.bag_limit)) : 0;
		// Anyone locked up takes their quarter with them.
		const cut = Math.round(pay * lost / this.people.length), wrecks = this.wrecks * WRECK_PAY;
		const total = pay - cut + wrecks + (stars ? got.reduce((n, b) => n + b.bonus_cash, 0) : 0);
		const best = this.save.finish(this.def.id, stars, total);
		this.last = { escaped, stars, total, bag: this.bag };
		this.hud.result({ escaped, stars, pay, total, bonuses, bag: this.bag, limit: this.def.bag_limit, lost, cut, wrecks, wrecked: this.wrecks, best });
		this.hud.garage(this.gadgets.defs, this.save);
	}

	// Number keys or a click in the garage.
	buy(n) {
		const g = this.gadgets.defs[n];
		if (this.phase !== 'result' || !g) return;
		if (this.save.buy(g)) this.hud.garage(this.gadgets.defs, this.save, g.id);
	}

	draw(dt) {
		this.clock = (this.clock ?? 0) + dt;
		const pulse = 1 + Math.sin(this.clock * 5) * 0.06;
		this.pad.scale.set(pulse, 1, pulse);
		for (const p of this.people) {
			p.hands.forEach((b, k) => {
				const f = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
				b.position.copy(p.pos).addScaledVector(f, 0.42).setY(1.05 + k * 0.19);
				b.rotation.y = p.yaw;
			});
		}
		this.tossed = this.tossed.filter((t) => {
			t.u += dt / 0.4;
			const u = Math.max(0, t.u), to = this.car.group.position.clone().setY(1);
			t.b.position.lerpVectors(t.from, to, Math.min(1, u)).y += Math.sin(Math.min(1, u) * Math.PI) * 1.8;
			t.b.rotation.y += dt * 9;
			if (u < 1) return true;
			t.b.visible = false;
			return false;
		});
		const clerk = this.station.toWorld(this.station.clerk);
		const reaching = this.phase === 'rob' && !this.alarm && this.nerve > 1.5;
		this.alert.visible = reaching;
		this.alert.position.copy(clerk).setY(2.9 + Math.sin(this.clock * 14) * 0.15);

		let goal = '', prompt = '';
		if (this.phase === 'arrive') {
			const ok = this.station.canPark(this.station.toLocal(this.car.group.position));
			goal = 'Park on the yellow ring';
			if (ok) prompt = this.car.horizontalSpeed() > 3 ? 'Stop the car' : 'Press E to rob the place';
		} else if (this.phase === 'rob') {
			const n = this.onFoot ? this.my.hands.length : 0;
			goal = this.leaving ? 'Wait for the crew' : this.full ? 'Bag is full! Get in the car' : n >= 3 ? 'Hands full! Run it to the car' : n ? 'Grab more, or run it to the car' : 'Run in and grab the green cash';
			if (this.onFoot && (this.bag || this.alarm) && this._toCar(this.my) < NEAR_CAR) prompt = this.my.hands.length ? '' : 'Press E to leave with the cash';
			else if (reaching) prompt = 'Get close to the clerk!';
		} else if (this.phase === 'escape') {
			goal = this.onFoot ? 'Get back to the car' : !this.allIn ? 'Slow down near your crew so they can jump in' : !this.cops.active ? 'Get clear of the store' : this.cops.remaining ? 'Lose the cops, or wreck them' : 'All clear';
			if (this.onFoot && this._toCar(this.my) < NEAR_CAR) prompt = 'Press E to get in';
		}
		const me = this.my, playing = this.phase === 'rob' || this.phase === 'escape';
		const held = !playing ? null : me.cuffed ? me : this.people.find((p) => p.cuffed && (p.pos.distanceTo(this.onFoot ? me.pos : this.car.group.position) < 9 || p.free > 0));
		if (held === me) prompt = 'Mash E to break free!';
		else if (held && this.onFoot) prompt = held.pos.distanceTo(me.pos) < 2.4 ? 'Mash E to free them!' : 'Run over and free them!';
		else if (held && me.c.state === STATE.HELD && this.phase === 'escape') prompt = 'Press G close by to snatch them back';
		this.hud.update({
			phase: this.phase, goal, prompt, bag: this.bag, limit: this.def.bag_limit, copsHere: this.cops.active, copsLeft: this.cops.remaining, free: held ? held.free : 0, held: !!held,
			gadget: this.phase === 'escape' || this.phase === 'arrive' ? this.gadgets.current : null, left: this.gadgets.left,
			time: this.phase === 'rob' || this.phase === 'escape' ? Math.max(0, this.timeLeft) : null,
			nerve: this.phase === 'rob' && !this.alarm ? this.nerve / ALARM_AFTER : 0,
			bust: this.bust / BUST.time, clear: this.clear / ESCAPE.time,
		});
	}
}
