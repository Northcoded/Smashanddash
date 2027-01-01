import { carSide, WallCells, wallFace, roundCar } from './contact.js';
import { easePose } from './motion.js';
import { patrol, pursuitSpeed } from './patrol.js';
import { crossing, witness } from './chaos.js';
import { emit, point } from './events.js';
import { Balance, wardrobe, react } from './personality.js';
// Everyone on foot: people out shopping, police who've lost their car, and your own crew when they've come through the
// windscreen. They all share one body (figure.js), go limp the same way (doll.js), and always get back up.
import * as THREE from 'three';
import { shared } from '../materials.js';
import { Figures, MADE, POINTS, HEAD, NECK, HAR, HAL, HIL, HIR, SHL, SHR, pose, place, torso, frameOf } from './figure.js';
import { Doll, STYLE_NAMES } from './doll.js';
import { Loose } from './loose.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)], rnd = () => Math.random() - .5, lerp = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const PALETTE = {
	top: [0x2f3d4f, 0x6e2c24, 0x3b4b36, 0x9a8763, 0x24262c, 0x74777c, 0x8a5230, 0x4a3954, 0xb8b2a0, 0x2b565b, 0x9c3b2e, 0x3f5f86, 0xb58a3a],
	legs: [0x26303f, 0x1c1d21, 0x4f4838, 0x33424f, 0x66604f, 0x3a2f28], skin: [0xe0ac8a, 0xbb8259, 0x855337, 0x54321f, 0xecc3a5], hair: [0x17120f, 0x3a2416, 0x7a5430, 0x9a9692, 0x24180f, 0x6b2618, 0xb98d4c],
	shoe: [0x1a1713, 0x4a3323, 0xc9c5bb, 0x7c2b22], inner: [0xe2ded3, 0x9c3328, 0x44566e, 0x202023, 0xc79a3b],
};
const random = () => Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, pick(v)]));

// ---- How they hold themselves
const P0 = new Float64Array(POINTS * 3);
const blend = (a, b, k) => { if (k > .001) for (let i = 0; i < b.length; i++) a[i] = lerp(a[i], b[i], Math.min(1, k)); };
function stance(a) {
	const w = a.w, t = a.t, S = Math.sin(a.phase), C = Math.cos(a.phase), A = .44 * w.walk + .82 * w.run, still = Math.max(0, 1 - w.walk - w.run), big = a.f.look.girth ?? 0;
	const leg = (s, c, k) => [A * s + .03 * w.walk + .16 * w.run + still * a.weight * k * .02, .035 + big * .03, .05 + w.walk * (.10 + .85 * Math.max(0, c)) + w.run * (.30 + 1.45 * Math.max(0, c * .85 + .1)) + still * (.03 + .10 * Math.max(0, k * a.weight))];
	const legs = [leg(S, C, 1), leg(-S, -C, -1)], sw = (.50 * w.walk + 1.0 * w.run) * a.swagger;
	const arm = (s) => [-s * sw + .04, .13 + big * .20, .20 + .18 * w.walk + 1.25 * w.run + Math.max(0, -s) * .35 * w.walk, .10 * w.run];
	const arms = [arm(S), arm(-S)], [L, R] = arms;
	blend(R, [.62, .16, 1.95, .28], w.phone); blend(L, [-.18, .26, .62, .42], w.pocket); blend(R, [-.18, .26, .62, .42], w.pocket);
	blend(L, [-S * .12, .14, .10, 0], w.carry); blend(R, [.50, .14, 1.72, .12], w.brolly);
	if (w.talk > .001) {
		blend(R, [.7 + Math.sin(t * 5.1) * .35, .28, 1.0 + Math.sin(t * 6.7) * .5, .1], w.talk);
		blend(L, [.4 + Math.sin(t * 4.3) * .25, .24, .9 + Math.sin(t * 5.3) * .4, .1], w.talk * .8);
	}
	// Screaming, with everything
	if (w.panic > .001) {
		blend(L, [2.65 + Math.sin(t * 19) * .5, .45 + Math.sin(t * 15) * .25, .35, 0], w.panic);
		blend(R, [2.65 - Math.sin(t * 19) * .5, .45 + Math.cos(t * 15) * .25, .35, 0], w.panic);
	}
	// Shaking a fist at you
	if (w.fist > .001) {
		blend(R, [2.1 + Math.sin(t * 15) * .22, .20, .95 + Math.sin(t * 15) * .45, .1], w.fist);
		blend(L, [-.35, .62, 1.55, .9], w.fist);
	}
	// Hot dog, dancing for a living
	const beat = t * 6.4, D = w.dance;
	if (D > .001) {
		blend(L, [2.3 + Math.sin(beat) * .5, .55, .6 + Math.sin(beat * 2) * .4, 0], D);
		blend(R, [2.3 - Math.sin(beat) * .5, .55, .6 - Math.sin(beat * 2) * .4, 0], D);
	}
	if (D > .01) { legs[0][2] += D * .5 * Math.max(0, Math.sin(beat)); legs[1][2] += D * .5 * Math.max(0, -Math.sin(beat)); legs[0][0] += D * .25 * Math.max(0, Math.sin(beat)); legs[1][0] += D * .25 * Math.max(0, -Math.sin(beat)); legs[0][1] += D * .1; legs[1][1] += D * .1; }
	// Showing off. None of this is subtle
	if (w.tada > .001) {
		const wig = Math.sin(t * 26);
		blend(L, [2.55, .62 + wig * .07, .12 + wig * .16, 0], w.tada);
		blend(R, [2.55, .62 - wig * .07, .12 - wig * .16, 0], w.tada);
		blend(legs[0], [.95, .16, 1.5], w.tada);
		blend(legs[1], [-.06, .10, .04], w.tada);
	}
	if (w.cool > .001) {
		blend(L, [-.40, .66, 1.60, .9], w.cool);
		blend(R, [2.15 + Math.sin(t * 7) * .22, .42, 1.75 + Math.sin(t * 7 + 1) * .2, .5], w.cool);
		blend(legs[0], [.34, .20, .12], w.cool);
		blend(legs[1], [-.02, .05, .04], w.cool);
	}
	if (w.bow > .001) {
		blend(L, [-.9, .85, .15, 0], w.bow);
		blend(R, [.75, .10, 1.55, 1.1], w.bow);
		blend(legs[0], [.62, .06, .02], w.bow);
		blend(legs[1], [.12, .10, .75], w.bow);
	}
	const j = t * 10.5, J = w.jelly;
	if (J > .001) {
		blend(L, [Math.sin(j * .7) * 1.1, .55 + Math.sin(j) * .5, .8 + Math.sin(j * 1.3) * .8, 0], J);
		blend(R, [Math.sin(j * .7 + 2) * 1.1, .55 - Math.sin(j) * .5, .8 + Math.sin(j * 1.3 + 2) * .8, 0], J);
	}
	if (J > .001) {
		blend(legs[0], [.45 + Math.sin(j) * .5, .15 + Math.sin(j * .5) * .35, .75 + Math.sin(j) * .7], J);
		blend(legs[1], [.45 - Math.sin(j) * .5, .15 - Math.sin(j * .5) * .35, .75 - Math.sin(j) * .7], J);
	}
	// Walking off as if nothing happened, far too hard
	const P = w.strut; if (P > .01) { legs[0][0] += P * .75 * Math.max(0, C); legs[1][0] += P * .75 * Math.max(0, -C); legs[0][2] += P * .55 * Math.max(0, C); legs[1][2] += P * .55 * Math.max(0, -C); L[0] -= P * S * .7; R[0] += P * S * .7; L[1] += P * .25; R[1] += P * .25; }
	const z = w.dizzy, go = Math.min(1, w.walk + w.run);
	if (z > .001) {
		blend(L, [.5 + Math.sin(t * 3.3) * .5, 1.0, .3, 0], z * .9);
		blend(R, [.5 - Math.sin(t * 3.7) * .5, 1.0, .3, 0], z * .9);
	}
	// Lift the phone from texting height to eye level. Riders grab with both hands.
	const filming = a.incident?.action === 'film' && !a.scared;
	if (filming) blend(R, [1.16,.2,.86,.12],w.phone);
	if (a.hanging) {
		blend(L,[1.32,.36,.28,0],1);
		blend(R,[1.32,.36,.28,0],1);
	}
	const nod = (filming ? 0 : w.phone) * (.55 - .25 * go) + a.slouch * .12 - w.panic * .25 - w.fist * .08 - w.tada * .35 - w.cool * .15 + w.bow * .4 + P * Math.sin(a.phase * 2) * .18;
	a.nod = nod; a.look = (Math.sin(t * .45 + a.seed * 9) + Math.sin(t * .27 + a.seed * 23)) * .42 * (1 - w.phone) * (1 - .5 * go) * (1 - w.panic) + z * Math.sin(t * 5) * .5 + w.panic * Math.sin(t * 13) * .4 + J * Math.sin(j * .9) * .7;
	a.toes = legs.map((l) => (l[0] - l[2]) * .55);
	const result = { lean: .03 + .05 * w.walk + .30 * w.run + a.slouch * .10 + z * Math.sin(t * 2.9) * .24 - w.fist * .03 - w.tada * .30 - w.cool * .12 + w.bow * 1.25 + J * Math.sin(j * .6) * .35 - P * .20, roll: w.cool * .16 + J * Math.cos(j * .5) * .35 + P * S * .13 + z * Math.cos(t * 2.3) * .26 + S * .03 * w.walk + D * Math.sin(beat) * .16, twist: -S * (.16 * w.walk + .30 * w.run) + D * Math.sin(beat * .5) * .3, hipTurn: S * .10 * go, headPitch: nod * .35,
		sway: C * .022 * w.walk + still * a.weight * .035 + z * Math.sin(t * 2.3) * .05 + D * Math.sin(beat) * .07, legs, arms };
	if(a.balance) a.balance.pose(a,result);
	return a.balance || a.badge!==undefined ? react(a,result) : result;
}
// Somebody standing about as themselves, with these habits turned up. For the camera crew
export const manner = (a, habits = {}) => { for (const k in a.w) a.w[k] = habits[k] ?? 0; a.hanging = null; return stance(a); };
const lift = (a) => a.w.run * .05 * Math.abs(Math.cos(a.phase)) + a.w.dance * .05 * Math.abs(Math.sin(a.t * 6.4));
// On the way up: sat dazed on the road, or on hands and knees, then a crouch
const SIT = { hip: .13, lean: -.16, legs: [[1.50, .24, .16], [1.42, .30, .42]], arms: [[-.45, .40, .10, 0], [-.45, .40, .10, 0]] };
const FOURS = { hip: .50, lean: 1.30, headPitch: -.7, legs: [[-.05, .10, 1.45], [.12, .10, 1.62]], arms: [[.05, .12, .10, 0], [.05, .12, .10, 0]] };
const CROUCH = { lean: .75, headPitch: -.3, legs: [[1.35, .14, 2.25], [.70, .12, 2.05]], arms: [[.9, .15, .5, 0], [.7, .15, .7, 0]] };

const NEW = { walk: 0, run: 0, panic: 0, fist: 0, phone: 0, pocket: 0, carry: 0, brolly: 0, talk: 0, dizzy: 0, dance: 0, tada: 0, cool: 0, bow: 0, jelly: 0, strut: 0 };
// What they do once they're up, for the benefit of anyone watching. time: how long they keep it up. fall: how often it ends on the floor, and which way
const ACTS = { tada: { time: 1.5, fall: .7, way: -1 }, cool: { time: 2.4, fall: .6, way: -1 }, bow: { time: 1.7, fall: .65, way: 1 }, jelly: { time: 2.3, fall: .5, way: 0 } };
class Person {
	constructor(cast, kind, look) {
		this.cast = cast; this.kind = kind; this.f = cast.figures.add(kind, look); this.size = this.f.size;
		this.pos = new THREE.Vector3(); this.yaw = Math.random() * 6; this.vel = new THREE.Vector3();
		this.w = { ...NEW }; this.want = { ...NEW }; this.t = Math.random() * 20; this.phase = Math.random() * 6; this.seed = Math.random();
		this.swagger = .6 + Math.random() * .75; this.slouch = Math.random() ** 2; this.weight = Math.random() < .5 ? 1 : -1; this.toes = [0, 0]; this.nod = this.look = 0;
		this.mode = 'up'; this.mood = null; this.moodFor = 0; this.nerve = 0; this.grit = 1; this.out = true;
	}
	feel(mood, time) { this.mood = mood; this.moodFor = time; }

	// Goes limp. v: thrown which way. tumble: how fast they turn end over end
	flop(v, tumble = 4, style = pick(STYLE_NAMES)) {
		this.lunge=null;
		const l = Math.hypot(v.x, v.z) || 1, k = tumble * (style === 'dive' ? 1 : Math.random() < .7 ? 1 : -1);
		this.stand();
		this.doll = new Doll(this.f.p, this.size, v, { x: v.z / l * k + rnd() * tumble * .4, y: rnd() * tumble * .8, z: -v.x / l * k + rnd() * tumble * .4 }, style);
		if (this.balance) {
			this.doll.role = this.balance.role;
			this.balance.reset();
		}
		this.incident = null;
		// A trip is a trip. Whatever threw them says how hard, by leaving it in hurt
		const force = this.hurt ?? Math.min(3.6, l*.55); this.hurt = undefined; this.smear = null;
		const bad = this.cast.street.streaks?.hurt(this, v, force);
		if (bad?.bit) { this.cast.lose(this, v); this.cast.lose(this, v); if (bad.arm) this.cast.disarm(this, v); }
		if (bad?.burst) { this.cast.soak(this); emit('person.burst', { who: this, position: point(this.pos) }); }
		this.mode = 'limp'; this.act = null; this.rest = 0; this.acted = 0; this.star = !!this.r && !((this.shows ?? 0) % 2) && Math.random() < .7; this.ham = this.r && !this.star && Math.random() < .4; this.falls = (this.falls ?? 0) + 1;
	}
	// Puts the points where the pose says
	stand() { if (this.mode === 'up') place(pose(stance(this), P0), this.f.p, this.pos.x, this.pos.y + lift(this), this.pos.z, this.yaw, this.size); }

	// Everything they were wearing or holding goes its own way
	spill(v) {
		const { f, cast } = this, L = cast.loose, at = (i) => new THREE.Vector3(f.p[i * 3], f.p[i * 3 + 1], f.p[i * 3 + 2]), fly = (k) => new THREE.Vector3(v.x * k + rnd() * 3, Math.abs(v.y) * .7 + 2 + Math.random() * 3, v.z * k + rnd() * 3);
		for (const [has, kind] of [['cap', 'cap'], ['brim', 'hat'], ['beanie', 'cap'], ['police', 'cap']]) if (f.has.has(has)) { L.drop(kind, at(HEAD), fly(.55), has === 'police' ? 0x16203a : f.look.inner, 16); f.has.delete(has); f.has.add(f.look.under ?? 'short'); }
		if (f.has.has('brolly') && this.w.brolly > .4) { L.drop('brolly', at(HEAD).setY(f.p[1] + .5), fly(.35), pick([0x24262e, 0x8a2a20, 0x24477a, 0xc09a35]), 16); f.has.delete('brolly'); this.gone = 1; }
		if (f.has.has('bag')) { L.drop('bag', at(HAL), fly(.5), 0x9a7c50, 18); for (let i = 0; i < 7; i++) L.drop('fruit', at(HAL), fly(.3 + Math.random() * .5), pick([0xd9771c, 0xd9771c, 0xa8281c, 0x6f9a2e]), 18, .9 + Math.random() * .5); f.has.delete('bag'); }
		if (this.kind !== 'crew' && f.has.has('case')) { L.drop('bag', at(HAL), fly(.5), 0x3a2417, 18); L.flutter(at(HAL), v, 14, [0xe9e6db, 0xdedad0]); f.has.delete('case'); }
		if (f.has.has('phone')) { L.drop('bag', at(HAR), fly(.9), 0x101216, 12, .35); f.has.delete('phone'); }
		cast.figures.wear(f);
	}

	update(dt, env) {
		// Mouth open for as long as there's something coming out of it
		this.shout = Math.max(0, (this.shout ?? 0) - dt); const loud = this.mode === 'limp' && this.doll.still <= 0 ? 1 : this.shout > 0 ? .78 + .12 * Math.sin(this.t * 27) : this.mode === 'up' && this.w.panic > .5 ? .7 : 0;
		this.f.yell = (this.f.yell ?? 0) + (loud - (this.f.yell ?? 0)) * Math.min(1, dt * (loud > (this.f.yell ?? 0) ? 11 : 2.6));   // quick to scream, slow to get over it
		if(this.recoil>0) this.recoil=Math.max(0,this.recoil-dt/.86);
		this.t += dt; this.moodFor -= dt; if (this.moodFor <= 0) this.mood = null;
		if (this.mode === 'limp') return this._limp(dt, env);
		if (this.mode === 'rise') return this._rise(dt);
		const w = this.w; easePose(w,this.want,dt);
		const v = Math.hypot(this.vel.x, this.vel.z); if (!this.balance) this.phase += dt * (v * lerp(4.6, 2.35, Math.min(1, w.run)) / this.size + (w.panic > .5 && v < 1 ? 8 : 0));
		if (Math.random() < dt * .25) this.weight *= -1;
	}

	_limp(dt, env) {
		const d = this.doll; if (d.let) { d.let = 0; env.tell?.('off', this); } if (d.yelp) { d.yelp = 0; env.tell?.('yelp', this); } if (d.sprang) { d.sprang = 0; env.tell?.('boing', this); } d.update(dt, env.around(this.f.p[NECK * 3], this.f.p[NECK * 3 + 2]));
		if (d.thud > 5) env.thud?.(this, d.thud);
		// Lying there. One leg gives a twitch
		if (d.still > .25) { this.rest += dt; if (!this.acted) { this.acted = 1; if (this.ham) { d.reach = 1.5; d.plea = Math.random() < .5; this.stay = 2.0; } }
			if (this.rest > .5 && !this.ham && !this.twitched && Math.random() < dt * 1.5) { this.twitched = 1; const o = (Math.random() < .5 ? 12 : 13) * 3; d.v[o + 1] += 4; } }
		const { at } = torso(this.f.p); this.pos.set(at[0], this.cast.floor(at[0], at[2]), at[2]);
		this.cast.street.streaks?.slide(this);
		if (!d.grip && (this.rest > (this.star ? .35 : this.stay ?? .9) / this.grit || d.age > 14)) { if (!this._jump()) this._start(env); }
	}

	// Woke up on a roof or a ledge. There's only one way down, and it's the street side
	_jump() {
		const up = Math.min(this.f.p[HIL * 3 + 1], this.f.p[HIR * 3 + 1]), { x, z } = this.pos, walls = this.cast.street.walls, H = up - this.cast.floor(x, z); if (H < 2.3) return false;
		const under = (a, b, m) => walls.find((w) => a > w.min.x - m && a < w.max.x + m && b > w.min.z - m && b < w.max.z + m && w.max.y > 2), b = under(x, z, .9);
		let go = [0, 0, 3];
		if (b) { go = null; for (const [nx, nz, d] of [[1, 0, b.max.x - x], [-1, 0, x - b.min.x], [0, 1, b.max.z - z], [0, -1, z - b.min.z]]) if (!under(x + nx * (d + 2.5), z + nz * (d + 2.5), .3) && (!go || d < go[2])) go = [nx, nz, d]; go ??= [1, 0, 2]; }
		const vy = 8, t = (vy + Math.sqrt(vy * vy + 2 * 18 * H)) / 18, v = (Math.max(0, go[2]) + 3) / t; this.leaps = (this.leaps ?? 0) + 1;
		this.hurt = 7; this.flop({ x: go[0] * v, y: vy, z: go[1] * v }, 3, 'windmill'); return true;
	}

	_start() {
		const p = this.f.p, { at, up } = torso(p), F = frameOf([p[SHL * 3] - p[SHR * 3], p[SHL * 3 + 1] - p[SHR * 3 + 1], p[SHL * 3 + 2] - p[SHR * 3 + 2]], up.slice());
		this.mode = 'rise'; this.rising = 0; this.twitched = 0; this.from = p.slice(); this.vel.set(0, 0, 0);
		// Whatever they landed on: a bonnet, a bench, the road
		this.perch = Math.max(this.cast.floor(at[0], at[2]), Math.min(at[1], ...[HIL, HIR].map((i) => p[i * 3 + 1])) - .16); if (this.perch < this.cast.floor(at[0], at[2]) + .35) this.perch = this.cast.floor(at[0], at[2]);
		this.back = F[2][1] > -.15;   // on their back they sit up; on their front they push up
		const s = this.back ? -1 : 1; if (Math.hypot(up[0], up[2]) > .1) this.yaw = Math.atan2(up[0] * s, up[2] * s);
		this.pos.set(at[0], this.perch, at[2]);
	}

	_rise(dt) {
		const r = this.rising += dt * (this.star ? 2.1 : this.grit), p = this.f.p, A = new Float64Array(POINTS * 3), B = new Float64Array(POINTS * 3), low = this.back ? SIT : FOURS, sway = this.back ? Math.sin(this.t * 2.6) * .10 : 0;
		const to = (q, o) => place(pose(q, P0), o, this.pos.x, this.pos.y, this.pos.z, this.yaw, this.size), mix = (x, y, k) => { k = ease(k); for (let i = 0; i < p.length; i++) p[i] = lerp(x[i], y[i], k); };
		// Up on the elbows, a good shake of the head, then on to the feet
		this.look = r > .5 && r < 1.35 ? Math.sin(r * 24) * .6 * (1 - Math.abs(r - .92) / .45) : 0; this.nod = 0; this.toes = [0, 0];
		if (r < .55) { to({ ...low, roll: sway }, B); mix(this.from, B, r / .55); }
		else if (r < 1.35) { to({ ...low, roll: sway }, p); }
		else if (r < 1.8) { to({ ...low, roll: sway }, A); to(CROUCH, B); mix(A, B, (r - 1.35) / .45); }
		else { for (const k in this.w) this.w[k] = this.want[k] = 0; to(CROUCH, A); to(stance(this), B); mix(A, B, (r - 1.8) / .4); if (r > 2.2) { this.mode = 'up'; this.balance?.recover(this.back ? -1 : 1); this.risen?.(); } }
	}

	// Heads for a spot at a speed, turning to face it. Returns how far is left.
	go(x, z, speed, dt, walls) {
		// Whichever stopped car is nearest and in the way
		let way = null, near = 6;
		for (const car of this.cast.stationary) { const e = Math.hypot(car.x - this.pos.x, car.z - this.pos.z); if (e > near) continue; const to = { x, z }, k = roundCar(this.pos, to, car, .3, (a, b) => !this.cast.stationary.some((o) => o !== car && carSide(a, b, o, .32))); if (k !== to) { near = e; way = k; } }
		if (way) ({ x, z } = way);
		const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz), s = Math.min(speed, d / Math.max(dt, .001));
		if (d > .02) { this.vel.set(dx / d * s, 0, dz / d * s); this.face(Math.atan2(dx, dz), dt); } else this.vel.set(0, 0, 0);
		this.move(dt, walls, true); return d;
	}
	face(yaw, dt, k = 9) { this.yaw += wrap(yaw - this.yaw) * Math.min(1, dt * k); }
	move(dt, walls, auto = false) {
		const p=this.pos, x=p.x, z=p.z, r=.3;
		p.addScaledVector(this.vel,dt);
		// A robbery must never hang on one person wedged in a corner. No headway for two seconds: squeeze through
		if(auto && this.kind==='crew') {
			const a=this.anchor;
			if(!a || this.t-a.t>4) this.anchor={x:p.x,z:p.z,t:this.t};
			else if(this.t-a.t>2) { if(Math.hypot(p.x-a.x,p.z-a.z)<.9) this.squeeze=1.1; this.anchor=null; }
			if((this.squeeze=(this.squeeze??0)-dt)>0) { p.y+=(this.cast.floor(p.x,p.z)-p.y)*Math.min(1,dt*14); return; }
		}
		let hard=null, force=4.8;
		for(const car of this.cast.stationary) {
			const hit=carSide(p.x,p.z,car,r);
			if(!hit) continue;
			p.x+=hit.nx*hit.d;
			p.z+=hit.nz*hit.d;
			const speed=(car.vx-this.vel.x)*hit.nx+(car.vz-this.vel.z)*hit.nz;
			// Runners leaving the far door need to round the bonnet or boot.
			if(auto && speed>0 && (car.you || speed<=force || this.kind==='crew')) {
				const along=(p.x-car.x)*hit.nz-(p.z-car.z)*hit.nx;
				const slide=(along<0?-1:1)*speed*dt*.85;
				p.x+=hit.nz*slide;
				p.z-=hit.nx*slide;
			}
			// Running for the money they squeeze past a bumper, and only once in a while run into it
			if(speed>force && !car.you && !(this.kind==='crew' && auto && this.t<(this.bumped??-Infinity)+20)) { hard=hit; force=speed; this.bumped=this.t; }
		}
		// Ordinary sidewalk loops also need to respect the current wall list.
		for(const b of this.cast.cells.at(walls??this.cast.street.walls,p.x,p.z)) {
			const hit=wallFace(p.x,p.y,p.z,x,p.y,z,b,r);
			if(!hit) continue;
			p.x+=hit.nx*hit.d;
			p.z+=hit.nz*hit.d;
			const speed=-this.vel.x*hit.nx-this.vel.z*hit.nz;
			if(speed>force) { hard=hit; force=speed; }
		}
		if(hard && !this.cuffed && this.t>(this.lastSlam??-Infinity)+3) {
			// Carry tangential momentum down the surface as the knees fold.
			this.lastSlam=this.t;
			const v={x:this.vel.x*.65+hard.nx*force*.77,y:.4,z:this.vel.z*.65+hard.nz*force*.77};
			this.stand();
			if(this.r) this.spill(v);
			this.flop(v,2.8,'dive');
			this.cast.tellImpact(this,force);
		}
		const g = this.cast.floor(p.x, p.z); p.y += (g - p.y) * Math.min(1, dt * 14);
	}
	pace(walk, run) { this.want.walk = walk; this.want.run = run; }
}

export class People {
	// routes: rectangles of pavement to walk round, [x0, z0, x1, z1]. street: { floor, walls, poles, awnings }
	constructor(scene, routes, count, street) {
		const n = Math.ceil(count / 3);
		this.stationary=[]; this.cells=new WallCells(); this.knobs=new WallCells(); this.floor = street.floor; this.street = street;
		this.figures = new Figures(scene, { ...(MADE.boss ? { yuppie: count, boss: count, tourist: count } : { jacket: n, coat: n, hoodie: n }), hotdog: 1, ...(MADE.silas ? { silas: 1, vern: 1, rafe: 1, perry: 1, merrow: 2, koski: 2 } : { cop: 4, crew: 4 }) });   // nobody glows through walls: the arrow over their head says where they are
		this.groups = this.figures.groups; this.loose = new Loose(scene, street.floor);
		this.list = []; this.police = []; this.crew = [];
		for (const kind of ['jacket', 'coat', 'hoodie']) for (let i = 0; i < n; i++) {
			const c = random(), h = Math.random(), has = [], woman = kind === 'coat' ? Math.random() < .65 : Math.random() < .22;
			const under = woman ? pick(['long', 'long', 'bun', 'short']) : pick(['short', 'short', 'short', 'bald']), hat = Math.random();
			has.push(hat < (kind === 'hoodie' ? .32 : .18) ? pick(kind === 'jacket' ? ['brim', 'brim', 'cap'] : kind === 'coat' ? ['beanie', 'brim'] : ['cap', 'beanie']) : under);
			if (kind === 'jacket' && Math.random() < .5) has.push('tie');
			if (!woman && Math.random() < .28) has.push('beard'); if (Math.random() < .2) has.push('glasses');
			// Habits: umbrella up in the rain, shopping, briefcase, nose in a phone, hands in pockets
			const habit = h < .40 ? 'brolly' : h < .56 ? 'phone' : h < .70 ? 'bag' : h < .82 && kind === 'jacket' ? 'case' : h < .9 ? 'pocket' : null;
			if (['brolly', 'phone', 'bag', 'case'].includes(habit)) has.push(habit);
			const body = woman ? 'boss' : kind === 'hoodie' || i % 3 === 0 ? 'tourist' : 'yuppie'; if (MADE.boss) has.splice(0, has.length, 'short', ...has.filter((h) => ['brolly', 'phone', 'bag', 'case'].includes(h)));
			const p = new Person(this, kind, { ...c, body, has, under: MADE.boss ? 'short' : under, girth: Math.random() < .3 ? .6 + Math.random() * .9 : Math.random() * .35, cloth: Math.random() < .2 ? 1 : Math.random() < .25 ? 2 : 0, size: (woman ? .94 : 1) + Math.random() * .09 });
			const r = pick(routes), loop = 2 * (r[2] - r[0] + r[3] - r[1]);
			Object.assign(p, { habit, r, loop, u: Math.random() * loop, dir: Math.random() < .5 ? 1 : -1, off: rnd() * 2.2, stroll: 1.05 + Math.random() * .75, idle: Math.random() < .2, chat: Math.random() < .5 });
			if (p.idle) p.off = rnd() > 0 ? -1.2 : 1.1;
			this._home(p); this.list.push(p);
		}
		{	// One hot dog, on the busiest corner
			const p = new Person(this, 'hotdog', { top: 0xc98a45, inner: 0x9c3a22, hair: 0xe3b11e, skin: 0xe0ac8a, legs: 0x222226, shoe: 0xd8d4ca, has: [], size: 1.04 });
			const r = routes[0]; Object.assign(p, { r, loop: 2 * (r[2] - r[0] + r[3] - r[1]), u: (r[2] - r[0]) + 12, dir: 1, off: -.6, stroll: 1.2, idle: true, mascot: true }); this._home(p); this.list.push(p);
		}
		for (let i=0;i<4;i++) {
			const officer=new Person(this,'cop',wardrobe('cop',i));
			Object.assign(officer,{out:false,grit:1.15,badge:i,wind:patrol[i].pace});
			this.police.push(officer);
		}
		for (let i=0;i<4;i++) {
			const member=new Person(this,'crew',wardrobe('crew',i));
			Object.assign(member,{out:false,grit:1.9,seat:i,balance:new Balance(i)});
			if(!i) member.voice={name:'adam',rate:1};
			this.crew.push(member);
		}
		this.tmp = { floor: this.floor, walls: [], poles: [], cars: [], awnings: [], slip: .6 };
	}
	// Whose photo goes on whom. The crew first, then the rest of town if they're wanted
	photos(count, all, tones) {
		this.crew.forEach((p, i) => this.figures.photo(p.f, count ? i % count : undefined, tones[i % count]));
		[...this.list.slice().reverse(), ...this.police].forEach((p, i) => this.figures.photo(p.f, count && all ? i % count : undefined, tones[i % count]));
	}
	get everyone() { return [...this.list, ...this.police.filter((p) => p.out), ...this.crew.filter((p) => p.out)]; }
	get crewOut() { return this.crew.filter((p) => p.out); }

	// Where on its route someone is, and which way that side runs.
	_on({ r: [x0, z0, x1, z1], u, off }) {
		const w = x1 - x0, d = z1 - z0;
		if (u < w) return [u + x0, z0 + off, 1, 0];
		if ((u -= w) < d) return [x1 + off, z0 + u, 0, 1];
		if ((u -= d) < w) return [x1 - u, z1 + off, -1, 0];
		return [x0 + off, z1 - (u - w), 0, -1];
	}
	_home(p) { const [x, z] = this._on(p); p.pos.set(x, this.floor(x, z), z); p.mode = 'up'; p.mood = null; }

	// Everyone back on their feet and about their business, with their hats on
	reset() {
		this.cells.reset(); this.loose.clear(); for (const p of [...this.police, ...this.crew]) { p.out = false; p.mode = 'up'; p.hop = 0; p.jump = p.doll = p.mood = null; p.balance?.reset(); p.recoil = p.scared = p.nerve = 0; p.vel.set(0, 0, 0); p.want.panic = 0; }
		for (const p of [...this.list, ...this.police, ...this.crew]) { p.lastSlam=undefined; p.incident = p.hanging = null; p.f.has = new Set(p.f.look.has); p.gone = 0; p.f.lost = 0; this.figures.wear(p.f); p.bleed = p.puddle = p.stained = 0; p.smear = p.hurt = undefined; this.figures.stain(p.f, 0); if (p.mode !== 'up' || p.fled) { p.fled = 0; if (p.r) this._home(p); } }
	}
	// Something else comes off. Never the same thing twice running
	lose(p, v) {
		if (this.street.streaks?.on === false) return; const f = p.f, at = new THREE.Vector3(f.p[HEAD * 3], f.p[HEAD * 3 + 1], f.p[HEAD * 3 + 2]), fly = (k, up = 3) => new THREE.Vector3(v.x * k + rnd() * 3, up + Math.random() * 2.5, v.z * k + rnd() * 3);
		const hair = ['short', 'long', 'bun'].find((h) => f.has.has(h)), all = ['teeth', 'dentures', 'eye', ...(hair && p.kind !== 'crew' ? ['wig', 'wig'] : [])].filter((k) => k !== this.lastBit), what = this.lastBit = pick(all), L = this.loose;
		if (what === 'teeth') for (let i = 0; i < 4 + Math.random() * 4; i++) L.drop('tooth', at, fly(.3 + Math.random() * .6), pick([0xf4eedd, 0xeadfc0, 0xf4eedd, 0xd9a92e]), 20, .9 + Math.random() * .5);
		else if (what === 'dentures') L.drop('dentures', at, fly(.6, 4), 0xffffff, 22, 1.25);
		else if (what === 'eye') L.drop('eye', at, fly(.75, 3.5), 0xffffff, 22, 1.2);
		else { L.drop('wig', at, fly(.35, 5), f.look.hair ?? 0x3a2416, 22, p.size); f.has.delete(hair); f.has.add('bald'); this.figures.wear(f); }
	}
	// And an arm, from the elbow
	disarm(p, v) {
		const f = p.f, side = Math.random() < .5 ? 0 : 1, i = (4 + side) * 3, at = new THREE.Vector3(f.p[i], f.p[i + 1], f.p[i + 2]); f.lost = side + 1;
		const o = this.loose.drop('arm', at, new THREE.Vector3(v.x * .5 + rnd() * 5, 6 + Math.random() * 2, v.z * .5 + rnd() * 5), f.made?.skin ?? f.look.skin ?? 0xc98d68, 24, p.size); this.street.streaks?.stump(p, side, o.p);
	}
	// Nobody nearby stays clean
	soak(p) { for (const q of [...this.list, ...this.crew, ...this.police]) { if (q === p || q.out === false || q.mode !== 'up') continue; const d = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z); if (d < 4.5) { q.stained = Math.min(1, (q.stained ?? 0) + .75 - d * .12); this.figures.stain(q.f, q.stained); } } }
	// Someone leaves a car the quick way. at: their seat. v: how the car was moving
	throwOut(p, at, v, yaw, style) {
		p.out = true; p.mode = 'up'; p.mood = null; p.stay = .5; p.falls = 0; for (const k in p.w) p.w[k] = p.want[k] = 0;
		p.lastSlam=undefined; p.incident = p.hanging = null; p.f.has = new Set(p.f.look.has); p.f.lost = 0; this.figures.wear(p.f);
		p.pos.copy(at).setY(at.y - .4); p.yaw = yaw; p.stand(); p.hurt = Math.max(9, Math.hypot(v.x, v.z)); p.flop(v, 5 + Math.random() * 4, style ?? p.balance?.role.flight ?? pick(['windmill', 'run', 'seat', 'starfish'])); p.vel.set(0, 0, 0);
		return p;
	}

	// What a flying body might hit near here
	around(x, z) {
		const t = this.tmp, s = this.street;
		t.walls = s.walls.filter((b) => x > b.min.x - 3 && x < b.max.x + 3 && z > b.min.z - 3 && z < b.max.z + 3);
		t.knobs = s.knobs ? this.knobs.at(s.knobs, x, z).filter((b) => !b.on || b.on.visible) : [];
		t.poles = s.poles().filter((q) => Math.abs(q.x - x) < 3 && Math.abs(q.z - z) < 3); t.awnings = s.awnings.filter((a) => Math.abs(a.x - x) < a.half + 4 && Math.abs(a.z - z) < a.half + 4);
		t.cars = this.cars.filter((c) => Math.abs(c.x - x) < 6 && Math.abs(c.z - z) < 6); t.slip = .62 - .27 * shared.uWet.value;
		return t;
	}

	// cars: [{ x, z, vx, vz, fx, fz, half, spin, you, cop }], every one that could be hit or landed on.
	// tell(what, person, car, force): 'hit', 'dive', 'thud', 'trip', 'aboard'. you: { pos, speed, way(from) } your car
	update(dt, cars, tell = () => {}, you = null, present = true) {
		this.cars = cars;
		this.tellImpact=(p,force)=>tell('thud',p,null,force);
		this.stationary=cars.filter(c=>c.vx*c.vx+c.vz*c.vz<=6);
		const env = { around: (x, z) => this.around(x, z), thud: (p, k) => tell('thud', p, null, k), tell }, live = this.everyone, moving = cars.filter((c) => c.vx * c.vx + c.vz * c.vz > 6), wet = shared.uWet.value;
		for (const p of live) {
			p.update(dt, env);
			if (p.mode === 'up' && !p.hop && !p.cuffed) { this._watch(p, moving, dt, tell, live); }
			if (p.mode !== 'up') continue;
			// Blood on the ground is slippery
			if (!p.hop && !p.cuffed && this.street.streaks?.walk(p)) { p.stay = .5 + Math.random() * .4; p.stand(); p.flop({ x: p.vel.x * 1.25, y: 2.5, z: p.vel.z * 1.25 }, -3.4, 'seat'); tell('trip', p); continue; }
			if (p.kind === 'cop') this._copper(p, dt, you, tell); else if (p.kind === 'crew') this._mate(p, dt, you, tell); else this._stroller(p, dt, wet, you, tell);
		}
		// Bowling: anyone sent flying takes out whoever's in the way
		for (const a of live) if (a.mode === 'limp' && a.doll.speed > 4.2) for (const b of live) {
			if (b.mode !== 'up' || b.hop || b.kind === 'crew') continue;
			const x = b.pos.x - a.f.p[24], z = b.pos.z - a.f.p[26], y = a.f.p[25] - b.pos.y; if (x * x + z * z > .72 || y > 1.9) continue;
			const v = a.doll.v, d = { x: v[24] * .62 + x * 2, y: 3.4 + a.doll.speed * .12, z: v[26] * .62 + z * 2 }; b.stay = .5 + Math.random(); b.stand(); b.spill(d); b.flop(d, 3 + Math.random() * 3); b.by = a.by; tell('bowled', b, a.by);
		}
		// A sprinting officer can shoulder a shopper out of the way.
		for (const cop of this.police) {
			if (!cop.out || cop.mode!=='up' || cop.vel.lengthSq()<16) continue;
			for (const p of this.list) {
				if (p.mode!=='up' || cop.pos.distanceToSquared(p.pos)>.7 || !crossing(cop,p,1.5) || !this.canSee?.(cop.pos,p.pos)) continue;
				const v={x:cop.vel.x,y:3,z:cop.vel.z};
				p.stand(); p.spill(v); p.flop(v,4,'seat');
				emit('police.collision',{position:point(p.pos),target:'shopper',officerId:this.police.indexOf(cop)});
				break;
			}
		}
		// Officers converging at speed can tackle their partner by mistake.
		for (const [i,a] of this.police.entries()) for (const b of this.police.slice(i+1)) {
			if (!a.out || !b.out || a.mode !== 'up' || b.mode !== 'up' || !crossing(a,b)) continue;
			for (const [p,other] of [[a,b],[b,a]]) {
				p.stay = .65;
				p.flop({x:other.vel.x,y:2.6,z:other.vel.z},3,'dive');
			}
			emit('police.collision',{position:point(a.pos),target:'partner',officerId:i,partnerId:this.police.indexOf(b)});
		}
		// Nobody stands inside anybody else
		const lot = live.filter((p) => !p.r && p.mode === 'up' && !p.hop);
		for (const a of lot) for (const b of lot) { if (a === b) continue; const x = a.pos.x - b.pos.x, z = a.pos.z - b.pos.z, d = Math.hypot(x, z) || .01; if (d < .8) { a.pos.x += x / d * (.8 - d) * .3; a.pos.z += z / d * (.8 - d) * .3; } }
		this.loose.update(dt);
		// Advance balance on each physics step but build poses only once per image.
		const F = this.figures;
		if (present) F.begin();
		for (const p of live) {
			if (p.r && !present) continue;
			if (this.seen && p.r && !this.seen(p.pos.x, 1, p.pos.z, 1.6) && p.mode !== 'limp') continue;
			if (!p.out) continue;
			if (p.kind === 'crew') {
				if (p.mode === 'up') {
					const stride = p.balance.update(p, dt, wet);
					p.phase += dt * stride * lerp(4.6, 2.35, Math.min(1, p.w.run)) / p.size;
				}
				const loaded = p.cash > 0;
				p.want.carry = loaded ? 1 : 0;
				if (loaded !== p.f.has.has('case')) {
					if (loaded) p.f.has.add('case'); else p.f.has.delete('case');
					F.wear(p.f);
				}
			}
			if (!present) continue;
			p.stand(); F.show(p.f, { size: p.size, headYaw: p.mode === 'limp' ? 0 : p.look, headNod: p.mode === 'limp' ? 0 : p.nod, toeL: p.mode === 'limp' ? .5 : p.toes[0], toeR: p.mode === 'limp' ? .5 : p.toes[1] });
		}
		if (present) F.end();
	}

	// Cars: being hit by them, and doing something about it first
	_watch(p, moving, dt, tell, live) {
		p.nerve = Math.max(0, p.nerve - dt); p.scared = 0;
		for (const c of moving) {
			const rx = p.pos.x - c.x, rz = p.pos.z - c.z; if (rx * rx + rz * rz > 260) continue;
			const speed = Math.hypot(c.vx, c.vz), a = rx * c.fx + rz * c.fz, s = rx * c.fz - rz * c.fx;
			if (Math.abs(s) < 1.18 && Math.abs(a) < c.half + .3) {
				if (speed < 3.5) { p.pos.x += c.fz * Math.sign(s) * dt * 3; p.pos.z -= c.fx * Math.sign(s) * dt * 3; continue; }
				// Up and over. The faster you were going, the sillier it gets
				const up = (4.4 + speed * .23) * (Math.random() < .3 ? 1.5 : .85 + Math.random() * .3), v = { x: c.vx * .78 + c.fz * s * 2.5, y: up, z: c.vz * .78 - c.fx * s * 2.5 };
				p.stay = .5 + Math.random() * .9; p.stand(); p.spill(v); p.hurt = speed;
				// Some would rather hang on
				const ride = c.you && speed > 6 && (a > 0 || p.kind==="cop") && !live.some((o) => o.mode === 'limp' && o.doll.grip) && Math.random() < (p.kind==='cop' ? .68 : .3); p.by = c;
				if (p.kind==='cop') emit('police.incident',{kind:ride?'ride':'medic',officerId:p.badge,position:point(p.pos)});
				if (ride) { p.flop({ x: c.vx * .9, y: 5.5, z: c.vz * .9 }, 1.5, 'starfish'); p.doll.grip = { id: c.id, t: 0, hold: 2.6 + Math.random() * 3 }; p.ham = false; tell('ride', p, c, speed); return; }
				p.flop(v, 3.5 + speed * .34); tell('hit', p, c, speed); return;
			}
			const fx = c.vx / speed, fz = c.vz / speed, ahead = rx * fx + rz * fz, side = rx * fz - rz * fx;
			if (ahead < 0 || ahead > speed * .95 || Math.abs(side) > 2.5 || speed < 4.5) continue;
			const go = side < 0 ? -1 : 1, dx = fz * go, dz = -fx * go;
			p.scared = 1; p.dodge = [dx, dz];
			// Too late to run: throw yourself out of the way
			if (ahead / speed < .62 && !p.nerve && p.kind !== 'cop') {
				p.nerve = 4;
				if (!p.balance && Math.random() < .72) { p.yaw = Math.atan2(dx, dz); p.stay = .6 + Math.random() * .6; const v = { x: dx * 5.6 + fx * 1.2, y: 3.5, z: dz * 5.6 + fz * 1.2 }; p.stand(); if (Math.random() < .5) p.spill(v); p.flop(v, 2.3, 'dive'); p.by = c; tell('dive', p, c, speed); return; }
			}
		}
	}

	_stroller(p, dt, wet, you, tell = () => {}) {
		const q = p.want, walls = this.street.walls, up = p.habit === 'brolly' && !p.gone && (this.raining ?? wet > .4) && p.mode === 'up';
		q.brolly = up && !p.scared && !p.mood ? 1 : 0; if (p.habit === 'brolly') { const on = q.brolly > .5 && p.w.brolly > .5; if (on !== p.f.has.has('brolly')) { on ? p.f.has.add('brolly') : p.f.has.delete('brolly'); this.figures.wear(p.f); } }
		q.panic = p.scared || p.mood === 'flee' ? 1 : 0; q.fist = p.mood === 'cross' ? 1 : 0; q.dizzy = p.mood === 'dizzy' ? 1 : 0;
		q.carry = p.f.has.has('bag') || p.f.has.has('case') ? 1 - q.panic : 0; q.phone = p.f.has.has('phone') && !p.mood && !p.scared ? 1 : 0; q.pocket = p.habit === 'pocket' && !p.mood && !p.scared ? 1 : 0; q.dance = p.mascot && !p.mood && !p.scared ? 1 : 0;
		q.talk = p.idle && p.chat && !p.mood && !p.scared && !q.phone ? 1 : 0;
		if (!p.risen) { p.risen = () => {
			p.fled = 1; p.shows = (p.shows ?? 0) + 1;
			// First time up, most of them play to the crowd. Second time they just want to go home
			if (p.star) { p.star = false; p.act = pick(Object.keys(ACTS)); p.actT = 0; p.feel('act', ACTS[p.act].time + 1); tell(p.act, p); return; }
			const n = Math.random(); if (n < .25) { p.feel('strut', 4.5); return; }
		 p.feel(n < .42 ? 'cross' : n < .72 ? 'dizzy' : 'flee', 2 + Math.random() * 1.6); p.woozy = p.mood === 'dizzy' && Math.random() < .5; p.rant = 1; }; }
		for (const k in ACTS) q[k] = p.act === k && !p.scared ? 1 : 0; q.strut = p.mood === 'strut' && !p.scared ? 1 : 0;
		if (p.act && p.scared) p.act = null;
		if (p.act) {
			const a = ACTS[p.act], was = p.act; p.actT += dt; p.vel.set(0, 0, 0); p.pace(0, 0); if (you) p.face(Math.atan2(you.pos.x - p.pos.x, you.pos.z - p.pos.z), dt, 10);
			if (p.actT > a.time) {
				p.act = null; for (const k in ACTS) q[k] = 0;
				if (Math.random() < a.fall) { const s = Math.sin(p.yaw) * a.way, c = Math.cos(p.yaw) * a.way; p.stay = 1.1; p.flop({ x: s * 1.5, y: was === 'cool' ? 2.6 : .7, z: c * 1.5 }, was === 'cool' ? 4.5 : 2.2, was === 'cool' ? 'seat' : 'starfish'); tell('faint', p); } else p.feel('strut', 4.5);
			}
			return;
		}
		if (p.rant && p.mood) { p.rant = 0; tell(p.mood === 'dizzy' ? 'mumble' : 'rant', p); }
		if (p.incident) {
			const a = p.incident, dx = a.x-p.pos.x, dz = a.z-p.pos.z;
			if ((a.time -= dt) <= 0 || p.mood || p.scared) p.incident = null;
			else {
				q.talk = q.pocket = q.dance = 0;
				q.phone = a.action === 'film' ? 1 : 0;
				q.panic = a.action === 'scatter' ? 1 : 0;
				if (q.panic) { p.go(p.pos.x-dx,p.pos.z-dz,5,dt,walls); p.pace(0,1); p.fled = 1; }
				else if (!q.phone && Math.hypot(dx,dz)>5) { p.go(a.x,a.z,1.7,dt,walls); p.pace(1,0); }
				else { p.vel.set(0,0,0); p.pace(0,0); p.face(Math.atan2(dx,dz),dt,7); }
				return;
			}
		}
		if (p.scared) { p.vel.set(p.dodge[0] * 5.2, 0, p.dodge[1] * 5.2); p.face(Math.atan2(p.dodge[0], p.dodge[1]), dt, 14); p.move(dt, walls); p.pace(0, 1); p.fled = 1; return; }
		if (p.mood === 'cross' && you) { p.vel.set(0, 0, 0); p.face(Math.atan2(you.pos.x - p.pos.x, you.pos.z - p.pos.z), dt, 6); p.pace(0, 0); return; }
		if (p.mood === 'dizzy') {
			p.yaw += Math.sin(p.t * 1.7) * dt * 2.2; p.vel.set(Math.sin(p.yaw) * .7, 0, Math.cos(p.yaw) * .7); p.move(dt, walls); p.pace(.7, 0);
			// Nearly had it. Down again
			if (p.woozy && p.moodFor < .5) { p.woozy = false; p.stay = 1.4; p.flop({ x: Math.sin(p.yaw) * 1.4, y: 1.0, z: Math.cos(p.yaw) * 1.4 }, 1.6, 'starfish'); }
			return;
		}
		if (p.mood === 'flee' && you) { const dx = p.pos.x - you.pos.x, dz = p.pos.z - you.pos.z, d = Math.hypot(dx, dz) || 1; const [hx, hz] = this._on(p), k = Math.hypot(hx - p.pos.x, hz - p.pos.z) > 7 ? 1.4 : .25; p.go(p.pos.x + dx / d * 3 + (hx - p.pos.x) * k, p.pos.z + dz / d * 3 + (hz - p.pos.z) * k, 5, dt, walls); p.pace(0, 1); return; }
		const pace = p.stroll * (1 + .35 * wet), [x, z, dx, dz] = this._on(p), far = Math.hypot(x - p.pos.x, z - p.pos.z);
		if (far > 1.2) { p.go(x, z, 1.9, dt, walls); p.pace(1.05, 0); return; }
		p.fled = 0;
		if (p.idle) { if (far > .15) { p.go(x, z, 1.1, dt, walls); p.pace(.7, 0); } else { p.vel.set(0, 0, 0); p.pace(0, 0); p.home ??= Math.atan2(dz, -dx) + rnd() * 2; p.face(p.home, dt, 3); } return; }
		p.u = (p.u + pace * p.dir * dt + p.loop) % p.loop;
		p.go(x + dx * p.dir * .5, z + dz * p.dir * .5, pace, dt); p.pace(.55 + pace * .32, 0);
	}

	collapse(at) {
		this.notice(at);
		for(const p of [...this.crew,...this.police]) {
			if(!p.out || p.mode!=='up' || Math.hypot(p.pos.x-at.x,p.pos.z-at.z)>11) continue;
			if(p.recoil>.5) continue;
			p.recoil=1;
			p.sideStep=Math.sign((p.pos.x-at.x)*Math.cos(p.yaw)-(p.pos.z-at.z)*Math.sin(p.yaw)) || 1;
		}
	}

	notice(at) {
		for (const p of this.list) {
			if (p.mode !== 'up' || p.incident || p.act || p.mood) continue;
			const d = Math.hypot(p.pos.x-at.x,p.pos.z-at.z);
			const action = witness(d,p.f.has.has('phone'),p.seed);
			if (!action || this.canSee && !this.canSee(p.pos,at)) continue;
			p.incident = { action, x:at.x,z:at.z,time:2+p.seed*2 };
			if (action === 'scatter' && d < 5) { p.stand(); p.spill({x:0,y:3,z:1}); }
		}
	}

	// Police without a car. Keen, but not built for it
	_copper(p, dt, you, tell) {
		if (!you) return; you = you.pursuit?.(p) ?? you; const q = p.want, d = Math.hypot(you.pos.x - p.pos.x, you.pos.z - p.pos.z); q.fist = q.panic = q.dizzy = 0;
		p.risen ??= () => { p.feel('cross', .9); p.rant = 1; };
		if (p.rant) { p.rant = 0; tell('rant', p); }
		if (p.mood === 'cross' || d > 46) { q.fist = 1; p.vel.set(0, 0, 0); p.face(Math.atan2(you.pos.x - p.pos.x, you.pos.z - p.pos.z), dt, 6); p.pace(0, 0); return; }
		const profile=patrol[p.badge];
		p.recover=Math.max(0,(p.recover||0)-dt);
		if (!you.runner) p.lunge=null;
		if (profile.lunge && you.runner && !p.lunge && !p.recover && d>3 && d<4.9 && this.canSee(p.pos,you.pos)) {
			p.lunge={ x:(you.pos.x-p.pos.x)/d, z:(you.pos.z-p.pos.z)/d, time:p.badge===2 ? .62 : .48 };
			p.recover=4;
		}
		if (p.lunge) {
			const rush=p.lunge;
			q.fist=1;
			p.vel.set(rush.x*profile.lunge,0,rush.z*profile.lunge);
			p.move(dt,this.street.walls); if(p.mode!=='up') return; p.pace(0,1);
			if (d<1.25) { p.lunge=null; p.vel.set(0,0,0); }
			else if ((rush.time-=dt)<=0) {
				p.lunge=null;
				if(d>2.95) {
					emit('police.incident',{kind:'miss',officerId:p.badge,position:point(p.pos)});
					p.stay=.7; p.flop({x:p.vel.x,y:1.6,z:p.vel.z},3,'dive'); tell('trip',p);
				}
			}
			return;
		}
		if (d < (you.loan?2.3:2.7)) { q.fist = 1; p.vel.set(0, 0, 0); p.face(Math.atan2(you.pos.x - p.pos.x, you.pos.z - p.pos.z), dt, 8); p.pace(0, 0); p.tripIn = 1.2; return; }
		const to = you.way(p.pos); p.go(to.x, to.z, pursuitSpeed(p.badge,d), dt, this.street.walls); p.pace(0, 1);
		if(p.mode!=='up') return;
		// Own feet, mostly
		p.tripIn = (p.tripIn ?? profile.trip + Math.random() * 2) - dt;
		if (p.tripIn < 0) { p.tripIn = profile.trip + Math.random()*3; p.stay = .5; p.spill(p.vel); p.flop({ x: p.vel.x * 1.35, y: 2.1, z: p.vel.z * 1.35 }, 2.6, 'dive'); tell('trip', p); }
	}

	// Your lot. All they want is to be back in the car
	_mate(p, dt, you, tell) {
		if (!you) return; const q = p.want, d = Math.hypot(you.pos.x - p.pos.x, you.pos.z - p.pos.z); q.panic = 1; q.fist = p.cuffed ? 1 : 0;
		if (p.hop) {
			// At jogging speed, catch the sill and scramble in. A sharp
			// swerve before getting a knee up can shake a passenger free.
			const grip = you.grip?.(p.seat);
			if (grip && p.seat && p.hop === 1 && you.speed > 3 && !p.hanging) p.hanging = { age:0 };
			if (p.hanging && grip) {
				const h = p.hanging;
				h.age += dt;
				p.pos.lerpVectors(p.jump,grip.at,Math.min(1,h.age*6));
				p.pos.y += .18;
				p.vel.set(0,0,0);
				p.face(Math.atan2(you.pos.x-p.pos.x,you.pos.z-p.pos.z),dt,12);
				p.pace(0,1);
				if (h.age < .18) return;
				if (Math.abs(grip.spin)>1.9 || you.speed>13) {
					p.hanging = p.jump = null;
					p.hop = 0;
					p.flop({x:grip.velocity.x*.8,y:3,z:grip.velocity.z*.8},4,'windmill');
					emit('crew.slipped',{crewId:p.seat,position:point(p.pos)});
					return;
				}
				if (h.age < .65 && you.speed>2) return;
				p.hanging = null;
				p.jump = p.pos.clone();
			}
			// Head first through the window
			p.vel.set(0, 0, 0); p.hop += dt * 2.6; const k = Math.min(1, p.hop - 1), s = you.seat(p.seat); p.pos.lerpVectors(p.jump, s.setY(p.jump.y + .35), k); p.pos.y += Math.sin(k * Math.PI) * .7; q.panic = 0;
			if (k >= 1) { p.balance?.reset(); p.hop = 0; p.out = false; tell('aboard', p); }
			return;
		}
		if (you.steer?.(p, dt, this.street.walls)) return;
		if (d < 2.95 && you.speed < 9) { p.hop = 1; p.jump = p.pos.clone(); p.face(Math.atan2(you.pos.x - p.pos.x, you.pos.z - p.pos.z), 1, 1); return; }
		const to = you.way(p.pos); p.go(to.x, to.z, you.loadedSpeed?.(p) ?? 7.6, dt, this.street.walls); p.pace(0, 1.05);
	}
}
