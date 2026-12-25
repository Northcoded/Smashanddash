// Crash sparks with three.quarks 0.16, and chunky tyre smoke drawn as solid puffs so it
// catches shadows, headlights and sirens.
// Each effect is a short one-shot system: a single burst at time 0, then the system is
// removed once its particles have finished.
import * as THREE from 'three';
import {
	BatchedRenderer,
	ParticleSystem,
	ConstantValue,
	IntervalValue,
	ConstantColor,
	SphereEmitter,
} from 'three.quarks';

const SPARK_LIFE = 0.6;   // seconds a spark lives, at most
const PUFFS = 320;        // most smoke and dust puffs alive at once
const FLAMES = 90;
const CHIPS = 700;        // little bricks, leaves and splinters

// A soft round sprite, so particles don't draw as hard squares.
function softDot() {
	const c = document.createElement('canvas');
	c.width = c.height = 64;
	const ctx = c.getContext('2d');
	const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
	g.addColorStop(0, 'rgba(255,255,255,1)');
	g.addColorStop(1, 'rgba(255,255,255,0)');
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, 64, 64);
	return new THREE.CanvasTexture(c);
}

export class Effects {
	constructor(scene) {
		this.scene = scene;
		this.batch = new BatchedRenderer();
		scene.add(this.batch);
		this.time = 0;
		this.active = []; // { system, expiresAt }

		const map = softDot();
		this.sparkMaterial = new THREE.MeshBasicMaterial({
			color: 0xffffff,
			transparent: true,
			depthWrite: false,
			map,
			blending: THREE.AdditiveBlending,
		});
		const ball = new THREE.IcosahedronGeometry(1, 2);
		this.puffs = this._pool(ball, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, emissive: 0x4a4652, emissiveIntensity: 0.5 }), PUFFS, true);
		this.fire = this._pool(ball, new THREE.MeshBasicMaterial({ fog: false }), FLAMES);
		this.chips = this._pool(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8 }), CHIPS, true);
		this.flash = new THREE.PointLight(0xffa040, 0, 45, 1.4);
		scene.add(this.flash);
	}

	// Builds one burst at position and removes it when it's done.
	_burst(position, { count, life, speed, size, color, radius, material, lifeSpan }) {
		const system = new ParticleSystem({
			duration: 0.2,
			looping: false,
			startLife: life,
			startSpeed: speed,
			startSize: size,
			startColor: color,
			emissionOverTime: new ConstantValue(0),
			emissionBursts: [{ time: 0, count: new ConstantValue(count), cycle: 1, interval: 0, probability: 1 }],
			shape: new SphereEmitter({ radius, thickness: 1 }),
			material,
		});
		system.emitter.position.copy(position);
		this.scene.add(system.emitter);
		this.batch.addSystem(system);
		this.active.push({ system, expiresAt: this.time + lifeSpan });
	}

	// Sparks where the car hit something.
	crashSparks(position) {
		this._burst(position, {
			count: 40,
			life: new IntervalValue(0.25, SPARK_LIFE),
			speed: new IntervalValue(4, 10),
			size: new IntervalValue(0.05, 0.12),
			color: new ConstantColor(new THREE.Vector4(1.0, 0.75, 0.35, 1.0)),
			radius: 0.2,
			material: this.sparkMaterial,
			lifeSpan: SPARK_LIFE + 0.4,
		});
	}

	// A set of instanced shapes reused in turn.
	_pool(geometry, material, count, shadow = false) {
		const mesh = new THREE.InstancedMesh(geometry, material, count);
		mesh.castShadow = shadow;
		mesh.frustumCulled = false;
		mesh.setColorAt(0, new THREE.Color(1, 1, 1));
		this.scene.add(mesh);
		return { mesh, next: 0, items: Array.from({ length: count }, () => ({ age: 1, life: 1, size: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Euler(), color: new THREE.Color(1, 1, 1) })) };
	}

	_spawn(pool, pos, vel, size, life, color) {
		const p = pool.items[pool.next];
		pool.next = (pool.next + 1) % pool.items.length;
		p.pos.copy(pos); p.vel.copy(vel); p.size = size; p.life = life; p.age = 0;
		p.rot.set(Math.random() * 6, Math.random() * 6, 0);
		p.color.set(color);
	}

	// One puff of tyre smoke.
	drift(position) {
		const r = () => Math.random() - 0.5;
		this._spawn(this.puffs, position.clone().add(new THREE.Vector3(r() * 0.7, 0.2, r() * 0.7)), new THREE.Vector3(r() * 1.6, 0.7 + Math.random() * 0.9, r() * 1.6),
			0.3 + Math.random() * 0.5, 0.8 + Math.random() * 0.7, 0xffffff);
	}

	// Billowing dust from broken walls.
	dust(at, count, spread) {
		const r = () => (Math.random() - 0.5) * 2;
		for (let i = 0; i < count; i++) {
			const o = new THREE.Vector3(r() * spread, Math.random() * 1.2, r() * spread);
			this._spawn(this.puffs, at.clone().add(o), o.clone().multiplyScalar(0.9).add(new THREE.Vector3(r(), 1 + Math.random() * 2, r())), 0.3 + Math.random() ** 2 * 1.1, 0.9 + Math.random() * 1.3, [0xcdbba4, 0xa8967f, 0x8f8272][i % 3]);
		}
	}

	// Little bouncing pieces.
	bits(at, velocity, count, color) {
		const r = () => Math.random() - 0.5, c = new THREE.Color(color);
		for (let i = 0; i < count; i++) {
			this._spawn(this.chips, at.clone().add(new THREE.Vector3(r(), r(), r())), velocity.clone().multiplyScalar(0.4 + Math.random() * 0.6).add(new THREE.Vector3(r() * 6, 2 + Math.random() * 4, r() * 6)),
				0.08 + Math.random() * 0.17, 1.6 + Math.random() * 1.8, c.clone().multiplyScalar(0.75 + Math.random() * 0.5));
		}
	}

	explosion(at, radius) {
		const r = () => (Math.random() - 0.5) * 2;
		for (let i = 0; i < 60; i++) {
			const v = new THREE.Vector3(r(), Math.random() * 1.2, r()).normalize().multiplyScalar(radius * (0.6 + Math.random() * 1.1));
			this._spawn(this.fire, at.clone().addScaledVector(v, 0.06), v, radius * (0.07 + Math.random() * 0.13), 0.45 + Math.random() * 0.5, 0xffffff);
		}
		for (let i = 0; i < 34; i++) {
			const v = new THREE.Vector3(r() * 3.5, 2 + Math.random() * 5, r() * 3.5);
			this._spawn(this.puffs, at.clone().add(new THREE.Vector3(r() * 2, Math.random() * 2, r() * 2)), v, radius * (0.05 + Math.random() * 0.11), 1.8 + Math.random() * 1.8, i % 2 ? 0x3c3840 : 0x5b5560);
		}
		this.bits(at, new THREE.Vector3(0, 5, 0), 60, 0x4a4650);
		for (let i = 0; i < 3; i++) this.crashSparks(at);
		this.flash.position.copy(at).setY(3);
		this.flash.intensity = 260;
	}

	// Removes the bursts that have finished, then advances the renderer.
	update(dt) {
		this.time += dt;
		this.active = this.active.filter(({ system, expiresAt }) => {
			if (this.time < expiresAt) return true;
			this.batch.deleteSystem(system);
			this.scene.remove(system.emitter);
			return false;
		});
		this.batch.update(dt);
		this.flash.intensity *= Math.exp(-7 * dt);
		const m = new THREE.Matrix4(), hot = new THREE.Color();
		const each = (pool, step) => {
			pool.items.forEach((p, i) => {
				p.age += dt;
				if (p.age < p.life) {
					p.pos.addScaledVector(p.vel, dt);
					const size = p.size * step(p, p.age / p.life);
					m.makeRotationFromEuler(p.rot).scale(new THREE.Vector3(size, size, size)).setPosition(p.pos);
					pool.mesh.setColorAt(i, p.color);
				} else m.makeScale(0, 0, 0);
				pool.mesh.setMatrixAt(i, m);
			});
			pool.mesh.instanceMatrix.needsUpdate = true;
			pool.mesh.instanceColor.needsUpdate = true;
		};
		// Swell fast, then shrink away.
		const swell = (u) => Math.min(1, u * 5) * (1 + u * 0.6) * (1 - u * u);
		each(this.puffs, (p, u) => { p.vel.multiplyScalar(1 - 1.4 * dt); return swell(u); });
		each(this.fire, (p, u) => {
			p.vel.multiplyScalar(1 - 5 * dt);
			// White hot, then orange, then dying red.
			p.color.copy(u < 0.3 ? hot.setRGB(1.5, 0.75, 0.14).lerp(new THREE.Color(1.15, 0.28, 0.02), u / 0.3) : hot.setRGB(1.15, 0.28, 0.02).lerp(new THREE.Color(0.35, 0.06, 0.03), (u - 0.3) / 0.7));
			return swell(u);
		});
		each(this.chips, (p, u) => {
			p.vel.y -= 15 * dt;
			if (p.pos.y < 0.08 && p.vel.y < 0) { p.pos.y = 0.08; p.vel.set(p.vel.x * 0.55, -p.vel.y * 0.35, p.vel.z * 0.55); }
			p.rot.x += p.vel.z * dt * 1.5; p.rot.y += p.vel.x * dt * 1.5;
			return u > 0.75 ? (1 - u) * 4 : 1;
		});
	}
}
