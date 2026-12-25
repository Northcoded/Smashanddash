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
const PUFFS = 140;        // most smoke puffs alive at once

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
		this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2),
			new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, emissive: 0x4a4652, emissiveIntensity: 0.5 }), PUFFS);
		this.puffs.castShadow = true;
		this.puffs.frustumCulled = false;
		scene.add(this.puffs);
		this.smoke = Array.from({ length: PUFFS }, () => ({ age: 1, life: 1, size: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3() }));
		this.nextPuff = 0;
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

	// One puff of tyre smoke.
	drift(position) {
		const p = this.smoke[this.nextPuff];
		this.nextPuff = (this.nextPuff + 1) % PUFFS;
		const r = () => Math.random() - 0.5;
		p.pos.copy(position).add(new THREE.Vector3(r() * 0.7, 0.2, r() * 0.7));
		p.vel.set(r() * 1.6, 0.7 + Math.random() * 0.9, r() * 1.6);
		p.age = 0;
		p.life = 0.8 + Math.random() * 0.7;
		p.size = 0.3 + Math.random() * 0.5;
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
		const m = new THREE.Matrix4();
		this.smoke.forEach((p, i) => {
			p.age += dt;
			p.pos.addScaledVector(p.vel, dt);
			// Swell fast, then shrink away.
			const u = Math.min(1, p.age / p.life);
			const size = p.size * Math.min(1, u * 5) * (1 + u * 0.6) * (1 - u * u);
			this.puffs.setMatrixAt(i, m.makeScale(size, size, size).setPosition(p.pos));
		});
		this.puffs.instanceMatrix.needsUpdate = true;
	}
}
