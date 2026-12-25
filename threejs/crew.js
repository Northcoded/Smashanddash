// Crew ragdolls, ported from ragdoll.gd. Each crew member is a torso, head, two arms and two legs,
// joined by ball joints. Seated, they're kinematic and follow the seat. Thrown, they become dynamic.
import * as THREE from 'three';
import { RAPIER } from './physics.js';
import { GROUP, interactionGroups } from './groups.js';

export const STATE = { HELD: 'held', FLYING: 'flying', DAZED: 'dazed', GETTING_UP: 'getting_up', STANDING: 'standing', WALKING: 'walking' };

const DAZE_AFTER = 1.2;     // seconds in the air before they can daze
const GET_UP_AFTER = 3.0;   // seconds dazed before they get up
const STAND_TIME = 0.6;     // seconds for the get-up animation
const GRAB_RANGE = 4.0;     // metres from the car where a crew member can be grabbed

// Part sizes are full sizes, offsets are from the torso centre, and pivots are the ball joints.
const PART_DEFS = {
	torso: { size: [0.5, 0.7, 0.3], mass: 4, offset: [0, 0, 0] },
	head:  { size: [0.3, 0.3, 0.3], mass: 2, offset: [0, 0.5, 0], color: 0xe8b98f },
	armL:  { size: [0.16, 0.6, 0.16], mass: 1, offset: [-0.33, -0.05, 0] },
	armR:  { size: [0.16, 0.6, 0.16], mass: 1, offset: [0.33, -0.05, 0] },
	legL:  { size: [0.2, 0.7, 0.2], mass: 1.5, offset: [-0.12, -0.7, 0], color: 0x3a3a4a },
	legR:  { size: [0.2, 0.7, 0.2], mass: 1.5, offset: [0.12, -0.7, 0], color: 0x3a3a4a },
};

// Each limb joins the torso at torsoPivot (torso local) and limbPivot (limb local).
const JOINTS = {
	head: { torsoPivot: [0, 0.35, 0], limbPivot: [0, -0.15, 0] },
	armL: { torsoPivot: [-0.33, 0.25, 0], limbPivot: [0, 0.3, 0] },
	armR: { torsoPivot: [0.33, 0.25, 0], limbPivot: [0, 0.3, 0] },
	legL: { torsoPivot: [-0.12, -0.35, 0], limbPivot: [0, 0.35, 0] },
	legR: { torsoPivot: [0.12, -0.35, 0], limbPivot: [0, 0.35, 0] },
};

const v3 = (a) => ({ x: a[0], y: a[1], z: a[2] });

export class Crew {
	constructor(scene, world, seat, shirtColor) {
		this.world = world;
		this.seat = seat;           // THREE.Vector3, local to the car
		this.belted = false;        // everyone starts unbuckled
		this.state = STATE.HELD;
		this.timer = 0;
		this.clock = Math.random() * 3;
		this.parts = {};
		this.meshes = {};
		this.getUpFrom = null;

		for (const [key, def] of Object.entries(PART_DEFS)) {
			const color = key === 'torso' || key.startsWith('arm') ? shirtColor : def.color;
			const mesh = new THREE.Mesh(
				new THREE.BoxGeometry(...def.size),
				new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
			);
			mesh.castShadow = true;
			scene.add(mesh);
			this.meshes[key] = mesh;

			const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
			world.createCollider(
				RAPIER.ColliderDesc.cuboid(def.size[0] / 2, def.size[1] / 2, def.size[2] / 2)
					.setMass(def.mass)
					.setCollisionGroups(interactionGroups(GROUP.CREW, GROUP.WORLD)),
				body
			);
			this.parts[key] = body;
		}

		for (const [key, j] of Object.entries(JOINTS)) {
			const joint = RAPIER.JointData.spherical(v3(j.torsoPivot), v3(j.limbPivot));
			world.createImpulseJoint(joint, this.parts.torso, this.parts[key], true);
		}

		// Belt strap: built, but hidden. The player shouldn't see who's buckled.
		const strap = new THREE.Mesh(
			new THREE.BoxGeometry(0.56, 0.07, 0.34),
			new THREE.MeshStandardMaterial({ color: 0x2a2a2a })
		);
		strap.rotation.z = THREE.MathUtils.degToRad(35);
		strap.position.set(0, 0.05, 0);
		strap.visible = false;
		this.meshes.torso.add(strap);
		this.strap = strap;

		// "x_x" label for the dazed state.
		const canvas = document.createElement('canvas');
		canvas.width = 128;
		canvas.height = 64;
		const ctx = canvas.getContext('2d');
		ctx.fillStyle = '#F5EBDD';
		ctx.font = 'bold 48px sans-serif';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText('x_x', 64, 34);
		this.dazedSprite = new THREE.Sprite(
			new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false })
		);
		this.dazedSprite.scale.set(0.9, 0.45, 1);
		this.dazedSprite.visible = false;
		scene.add(this.dazedSprite);

		// A bobbing pointer in their shirt colour, so you can spot them from the pulled-back view.
		this.marker = new THREE.Mesh(
			new THREE.ConeGeometry(0.45, 0.8, 4).rotateX(Math.PI),
			new THREE.MeshBasicMaterial({ color: new THREE.Color(shirtColor).multiplyScalar(1.5), fog: false, depthTest: false, transparent: true })
		);
		this.marker.visible = false;
		this.marker.renderOrder = 5;
		scene.add(this.marker);

		this._pose(this._car);
	}

	get torsoBody() {
		return this.parts.torso;
	}

	// Seatbelts are a hidden mechanic. The strap is built but never shown.
	toggleBelt() {
		this.belted = !this.belted;
	}

	// Puts every part at its offset from the seat, in the car's frame.
	// A kinematic body moves on the next step. Pass immediate = true to teleport now,
	// which is needed before a body becomes dynamic, since it won't read a pending move.
	_pose(car, immediate = false) {
		if (!car) return;
		const q = car.group.quaternion;
		for (const [key, def] of Object.entries(PART_DEFS)) {
			const local = new THREE.Vector3(...def.offset).add(this.seat);
			const world = car.group.localToWorld(local);
			const body = this.parts[key];
			if (immediate) {
				body.setTranslation({ x: world.x, y: world.y, z: world.z }, true);
				body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
			} else {
				body.setNextKinematicTranslation({ x: world.x, y: world.y, z: world.z });
				body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
			}
		}
	}

	_setKinematic(on) {
		const type = on ? RAPIER.RigidBodyType.KinematicPositionBased : RAPIER.RigidBodyType.Dynamic;
		for (const body of Object.values(this.parts)) body.setBodyType(type, true);
	}

	// Called once per physics step, before the world steps.
	update(dt, car) {
		this._car = car;
		this.clock += dt;
		switch (this.state) {
			case STATE.HELD:
				this._pose(car);
				break;

			case STATE.FLYING:
				this.timer += dt;
				if (this.timer > DAZE_AFTER && this._torsoSpeed() < 1.0) {
					this.state = STATE.DAZED;
					this.timer = 0;
				}
				break;

			case STATE.DAZED:
				this.timer += dt;
				if (this.timer >= GET_UP_AFTER) this._startGetUp();
				break;

			case STATE.GETTING_UP:
				this._stepGetUp(dt);
				break;

			case STATE.STANDING:
				break;
		}
	}

	_torsoSpeed() {
		const v = this.parts.torso.linvel();
		return Math.hypot(v.x, v.y, v.z);
	}

	// Throws the crew member out of the car, unless they're belted in.
	launch(car, carry) {
		this._pose(car, true);
		// Start at roof height, clear of the ground.
		for (const body of Object.values(this.parts)) {
			const t = body.translation();
			body.setTranslation({ x: t.x, y: t.y + 1.3, z: t.z }, true);
		}
		this._setKinematic(false);
		const side = Math.sign(this.seat.x) || 1;
		for (const body of Object.values(this.parts)) {
			body.setLinvel({
				x: carry.x + side * (4 + Math.random() * 4),
				y: carry.y + 6 + Math.random() * 4,
				z: carry.z + (Math.random() * 6 - 3),
			}, true);
			body.setAngvel({
				x: Math.random() * 12 - 6,
				y: Math.random() * 12 - 6,
				z: Math.random() * 12 - 6,
			}, true);
		}
		this.state = STATE.FLYING;
		this.timer = 0;
		this.dazedSprite.visible = false;
	}

	// Pulls a crew member back into the seat. Returns true if it worked.
	tryGrab(car) {
		if (this.state === STATE.HELD) return false;
		const torso = this.parts.torso.translation();
		const carPos = car.group.position;
		const d = Math.hypot(torso.x - carPos.x, torso.y - carPos.y, torso.z - carPos.z);
		if (d > GRAB_RANGE) return false;
		this._setKinematic(true);
		this._pose(car, true);
		this.state = STATE.HELD;
		this.timer = 0;
		this.dazedSprite.visible = false;
		return true;
	}

	// Robbing: out of the car on their own two feet.
	stepOut() {
		this.state = STATE.WALKING;
		this.stride = 0;
		this.belted = false;   // belts come off when they get out
	}

	stepIn() {
		this.state = STATE.HELD;
		this._pose(this._car, true);
	}

	// Poses the body at a spot on the ground, legs and arms swinging. carrying holds both arms out.
	walk(pos, yaw, moving, carrying, dt) {
		this.stride += dt * (moving ? 13 : 0);
		const swing = moving ? Math.sin(this.stride) * 0.85 : 0;
		const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
		const base = new THREE.Vector3(pos.x, 1.05 + (moving ? Math.abs(Math.cos(this.stride)) * 0.09 : 0), pos.z);
		const bend = { legL: swing, legR: -swing, armL: carrying ? -1.45 : -swing, armR: carrying ? -1.45 : swing };
		for (const [key, def] of Object.entries(PART_DEFS)) {
			const local = new THREE.Vector3(...def.offset), tilt = new THREE.Quaternion();
			if (bend[key]) {
				// Swing the limb about its joint.
				tilt.setFromAxisAngle(new THREE.Vector3(1, 0, 0), bend[key]);
				const joint = new THREE.Vector3(...JOINTS[key].torsoPivot);
				local.sub(joint).applyQuaternion(tilt).add(joint);
			}
			const at = local.applyQuaternion(turn).add(base), q = turn.clone().multiply(tilt);
			this.parts[key].setNextKinematicTranslation(at);
			this.parts[key].setNextKinematicRotation(q);
		}
	}

	// Back in the seat, whatever they were doing.
	putBack(car) {
		this._car = car;
		this._setKinematic(true);
		this.state = STATE.HELD;
		this.timer = 0;
		this.belted = false;
		this._pose(car, true);
	}

	_startGetUp() {
		this._setKinematic(true);
		this.getUpFrom = {};
		for (const [key, body] of Object.entries(this.parts)) {
			const t = body.translation();
			const r = body.rotation();
			this.getUpFrom[key] = {
				pos: new THREE.Vector3(t.x, t.y, t.z),
				quat: new THREE.Quaternion(r.x, r.y, r.z, r.w),
			};
		}
		this.state = STATE.GETTING_UP;
		this.timer = 0;
		this.dazedSprite.visible = false;
	}

	// Blends each part from where it landed back to an upright pose.
	_stepGetUp(dt) {
		this.timer += dt;
		const t = Math.min(1, this.timer / STAND_TIME);
		const torsoFrom = this.getUpFrom.torso.pos;
		const standAt = new THREE.Vector3(torsoFrom.x, 1.05, torsoFrom.z);
		const upright = new THREE.Quaternion();
		for (const [key, def] of Object.entries(PART_DEFS)) {
			const from = this.getUpFrom[key];
			const target = standAt.clone().add(new THREE.Vector3(...def.offset));
			const pos = from.pos.clone().lerp(target, t);
			const quat = from.quat.clone().slerp(upright, t);
			this.parts[key].setNextKinematicTranslation({ x: pos.x, y: pos.y, z: pos.z });
			this.parts[key].setNextKinematicRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w });
		}
		if (t >= 1) {
			this.state = STATE.STANDING;
			this.timer = 0;
		}
	}

	get isOut() {
		return this.state !== STATE.HELD;
	}

	// Copies the physics poses onto the meshes. Call every frame.
	syncVisual() {
		// Seated crew are inside the car, out of sight.
		for (const m of Object.values(this.meshes)) m.visible = this.isOut;
		for (const key of Object.keys(PART_DEFS)) {
			const body = this.parts[key];
			const t = body.translation();
			const r = body.rotation();
			this.meshes[key].position.set(t.x, t.y, t.z);
			this.meshes[key].quaternion.set(r.x, r.y, r.z, r.w);
		}
		const torso = this.parts.torso.translation();
		this.dazedSprite.position.set(torso.x, torso.y + 1.2, torso.z);
		this.dazedSprite.visible = this.state === STATE.DAZED;
		this.marker.visible = this.isOut;
		const now = this.clock;
		this.marker.position.set(torso.x, torso.y + 2.3 + Math.sin(now * 5) * 0.2, torso.z);
		this.marker.rotation.y = now * 2;
		this.marker.scale.setScalar(this.state === STATE.WALKING ? 0.55 : 1);
	}
}
