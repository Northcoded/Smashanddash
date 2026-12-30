// Chase camera. Sits behind the car looking well up the road. When anyone is out of the car,
// thrown out or robbing, it pulls back and up until the car and everyone outside fit in frame.
import * as THREE from 'three';

const CHASE = { back: 22, up: 15.5, ahead: 10 };
const WIDE = { back: 15, up: 20, perSpread: 1.35, maxSpread: 45 };
const UP = new THREE.Vector3(0, 1, 0);
const PULL_BACK_SPEED = 2.6;   // per second
const RETURN_SPEED = 1.5;

export class ChaseCamera {
	constructor(camera, car) {
		this.camera = camera;
		this.dir = car.forward();
		this.wide = 0;       // 0 chasing, 1 fully pulled back
		this.spread = 0;
		this.mid = car.group.position.clone();
		this.focus = new THREE.Vector3();
	}

	// outside: positions of everyone not in the car.
	shake(power) { this.jolt = Math.min(1.4, Math.max(this.jolt ?? 0, power)); }

	// close: a tighter view for robbing on foot.
	// face: a fixed way to look, instead of following the car round.
	update(dt, car, outside, close = false, face = null) {
		const carPos = car.group.position;
		const out = outside.length > 0;
		this.wide += ((out ? 1 : 0) - this.wide) * (1 - Math.exp(-(out ? PULL_BACK_SPEED : RETURN_SPEED) * dt));

		// Turn with the car, slower when pulled back so the view stays calm.
		const turn = 1 - Math.exp(-(out ? 0.6 : 3.2) * dt);
		if (car.tune?.slide && !out && !face) {
			// In a slide, look where the car is going rather than where its nose points. In a doughnut, hold still and let it spin.
			const v = car.body.linvel(), s = Math.hypot(v.x, v.z), f = car.forward(), L = car.loose ?? 0;
			const spinning = L > .4 && Math.abs(car.turn) > 1.2 && s < 10 || car.burning;
			this.calm = (this.calm ?? 0) + ((spinning ? 1 : 0) - (this.calm ?? 0)) * (1 - Math.exp(-dt * (spinning ? 9 : 2.2)));
			if (s > 6 && L > .05) f.lerp(new THREE.Vector3(v.x / s, 0, v.z / s), Math.min(1, L * 1.4));
			const off = Math.atan2(this.dir.z * f.x - this.dir.x * f.z, this.dir.x * f.x + this.dir.z * f.z);
			const rate = THREE.MathUtils.clamp(off * 3.4, -2.7, 2.7) * (1 - this.calm);
			this.swing = (this.swing ?? 0) + (rate - (this.swing ?? 0)) * (1 - Math.exp(-11 * dt));
			this.dir.applyAxisAngle(UP, this.swing * dt);
		} else this.dir.lerp(face ?? car.forward(), face ? 1 - Math.exp(-3 * dt) : turn).setY(0);
		if (this.dir.lengthSq() < 0.01) this.dir.copy(car.forward());
		this.dir.normalize();

		// Centre and size of the group that has to stay on screen.
		const box = new THREE.Box3().setFromPoints([carPos, ...outside]);
		const mid = box.getCenter(new THREE.Vector3()).setY(0);
		const spread = Math.min(WIDE.maxSpread, box.getSize(new THREE.Vector3()).setY(0).length() / 2);
		const ease = 1 - Math.exp(-4 * dt);
		this.mid.lerp(out ? mid : carPos, out ? ease : 1 - Math.exp(-10 * dt));
		this.spread += ((out ? spread : 0) - this.spread) * ease;

		const at = (base, back, up) => base.clone().addScaledVector(this.dir, -back).setY(up);
		// Room behind for something on a rope
		this.tow = (this.tow ?? 0) + ((car.towing ? 1 : 0) - (this.tow ?? 0)) * (1 - Math.exp(-2.2 * dt)); const T = this.tow;
		const lift = this.lift ?? 0, chase = at(carPos, CHASE.back - 9 * lift + 4.5 * T, CHASE.up + 11 * lift + 3 * T);   // lift: raised to see over a building
		this.tight = (this.tight ?? 0) + ((close ? 1 : 0) - (this.tight ?? 0)) * ease;
		const pull = this.spread * (WIDE.perSpread - 0.25 * this.tight);
		const wide = at(this.mid, WIDE.back - 5 * this.tight + pull, WIDE.up - 7 * this.tight + pull);
		const k = this.wide * this.wide * (3 - 2 * this.wide);
		const look = carPos.clone().addScaledVector(this.dir, CHASE.ahead - 7 * lift - 4 * (this.calm ?? 0) - 5.5 * T).setY(1.5).lerp(this.mid.clone().setY(0.5), k);
		this.camera.position.copy(chase.lerp(wide, k));
		// A glance at something worth seeing, then back to the road
		if (this.glance) { const g = this.glance; g.t += dt; if (g.t > g.time) this.glance = null; else look.lerp(g.at(), Math.sin(Math.PI * Math.min(1, g.t / g.time)) * g.much); }
		this.camera.lookAt(look);
		// Shake after a hit, dying away.
		this.jolt = Math.max(0, (this.jolt ?? 0) - dt * 2.2);
		this.time = (this.time ?? 0) + dt;
		const j = this.jolt * this.jolt, t = this.time * 38;
		this.camera.position.x += Math.sin(t) * j * 0.7;
		this.camera.position.y += Math.sin(t * 1.3 + 1) * j * 0.6;
		this.camera.rotateZ(Math.sin(t * 0.9 + 2) * j * 0.014);
		this.focus.copy(carPos).lerp(this.mid, k);
	}
}
