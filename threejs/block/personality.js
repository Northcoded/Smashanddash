// Seat identity follows the person through a controller handoff.
// All upright motion below is pose-only. Never write to the controller's velocity.
export const cast = [
	{ name: 'Silas', tempo: .94, bank: 1.3, guard: .42, flight: 'seat' },
	{ name: 'Vern', tempo: .88, bank: .86, guard: .28, flight: 'windmill' },
	{ name: 'Rafe', tempo: 1.23, bank: 1.1, guard: 1, flight: 'run' },
	{ name: 'Perry', tempo: 1.05, bank: .95, guard: .68, flight: 'starfish' }
];
const clamp = (x, limit = 1) => Math.max(-limit, Math.min(limit, x));
const mix = (a, b, w) => a + (b - a) * w;
function arm(a, target, weight) {
	for (let i = 0; i < 4; i++) a[i] = mix(a[i], target[i], weight);
}

// Damped angular springs. The shoulders lag the hips, the arms lag the shoulders.
class Spring {
	constructor() { this.x = this.v = 0; }
	step(target, h, rate) {
		this.v += ((target - this.x) * rate * rate - 1.24 * rate * this.v) * h;
		this.x += this.v * h;
	}
}
export class Balance {
	constructor(seat) {
		this.role = cast[seat];
		this.pitch = new Spring();
		this.roll = new Spring();
		this.arms = new Spring();
		this.reset();
	}
	reset() {
		for (const s of [this.pitch, this.roll, this.arms]) s.x = s.v = 0;
		this.vx = this.vz = this.flinch = this.load = this.scramble = this.wobble = 0;
	}
	recover(side) {
		this.reset();
		this.wobble = 1;
		this.roll.v = 4 * side;
		this.pitch.v = -3;
	}
	update(p, dt, wet) {
		if (dt <= 0) return;
		const { x, z } = p.vel, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
		const dx = x - this.vx, dz = z - this.vz;
		this.vx = x; this.vz = z;
		// Changes of direction feed a bounded impulse, including a little overshoot on stops.
		const longitudinal = dx * s + dz * c, lateral = dx * c - dz * s;
		this.pitch.v = clamp(this.pitch.v + longitudinal * .68, 8);
		this.roll.v = clamp(this.roll.v - lateral * .88 * this.role.bank, 9);
		const speed = Math.hypot(x, z);
		const skid = Math.hypot(dx, dz) * (1 + .6 * wet);
		this.scramble = Math.max(this.scramble * Math.exp(-6 * dt), Math.min(1, skid / 5));
		const danger = p.scared || p.caught > 0;
		this.flinch = mix(this.flinch, danger ? 1 : 0, 1 - Math.exp(-dt * (danger ? 20 : 4)));
		this.load = mix(this.load, Math.min(1, (p.cash || 0) / 600), 1 - Math.exp(-dt * 10));
		this.wobble = Math.max(0, this.wobble - dt * 1.35);
		const n = Math.ceil(dt * 120), h = dt / n;
		for (let i = 0; i < n; i++) {
			this.pitch.step(0, h, 15);
			this.roll.step(-clamp((x*c-z*s) / 7) * .22 * this.role.bank, h, 13);
			this.arms.step(clamp(this.roll.x * 2.2 + this.pitch.x), h, 10);
		}
		return this.role.tempo * speed + this.scramble * 3.2;
	}
	pose(p, q) {
		if (p.cuffed) return q;
		const [left, right] = q.arms, run = p.w.run, wave = Math.sin(p.phase);
		const panic = this.flinch * this.role.guard, load = this.load;
		const catchSelf = Math.min(1, this.wobble + .7 * this.scramble + Math.abs(this.arms.x));
		q.lean += clamp(this.pitch.x, .36);
		q.roll += clamp(this.roll.x, .44) + this.wobble * .18 * Math.sin(p.t * 17);
		q.twist += this.arms.x * .25;
		q.headPitch -= .45 * this.pitch.x;
		p.look += clamp(this.arms.x, .6);
		if (p.seat === 0) {
			// Silas keeps his shoulders quiet, even at a sprint.
			q.headPitch -= .13;
			q.twist *= .4;
			for(const a of q.arms) arm(a,[.04,.13,.14,0],.78);
		} else if (p.seat === 1) {
			// Vern rocks from foot to foot.
			q.roll += wave * run * .17;
			q.sway += wave * run * .05;
			left[1] += .38; right[1] += .38;
		} else if (p.seat === 2) {
			// Rafe leads with his chest and checks the crowd.
			q.lean -= .11;
			q.twist += .30 * run;
			p.look += .42 * Math.sin(p.t * 2.2);
			for(const a of q.arms) { a[1]+=.36; a[2]+=.5; }
		} else {
			// Perry reaches for the till and then lists toward the heavy case.
			q.roll += wave * run * .18 - load * .25;
			q.sway += wave * run * .055;
			arm(right, [1.42, .19, .22, .16], run * (1 - load));
			p.look += .55 * load;
		}
		arm(left, [.72, 1.32, .28, .12], catchSelf);
		arm(right, [.74, 1.32, .3, .1], catchSelf);
		for (const a of q.arms) arm(a, [2.07, .55, 1.27, 1.12], panic);
		arm(left, [.1, .36, .33, .12], Math.min(1, load * 2));
		if (p.seat === 3) arm(right, [1.12, .85, .47, .16], load);
		// Something enormous, over their head
		if (p.haul) { q.lean -= .06; for (const a of q.arms) arm(a, [2.95, .22, .18, .05], 1); }
		if (p.hop) {
			const dive = Math.sin(Math.PI * clamp(p.hop - 1));
			q.lean = mix(q.lean, 1.35, dive);
			for (const a of q.arms) arm(a, [2.96, .2, .12, .04], dive);
		}
		return q;
	}
}

// Colours still identify the seats when the crew splits up on foot.
export function wardrobe(kind,i) {
	const cop=kind==='cop';
	const look=cop ? [
		[0x23345a,0xbb8259,0x271809,1.07,.35,[]],
		[0x304678,0x855337,0x17120f,.97,.12,[]],
		[0x202e50,0xe0ac8a,0x7a5430,1.11,1.65,['tash']],
		[0x465979,0xecc3a5,0x9a9692,.99,.85,['tash','glasses']]
	] : [
		[0x222327,0xbb8259,0x17120f,1.06,.08,['short']],
		[0x932f26,0xecc3a5,0x7a4322,.98,1.43,['short','tash']],
		[0x286047,0x855337,0x24180f,1.09,.66,['short','glasses','bracelet']],
		[0x3a3f58,0xe0ac8a,0x482814,.96,0,['short','tie']]
	];
	const [top,skin,hair,size,girth,has]=look[i];
	return {body:(cop?['merrow','merrow','koski','koski']:['silas','vern','rafe','perry'])[i],top,skin,hair,size,girth,has:cop?['police',...has]:has,
		under:i===3?'bald':'short',inner:cop?top:[0x343438,0xf4d3a2,0xf8eee1,0xe9ab29][i],
		legs:cop?0x182038:0x23242c,shoe:0x15130f,cloth:!cop && i===1?2:0};
}

// A short recoil followed by a slower recovery. Keep the loot hand on its case.
export function react(p,q) {
	if(p.cuffed || p.hanging || p.hop || p.lunge || p.mode!=='up') return q;
	const run=p.w.run, wave=Math.sin(p.phase);
	switch(p.badge) {
		case 0: q.headPitch-=.18; q.lean+=.12*run; break;
		case 1: q.roll+=.14*wave*run; q.twist+=.23*run; break;
		case 2: q.sway+=.07*wave*run; for(const a of q.arms) a[1]+=.25; break;
		case 3: q.lean+=.16; for(const l of q.legs) l[0]*=.76; break;
	}
	if(!(p.recoil>0)) return q;
	const t=p.recoil, weight=Math.min(1,(1-t)*7)*t*t;
	// Silas blinks, Vern ducks, Rafe shields his hair, Perry throws up both hands.
	const id=p.badge===undefined?p.seat:4+p.badge;
	const strength=weight*[.14,.85,.72,1,.63,.9,.48,.35][id];
	q.lean+=strength*[.15,.85,.28,-.56,.42,-.42,.68,.25][id];
	q.roll+=strength*p.sideStep*.32;
	q.headPitch+=strength*.5;
	for(const [i,a] of q.arms.entries()) {
		if(i===0 && p.cash) continue;
		arm(a,[id===3?2.9:id===2?2.45:1.7,.55,1.18,.5],strength);
	}
	return q;
}
