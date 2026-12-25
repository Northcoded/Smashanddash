// The getaway car. Arcade driving on a Rapier rigid body, ported from car_controller.gd.
// The physics body only moves through forces we apply each step, so the tuning below
// matches the Godot numbers.
import * as THREE from 'three';
import { RAPIER } from './physics.js';
import { GROUP, interactionGroups } from './groups.js';

export const CAR = {
	mass: 1200,
	engineAccel: 22,   // m/s² under throttle
	brakeDecel: 30,    // m/s² under brake
	maxSpeed: 32,      // m/s
	maxReverse: 10,    // m/s
	steerRate: 2.2,    // rad/s at full steer
	grip: 14,          // sideways grip, per second
	driftGrip: 2.2,    // grip while the handbrake is held
	groundRayLength: 1.0,
};

const DRIFT_LATERAL = 4.0;   // m/s sideways before it counts as a drift
const DRIFT_FORWARD = 6.0;   // m/s forward before it counts as a drift

export class Car {
	constructor(scene, world, start) {
		this.world = world;

		// Visuals: a box hull plus headlights and tail lights. The group follows the physics body.
		this.group = new THREE.Group();
		scene.add(this.group);

		const hull = new THREE.Mesh(
			new THREE.BoxGeometry(2.0, 0.6, 4.0),
			new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.4, metalness: 0.1 })
		);
		hull.castShadow = true;
		this.group.add(hull);
		this._addLights();

		// Physics. A yaw of PI makes the car face +Z, as in the Godot version.
		this.body = world.createRigidBody(
			RAPIER.RigidBodyDesc.dynamic()
				.setTranslation(start.x, start.y, start.z)
				.setRotation({ x: 0, y: 1, z: 0, w: 0 })
				.setLinearDamping(0.05)
				.setAngularDamping(0.4)
		);
		// Only yaw: the car can't tip over, same as the Godot axis locks.
		this.body.setEnabledRotations(false, true, false, true);
		this.collider = world.createCollider(
			RAPIER.ColliderDesc.cuboid(1.0, 0.3, 2.0)
				.setMass(CAR.mass)
				.setCollisionGroups(interactionGroups(GROUP.CAR, GROUP.WORLD)),
			this.body
		);

		this.drifting = false;
		this.grounded = false;
		this.forwardSpeed = 0;
		this.lateralSpeed = 0;
		this.sync();
	}

	_addLights() {
		const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff6d5, emissive: 0xfff1c2, emissiveIntensity: 3 });
		const tailMat = new THREE.MeshStandardMaterial({ color: 0x551111, emissive: 0xff2a2a, emissiveIntensity: 2 });
		for (const x of [-0.6, 0.6]) {
			const spot = new THREE.SpotLight(0xfff1d0, 60, 40, Math.PI / 7, 0.4, 1);
			spot.position.set(x, 0.1, -2.05);
			spot.target.position.set(x, -0.5, -12);
			this.group.add(spot, spot.target);
			const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.15, 0.05), bulbMat);
			bulb.position.set(x, 0.1, -2.06);
			this.group.add(bulb);
		}
		for (const x of [-0.7, 0.7]) {
			const tail = new THREE.PointLight(0xff3030, 4, 6, 2);
			tail.position.set(x, 0.1, 2.1);
			this.group.add(tail);
			const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.05), tailMat);
			bulb.position.set(x, 0.1, 2.06);
			this.group.add(bulb);
		}
	}

	// The car's forward direction on the ground. Local forward is -Z.
	forward() {
		const q = this.body.rotation();
		const f = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w));
		f.y = 0;
		return f.normalize();
	}

	horizontalSpeed() {
		const v = this.body.linvel();
		return Math.hypot(v.x, v.z);
	}

	// Copies the physics pose onto the visual group. Call after each physics step.
	sync() {
		const t = this.body.translation();
		const q = this.body.rotation();
		this.group.position.set(t.x, t.y, t.z);
		this.group.quaternion.set(q.x, q.y, q.z, q.w);
		this.group.updateMatrixWorld(true);
	}

	// One physics step of driving. Rapier keeps forces until they're reset, so clear last step's first.
	update(input, dt, mass = CAR.mass) {
		this.body.resetForces(true);
		const fwd = this.forward();
		const v = this.body.linvel();
		const fs = v.x * fwd.x + v.z * fwd.z;            // forward speed
		const latX = v.x - fwd.x * fs;                   // sideways velocity
		const latZ = v.z - fwd.z * fs;
		const lat = Math.hypot(latX, latZ);

		this.forwardSpeed = fs;
		this.lateralSpeed = lat;
		this.drifting = lat > DRIFT_LATERAL && Math.abs(fs) > DRIFT_FORWARD;

		// Ground check: a short ray straight down from the centre.
		const t = this.body.translation();
		const ray = new RAPIER.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 });
		const hit = this.world.castRay(ray, CAR.groundRayLength, true, undefined, undefined, this.collider);
		this.grounded = hit !== null;

		if (this.grounded) {
			// Throttle, brake, and reverse.
			let accel = 0;
			if (input.up && fs < CAR.maxSpeed) accel += CAR.engineAccel;
			if (input.down) {
				if (fs > 0.5) accel -= CAR.brakeDecel;
				else if (fs > -CAR.maxReverse) accel -= CAR.engineAccel * 0.5;
			}
			this.body.addForce({ x: fwd.x * accel * mass, y: 0, z: fwd.z * accel * mass }, true);
		}

		// Sideways grip pulls the car back in line. The handbrake drops it so the car slides.
		const grip = input.handbrake ? CAR.driftGrip : CAR.grip;
		this.body.addForce({ x: -latX * grip * mass, y: 0, z: -latZ * grip * mass }, true);

		// Steering sets the turn rate directly, and only matters while moving.
		const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
		const turnScale = Math.max(-1, Math.min(1, fs / 6));
		this.body.setAngvel({ x: 0, y: steer * CAR.steerRate * turnScale, z: 0 }, true);
	}
}
