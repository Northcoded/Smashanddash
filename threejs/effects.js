// Particle effects with three.quarks 0.16: sparks on crashes, dust while drifting.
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
const DUST_LIFE = 1.4;    // seconds a dust puff lives, at most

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
		this.dustMaterial = new THREE.MeshBasicMaterial({
			color: 0xffffff,
			map,
			transparent: true,
			depthWrite: false,
		});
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

	// Dust puffs under the rear wheels while drifting.
	drift(position) {
		this._burst(position, {
			count: 3,
			life: new IntervalValue(0.8, DUST_LIFE),
			speed: new IntervalValue(0.5, 2.0),
			size: new IntervalValue(0.4, 0.9),
			color: new ConstantColor(new THREE.Vector4(0.82, 0.74, 0.62, 0.5)),
			radius: 0.6,
			material: this.dustMaterial,
			lifeSpan: DUST_LIFE + 0.4,
		});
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
	}
}
