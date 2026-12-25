// Things you throw out of the back of the car. You only have what you've unlocked in the garage.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
function build(list) {
	const g = new THREE.Group();
	for (const [geo, material, x = 0, y = 0, z = 0] of list) {
		const m = new THREE.Mesh(geo, material);
		m.position.set(x, y, z);
		m.castShadow = m.receiveShadow = true;
		g.add(m);
	}
	return g;
}
const block = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, r);

const MAKE = {
	oil() {
		const s = new THREE.Shape();
		for (let i = 0; i <= 40; i++) {
			const a = (i / 40) * Math.PI * 2, r = 2.5 + Math.sin(a * 3 + 1) * 0.35 + Math.sin(a * 5) * 0.25;
			s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
		}
		const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 24).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({
			color: 0x0b0a10, roughness: 0.06, envMapIntensity: 3, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 700],
			polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8,
		}));
		m.position.y = 0.05;
		m.receiveShadow = true;
		const g = new THREE.Group();
		g.add(m);
		return g;
	},
	nails() {
		const steel = mat(0xc9ced8, { metalness: 0.7, roughness: 0.25, emissive: 0x555a66, emissiveIntensity: 0.4 }), list = [[block(5.6, 0.06, 0.7), mat(0x33343f), 0, 0.05]];
		for (let i = 0; i < 26; i++) list.push([new THREE.ConeGeometry(0.09, 0.42, 6), steel, -2.7 + i * 0.216, 0.28, ((i * 7) % 5 - 2) * 0.12]);
		return build(list);
	},
	donuts() {
		const g = build([[block(1.7, 0.5, 1.7, 0.08), mat(0xff8fc0), 0, 0.25], [block(1.74, 0.12, 1.74, 0.05), mat(0xfff4f8), 0, 0.53]]);
		const big = build([[new THREE.TorusGeometry(0.72, 0.36, 14, 28), mat(0xd9964f)], [new THREE.TorusGeometry(0.72, 0.33, 14, 28), mat(0xff5fa2, { roughness: 0.25 }), 0, 0, 0.09]]);
		const colors = [0xffffff, 0xffd23f, 0x5fd0ff, 0x7dff9e];
		for (let i = 0; i < 22; i++) {
			const a = i * 0.9, r = 0.55 + (i % 3) * 0.16, s = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.1, 3, 5), mat(colors[i % 4]));
			s.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.41);
			s.rotation.z = i * 1.7;
			big.add(s);
		}
		big.position.y = 2;
		g.add(big);
		g.userData.spin = big;
		return g;
	},
	piano() {
		const black = new THREE.MeshPhysicalMaterial({ color: 0x15141b, roughness: 0.2, clearcoat: 1, envMapIntensity: 2.5 }), white = mat(0xfffaf0), gold = mat(0xe0b04a, { metalness: 0.6, roughness: 0.3 });
		const list = [[block(2.5, 0.55, 1.7), black, 0, 1.05], [block(2.5, 0.16, 0.5), black, 0, 0.86, 1.02], [block(2.3, 0.05, 0.4, 0.02), white, 0, 0.97, 1.04], [block(2.2, 0.04, 1.4, 0.02), gold, 0, 1.33, -0.1]];
		for (let i = 0; i < 12; i++) if (i % 7 !== 2 && i % 7 !== 6) list.push([block(0.08, 0.06, 0.22, 0.02), black, -1.02 + i * 0.19, 1.02, 0.95]);
		for (const [x, z] of [[-1.05, 0.75], [1.05, 0.75], [0, -0.65]]) list.push([new THREE.CylinderGeometry(0.11, 0.08, 0.8, 8), black, x, 0.4, z]);
		const g = build(list), lid = build([[block(2.4, 0.08, 1.6), black, 0, 0, 0.8]]);
		lid.position.set(0, 1.36, -0.85);
		lid.rotation.x = -0.75;
		g.add(lid);
		return g;
	},
	castle() {
		const red = mat(0xff4d5e, { roughness: 0.35 }), yellow = mat(0xffd23f, { roughness: 0.35 }), blue = mat(0x3f8cff, { roughness: 0.35 });
		const list = [[block(6, 1, 6, 0.45), blue, 0, 0.5]];
		for (let i = 0; i < 5; i++) list.push([block(5, 0.35, 0.95, 0.17), i % 2 ? yellow : red, 0, 1.02, -2 + i]);
		for (const x of [-2.5, 2.5]) for (const z of [-2.5, 2.5]) list.push([new THREE.CapsuleGeometry(0.55, 2.2, 6, 14), x * z > 0 ? red : yellow, x, 2, z], [new THREE.ConeGeometry(0.75, 1.1, 14), blue, x, 4, z]);
		return build(list);
	},
};

export class Gadgets {
	constructor(o) {
		Object.assign(this, o);   // scene, wreck, effects, car, cops, hud, save, defs
		this.items = [];
		this.reset();
	}

	get owned() { return this.defs.filter((d) => this.save.owns(d.id)); }
	get current() { return this.owned[this.pick % Math.max(1, this.owned.length)]; }

	reset() {
		for (const i of this.items) this.scene.remove(i.mesh);
		this.items = [];
		this.left = Object.fromEntries(this.defs.map((d) => [d.id, d.uses]));
		this.pick = 0;
		this.wait = 0;
	}

	next() { if (this.owned.length) this.pick = (this.pick + 1) % this.owned.length; }

	// Wrecking a cop earns another go with something you own.
	reward() {
		if (!this.owned.length) return;
		const d = this.owned[Math.floor(Math.random() * this.owned.length)];
		this.left[d.id]++;
		this.hud.pop(`+1 ${d.name}`);
	}

	use() {
		const d = this.current;
		if (!d || this.wait > 0) return;
		if (!this.left[d.id]) { this.next(); return; }
		this.left[d.id]--;
		this.wait = 0.5;
		const back = this.car.group.localToWorld(new THREE.Vector3(0, 0, d.id === 'castle' ? 6.5 : 4)), mesh = MAKE[d.id]();
		const q = this.car.group.quaternion.clone(), v = this.car.body.linvel();
		const item = { id: d.id, mesh, pos: back.clone().setY(0), age: 0, hit: new Map(), life: d.id === 'donuts' ? 11 : 32 };
		if (d.id === 'piano') {
			const box = new THREE.Box3(new THREE.Vector3(-1.2, 0, -0.9), new THREE.Vector3(1.2, 1.4, 1.2));
			this.wreck.addLoose(mesh, box, back.setY(0.9), q, new THREE.Vector3(v.x * 0.35, 2, v.z * 0.35), 1.5, { mass: 380 });
			item.loose = this.wreck.loose.at(-1);
			item.life = 60;
		} else {
			mesh.position.copy(item.pos);
			mesh.quaternion.copy(q);
			this.scene.add(mesh);
		}
		this.items.push(item);
		this.effects.dust(item.pos.clone().setY(0.4), 4, 1);
		if (!this.left[d.id]) this.next();
	}

	// Call before the physics step.
	update(dt) {
		this.wait -= dt;
		this.items = this.items.filter((i) => {
			i.age += dt;
			if (i.loose) {
				if (!this.wreck.loose.includes(i.loose)) return false;
				i.pos.copy(i.mesh.position).setY(0);
			} else {
				// Pop out with a bounce, shrink away at the end.
				const u = Math.min(1, i.age / 0.35), pop = i.id === 'oil' ? u * (2 - u) : 1 + Math.sin(u * Math.PI * 1.5) * (1 - u) * 0.8 - (1 - u) ** 3;
				i.mesh.scale.setScalar(Math.max(0.01, pop * Math.min(1, (i.life - i.age) * 2)));
				if (i.mesh.userData.spin) { i.mesh.userData.spin.rotation.y += dt * 2.2; i.mesh.userData.spin.position.y = 2 + Math.sin(i.age * 3) * 0.15; }
			}
			if (i.id === 'donuts') { if (i.age > 0.3) this.cops.tempt(i.pos, i.life - i.age); } else {
				for (const u of this.cops.units) if (u.alive) this._touch(i, u.car, u);
				if (i.age > 1.6) this._touch(i, this.car, null);
			}
			if (i.age < i.life && !i.done) return true;
			if (!i.loose) this.scene.remove(i.mesh);
			return false;
		});
	}

	// unit is null for your own car. Yes, you can slip on your own oil.
	_touch(i, car, unit) {
		const reach = { oil: 3, nails: 2.9, piano: 3.1, castle: 4.2 }[i.id];
		const p = car.group.position, speed = car.horizontalSpeed();
		if (Math.hypot(p.x - i.pos.x, p.z - i.pos.z) > reach || p.y > 1.5) return;
		if ((i.hit.get(car) ?? -9) > i.age - 2.5) return;
		const v = car.body.linvel();
		if (i.id === 'oil') {
			if (speed < 5) return;
			car.slip = unit ? 1.7 : 0.9;
			car.spin = (Math.random() < 0.5 ? -1 : 1) * (unit ? 8 : 5);
			if (unit) this.cops.hurt(unit, 1);
		} else if (i.id === 'nails') {
			this.effects.crashSparks(p);
			if (unit) { unit.flat = true; this.cops.hurt(unit, 1); car.slip = 0.5; car.spin = 3; } else car.slip = 0.5;
			i.uses = (i.uses ?? 0) + 1;
			if (i.uses >= 3) i.done = true;
		} else if (i.id === 'piano') {
			if (speed < 8 || !unit) return;
			this.effects.bits(i.pos.clone().setY(1), new THREE.Vector3(v.x * 0.5, 3, v.z * 0.5), 26, 0x15141b);
			this.effects.bits(i.pos.clone().setY(1), new THREE.Vector3(v.x * 0.6, 5, v.z * 0.6), 22, 0xfffaf0);
			i.loose.fade = 0.9;
			i.done = true;
			this.cops.hurt(unit, 9);
		} else if (i.id === 'castle') {
			if (speed < 6) return;
			car.body.setLinvel({ x: v.x * 0.8, y: unit ? 15 : 10, z: v.z * 0.8 }, true);
			car.spin = 7;
			car.slip = unit ? 3 : 0;
			if (unit) unit.air = 0.5;
		}
		i.hit.set(car, i.age);
	}
}
