// One robbery from start to finish: pull in, everyone piles out, fill the bag, get back in, lose the cops.
// You run one person. The rest of the crew grab cash on their own.
import * as THREE from 'three';
import { STATE } from './crew.js';

const RUN = { player: 6.2, crew: 4 };
const CARRY = { player: 3, crew: 2 };     // bundles in hand
const GRAB_TIME = { player: 0.3, crew: 0.9 };
const NEAR_CAR = 3.6;
const ALARM_AFTER = 7;                    // seconds the clerk needs alone
const GUARD_RANGE = 3.4;
const BUST = { range: 8, slow: 4, time: 5 };
const ESCAPE = { fromCops: 60, time: 4 };
const PHONED_IN = 45;                     // metres from the store before someone calls the cops anyway

export class Job {
	constructor({ scene, def, starRules, station, car, crew, cops, hud, onReset }) {
		Object.assign(this, { scene, def, starRules, station, car, crew, cops, hud, onReset });
		this.me = crew[0];
		this.bundleValue = 25;
		this.people = crew.map((c) => ({ c, mine: c === this.me, pos: new THREE.Vector3(), yaw: 0, hands: [], wait: 0, spot: null }));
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
		for (const p of this.people) { p.hands = []; p.spot = null; p.wait = 0; }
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
	get onFoot() { return this.me.state === STATE.WALKING; }
	get robbing() { return this.phase === 'rob'; }

	// E: jump out at the store, or get back in.
	action() {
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
			const me = this.people[0];
			if (this._toCar(me) > NEAR_CAR || this.robTime < 1.5) return;
			this._empty(me);
			this.me.stepIn();
			this.leaving = true;
			this.hud.toast('Everybody in!');
		}
	}

	_toCar(p) {
		return Math.hypot(p.pos.x - this.car.group.position.x, p.pos.z - this.car.group.position.z);
	}

	// Hands into the bag.
	_empty(p) {
		for (const b of p.hands) {
			this.bag = Math.min(this.def.bag_limit, this.bag + this.bundleValue);
			b.visible = false;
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
		// The car, as a box.
		const c = this.car.group.worldToLocal(p.pos.clone());
		if (Math.abs(c.x) < 1.3 && Math.abs(c.z) < 2.25) {
			if (1.3 - Math.abs(c.x) < 2.25 - Math.abs(c.z)) c.x = Math.sign(c.x || 1) * 1.3; else c.z = Math.sign(c.z || 1) * 2.25;
			p.pos.copy(this.car.group.localToWorld(c)).setY(0);
		}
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
		this._move(p, a.x - p.pos.x, a.z - p.pos.z, speed, dt);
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

		if (this.phase === 'rob') {
			this.robTime += dt;
			for (const p of this.people) {
				if (p.c.state === STATE.STANDING) {
					// Knocked down mid-robbery, back on their feet.
					const t = p.c.torsoBody.translation();
					p.pos.set(t.x, 0, t.z);
					p.c.stepOut();
				}
				if (p.c.state !== STATE.WALKING) continue;
				if (p.mine) {
					const f = (input.up ? 1 : 0) - (input.down ? 1 : 0), s = (input.right ? 1 : 0) - (input.left ? 1 : 0);
					this._move(p, ahead.x * f - ahead.z * s, ahead.z * f + ahead.x * s, RUN.player, dt);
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
					this.cops.arrive(carPos, this.car.forward(), chase ? 7 : 13, chase ? 26 : 0);
					this.hud.toast(gone ? 'Someone called the cops!' : 'Cops are here!', true);
				}
			}
			const gap = this.cops.nearest(this.onFoot ? this.people[0].pos : carPos);
			const caught = gap < BUST.range && (this.onFoot || this.car.horizontalSpeed() < BUST.slow);
			this.bust = Math.max(0, this.bust + (caught ? dt : -dt * 0.8));
			if (this.bust >= BUST.time) return this._finish(false);
		}

		if (this.phase === 'escape') {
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
		const pay = escaped ? Math.round(this.def.base_payout * (this.bag / this.def.bag_limit)) : 0;
		const total = pay + (stars ? got.reduce((n, b) => n + b.bonus_cash, 0) : 0);
		this.last = { escaped, stars, total, bag: this.bag };
		this.hud.result({ escaped, stars, pay, total, bonuses, bag: this.bag, limit: this.def.bag_limit });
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
		const clerk = this.station.toWorld(this.station.clerk);
		const reaching = this.phase === 'rob' && !this.alarm && this.nerve > 1.5;
		this.alert.visible = reaching;
		this.alert.position.copy(clerk).setY(2.9 + Math.sin(this.clock * 14) * 0.15);

		let goal = '', prompt = '';
		if (this.phase === 'arrive') {
			const ok = this.station.canPark(this.station.toLocal(this.car.group.position));
			goal = 'Pull in at the Quick Stop';
			if (ok) prompt = this.car.horizontalSpeed() > 3 ? 'Stop the car' : 'Press E to rob the place';
		} else if (this.phase === 'rob') {
			goal = this.leaving ? 'Wait for the crew' : this.full ? 'Bag is full. Get back to the car' : 'Grab the cash and run it to the car';
			if (this.onFoot && (this.bag || this.alarm) && this._toCar(this.people[0]) < NEAR_CAR) prompt = 'Press E to get in and go';
			else if (reaching) prompt = 'Get close to the clerk!';
		} else if (this.phase === 'escape') {
			goal = !this.allIn ? 'Go back for your crew. Press G next to them' : this.cops.active ? 'Lose the cops' : 'Get clear of the store';
		}
		this.hud.update({
			phase: this.phase, goal, prompt, bag: this.bag, limit: this.def.bag_limit, copsHere: this.cops.active,
			time: this.phase === 'rob' || this.phase === 'escape' ? Math.max(0, this.timeLeft) : null,
			nerve: this.phase === 'rob' && !this.alarm ? this.nerve / ALARM_AFTER : 0,
			bust: this.bust / BUST.time, clear: this.clear / ESCAPE.time,
		});
	}
}
