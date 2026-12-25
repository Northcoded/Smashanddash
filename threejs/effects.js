// Particle effects with three.quarks: sparks on crashes, dust and tyre smoke while drifting.
// Written against the three.quarks 0.16 API. If a class name has changed, check the
// three.quarks README on its GitHub page first.
import * as THREE from 'three';
import {
	BatchedRenderer,
	ParticleSystem,
	ConstantValue,
	IntervalValue,
	ConstantColor,
	SphereEmitter,
} from 'three.quarks';

export class Effects {
	constructor(scene) {
		this.batch = new BatchedRenderer();
		scene.add(this.batch);

		this.sparks = this._make({
			life: new IntervalValue(0.25, 0.6),
			speed: new IntervalValue(4, 10),
			size: new IntervalValue(0.05, 0.12),
			color: new ConstantColor(new THREE.Vector4(1.0, 0.75, 0.35, 1.0)),
			radius: 0.2,
			additive: true,
		});

		this.dust = this._make({
			life: new IntervalValue(0.8, 1.4),
			speed: new IntervalValue(0.5, 2.0),
			size: new IntervalValue(0.4, 0.9),
			color: new ConstantColor(new THREE.Vector4(0.82, 0.74, 0.62, 0.5)),
			radius: 0.6,
			additive: false,
		});
	}

	_make({ life, speed, size, color, radius, additive }) {
		const system = new ParticleSystem({
			duration: 1,
			looping: false,
			startLife: life,
			startSpeed: speed,
			startSize: size,
			startColor: color,
			emissionOverTime: new ConstantValue(0),
			shape: new SphereEmitter({ radius, thickness: 1 }),
			material: new THREE.MeshBasicMaterial({
				color: 0xffffff,
				transparent: true,
				depthWrite: false,
				blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
			}),
		});
		this.batch.addSystem(system);
		return system;
	}

	// Sparks where the car hit something.
	crashSparks(position, count = 40) {
		this.sparks.emitter.position.copy(position);
		this.sparks.emit(count);
	}

	// Dust puffs under the rear wheels while drifting.
	drift(position, count = 3) {
		this.dust.emitter.position.copy(position);
		this.dust.emit(count);
	}

	update(dt) {
		this.batch.update(dt);
	}
}
