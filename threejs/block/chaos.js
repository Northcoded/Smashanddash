// Local +Z points through the windscreen. Integrate velocity changes in world
// space first so a spinning car doesn't invent a second sideways impact.
const limit = (x, max) => Math.max(-max, Math.min(max, x));
export class Cabin {
	constructor(count) {
		this.seats = Array.from({ length: count }, () => ({ occupied: true }));
		this.reset();
	}
	reset() {
		this.last = null;
		this.bent = [0, 0, 0, 0];
		for (const s of this.seats) Object.assign(s, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, angle: 0, swing: 0, loose: false, open: 0 });
	}
	hit({ at, deep }) {
		if (deep < .14) return;
		const i = (at.x < 0 ? 1 : 0) + (at.z < -.25 ? 2 : 0);
		this.bent[i] = Math.max(this.bent[i], deep * .48);
		const s = this.seats[i];
		if (s && Math.abs(at.z) < 1.6) {
			s.loose = true;
			s.swing = 6;
			return i;
		}
	}
	step(dt, v, f) {
		const was = this.last ?? v;
		const dx = was.x - v.x, dz = was.z - v.z;
		const lateral = dx * f.z - dz * f.x, forward = dx * f.x + dz * f.z;
		this.last = { x: v.x, z: v.z };
		for (const [i,s] of this.seats.entries()) {
			const spring = [145, 92, 115, 72][i], gain = i ? .26 : .16;
			s.vx += gain * lateral;
			s.vz += gain * forward;
			s.vy -= .085 * Math.hypot(dx, dz);
			for (const key of ['x','y','z']) {
				const vel = 'v' + key;
				s[vel] = limit((s[vel] - s[key] * spring * dt) * Math.exp(-8 * dt), 4);
				s[key] = limit(s[key] + s[vel] * dt, key === 'y' ? .065 : .21);
			}
			s.open = Math.max(0, s.open - dt);
			const target = s.open ? 1.05 : s.loose ? .22 : 0;
			if (s.loose) s.swing += lateral * (i % 2 ? -.8 : .8) - forward * Math.sin(s.angle);
			s.swing += ((target - s.angle) * (s.loose ? 26 : 150) - s.swing * (s.loose ? 3 : 18)) * dt;
			s.angle += s.swing * dt;
			if (s.angle < 0 || s.angle > 1.25) s.swing *= -.32;
			s.angle = Math.max(0, Math.min(1.25, s.angle));
		}
	}
}

// Friction, restitution and minimum speed at which a prop reacts.
export const surfaces = {
	metal: [.56,.19,3], wood: [.68,.12,2.5], glass: [.44,.05,2],
	rubber: [.86,.48,3], fabric: [.82,.04,2], plastic: [.42,.34,2.5]
};
export function material(kind) {
	switch (kind) {
	case 'bench': case 'market': case 'patio': case 'box': return 'wood';
	case 'cone': return 'rubber';
	case 'bags': return 'fabric';
	case 'paper': return 'glass';
	case 'bin': case 'drum': return 'plastic';
	default: return 'metal';
	}
}

export function reaction(p, speed) {
	if(p.kind==='pump') return !p.spent && (speed>=4 || p.up<.6) ? 'ignite' : undefined;
	if (p.spent || (speed < surfaces[material(p.kind)][2] && p.up > .72)) return;
	switch (p.kind) {
	case 'hydrant': return 'jet';
	case 'market': return 'fruit';
	case 'bin': case 'bags': return 'trash';
	case 'paper': return 'glass';
	case 'scaffold': case 'patio': return 'collapse';
	case 'cart': return 'roll';
	}
}

export function witness(distance, phone, nerve) {
	if (distance > 17) return;
	if (distance < 4 || nerve < .25) return 'scatter';
	return phone ? 'film' : 'inspect';
}

export function crossing(a, b, threshold = 4) {
	const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
	return dx*dx + dz*dz < 1.35 && (a.vel.x-b.vel.x)*dx + (a.vel.z-b.vel.z)*dz > threshold;
}

// A single delayed ignition per pump, even when two blasts overlap.
export class Ignitions {
	pending=new Map();
	arm(pump,delay) {
		if(pump.spent || this.pending.has(pump)) return false;
		this.pending.set(pump,delay);
		return true;
	}
	step(dt,ignite) {
		if(!this.pending.size) return;
		const ready=[];
		for(const [pump,time] of this.pending) {
			if(time<=dt+1e-8) ready.push(pump);
			else this.pending.set(pump,time-dt);
		}
		for(const pump of ready) {
			this.pending.delete(pump);
			pump.spent=true;
			ignite(pump);
		}
	}
	reset() { this.pending.clear(); }
}

export function shove(origin,target,radius,power) {
	const dx=target.x-origin.x, dz=target.z-origin.z, d=Math.hypot(dx,dz);
	if(d>=radius) return;
	const speed=power*(1-d/radius);
	return {x:d?speed*dx/d:0,y:speed*.55,z:d?speed*dz/d:0};
}
