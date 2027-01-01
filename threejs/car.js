// The getaway car. Arcade driving on a Rapier rigid body, ported from car_controller.gd.
// The physics body only moves through forces we apply each step, so the tuning below
// matches the Godot numbers.
import * as THREE from 'three';
import { addXray } from './xray.js';
import { RAPIER } from './physics.js';
import { GROUP, interactionGroups } from './groups.js';

export const CAR = {
	mass: 1200,
	engineAccel: 14,   // m/s² under throttle
	brakeDecel: 27,    // m/s² under brake
	maxSpeed: 23,      // m/s
	maxReverse: 10,    // m/s
	steerRate: 2.2,    // rad/s at full steer
	grip: 14,          // sideways grip, per second
	driftGrip: 2.2,    // grip while the handbrake is held
	groundRayLength: 1.0,
};

let halo = null;
function haloTexture() {
	if (halo) return halo;
	const c = document.createElement('canvas');
	c.width = c.height = 128;
	const g = c.getContext('2d'), G = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	G.addColorStop(0, 'rgba(255,255,255,.95)'); G.addColorStop(0.16, 'rgba(255,255,255,.4)'); G.addColorStop(0.5, 'rgba(255,255,255,.09)'); G.addColorStop(1, 'rgba(255,255,255,0)');
	g.fillStyle = G; g.fillRect(0, 0, 128, 128);
	halo = new THREE.CanvasTexture(c);
	return halo;
}

const DRIFT_LATERAL = 4.0;   // m/s sideways before it counts as a drift
const DRIFT_FORWARD = 6.0;   // m/s forward before it counts as a drift

export class Car {
	constructor(scene, world, start, model, { tune = {}, police = false } = {}) {
		this.world = world;
		this.tune = { ...CAR, ...tune };
		this.police = police;

		// The group follows the physics body. The body model sits inside it and leans.
		this.group = new THREE.Group();
		scene.add(this.group);

		// The kit car faces +Z, so turn it round. Its wheels rest on the ground at y = 0.
		this.model = model;
		model.scale.setScalar(1.5);
		model.rotation.y = Math.PI;
		model.position.y = -0.28;
		this.lean = new THREE.Group();
		this.lean.add(model);
		this.group.add(this.lean);
		this.wheels = [];
		model.traverse((o) => {
			if (o.isMesh && !o.userData.xray) {
				o.castShadow = o.receiveShadow = true;
				o.material = new THREE.MeshPhysicalMaterial({ map: o.material.map ?? null, roughness: 0.42, envMapIntensity: 1.7, clearcoat: 1, clearcoatRoughness: 0.08 });
			}
			if (o.name.startsWith('wheel')) {
				o.rotation.order = 'YXZ';
				this.wheels.push(o);
			}
		});
		addXray(model, police ? 0x3f7bff : 0xff5a3c);
		// Shade gathered under the car, so it sits on the road
		const c = document.createElement('canvas');
		c.width = c.height = 64;
		const g = c.getContext('2d'), G = g.createRadialGradient(32, 32, 8, 32, 32, 32);
		G.addColorStop(0, 'rgba(0,0,0,.85)'); G.addColorStop(0.55, 'rgba(0,0,0,.5)'); G.addColorStop(1, 'rgba(0,0,0,0)');
		g.fillStyle = G; g.fillRect(0, 0, 64, 64);
		const under = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 5.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
		under.position.y = -0.24;
		this.group.add(under);
		this._addLights();

		// Physics. A yaw of PI makes the car face +Z, as in the Godot version.
		this.body = world.createRigidBody(
			RAPIER.RigidBodyDesc.dynamic()
				.setTranslation(start.x, start.y, start.z)
				.setRotation({ x: 0, y: 1, z: 0, w: 0 })
				.setLinearDamping(0.05)
				.setAngularDamping(0.4)
				.setCcdEnabled(true)   // stops fast hits pushing the car into things
		);
		// Only yaw: the car can't tip over, same as the Godot axis locks.
		this.body.setEnabledRotations(false, true, false, true);
		this.collider = world.createCollider(
			RAPIER.ColliderDesc.cuboid(1.0, 0.3, 2.0)
				.setMass(this.tune.mass)
				.setCollisionGroups(interactionGroups(GROUP.CAR, GROUP.WORLD | GROUP.CAR | GROUP.DEBRIS)),
			this.body
		);

		this.drifting = false;
		this.grounded = false;
		this.forwardSpeed = 0;
		this.lateralSpeed = 0;
		this.sync();
	}

	_addLights() {
		this.headlight = new THREE.SpotLight(0xfff0cc, 0, 30, 0.42, 0.8, 1.2);
		this.headlight.position.set(0, 0.6, -2.0);
		this.headlight.target.position.set(0, -0.5, -12);
		this.brakeGlow = new THREE.PointLight(0xff3030, 0, 7, 2);
		this.brakeGlow.position.set(0, 0.5, 2.6);
		this.group.add(this.headlight, this.headlight.target, this.brakeGlow);

		if (this.police) {
			// Cruisers skip the costly headlight and carry a light bar instead.
			this.group.remove(this.headlight, this.headlight.target, this.brakeGlow);
			this.bar = [[0xff2222, -1], [0x2a55ff, 1]].map(([color, side]) => {
				const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.34), new THREE.MeshBasicMaterial({ color }));
				bulb.position.set(side * 0.34, 1.98, 0.1);
				const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
				halo.position.set(side * 0.5, 2.1, 0.1);
				this.lean.add(bulb);
				this.lean.add(halo);
				return { bulb, halo, side, color: new THREE.Color(color) };
			});
		}

		// Visible headlight beams.
		this.beamU = { strength: { value: 0 } };
		const mat = new THREE.ShaderMaterial({
			uniforms: this.beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
			vertexShader: 'varying float d,into;varying vec3 n,v;void main(){d=-position.z/7.5;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);into=dot(normalize(normalMatrix*vec3(0.,0.,-1.)),v);gl_Position=projectionMatrix*p;}',
			// Looking down the barrel of one you'd see layer on layer of it. Thin it out, or it's a white wall
			fragmentShader: 'uniform float strength;varying float d,into;varying vec3 n,v;void main(){float e=pow(clamp(abs(dot(n,v)),.0001,1.),1.6);gl_FragColor=vec4(vec3(1.,.86,.6)*pow(clamp(1.-d,.0001,1.),1.6)*e*strength*(1.-.93*smoothstep(.35,.92,into)),1.);}',
		});
		const cone = new THREE.ConeGeometry(1.25, 7.5, 24, 1, true).translate(0, -3.75, 0).rotateX(Math.PI / 2);
		for (const x of [-0.6, 0.6]) {
			const beam = new THREE.Mesh(cone, mat);
			beam.position.set(x, 0.5, this.police ? -2.1 : -1.9);
			this.group.add(beam);
			const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.06), this.tailMat ??= new THREE.MeshBasicMaterial());
			tail.position.set(x, 0.62, this.police ? 2.2 : 1.93);
			this.lean.add(tail);
		}
	}

	// Visual touches only: rolling wheels, body lean, brake lights. night is 0 to 1.
	animate(dt, input, night) {
		const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
		const ease = 1 - Math.exp(-10 * dt);
		const braking = (input.down && this.forwardSpeed > 0.5) || input.handbrake;
		this.roll = (this.roll ?? 0) + ((this.forwardSpeed * dt) / 0.45);
		this.steerShown = (this.steerShown ?? 0) + ((this.eased ? this.wheel ?? 0 : steer) * 0.45 - (this.steerShown ?? 0)) * ease;
		for (const w of this.wheels) {
			w.rotation.x = w.name.includes('front') || !this.burning ? this.roll : (this.whirl = (this.whirl ?? 0) + dt * 22);
			if (w.name.includes('front')) w.rotation.y = this.steerShown;
		}
		const pace = Math.min(1, Math.abs(this.forwardSpeed) / 15);
		if (!this.springs) { this.lean.rotation.z += (-steer * 0.09 * pace - (this.loose ?? 0) * (this.turn ?? 0) * .028 - this.lean.rotation.z) * ease;
		this.lean.rotation.x += ((braking ? -0.035 : input.up ? 0.025 : 0) * pace + (this.burning ? .028 : 0) - this.lean.rotation.x) * ease; }
		this.headlight.intensity = 170 * night;
		this.beamU.strength.value = 0.4 * night;
		this.brakeGlow.intensity = braking ? 16 : 5 * night;
		this.tailMat.color.setRGB(braking ? 4 : 0.5 + 1.2 * night, 0.05, 0.05);
	}

	siren(dt, night) {
		this.flash = (this.flash ?? Math.random()) + dt * 3.2;
		this.bar.forEach((b, i) => {
			const on = (this.flash + i * 0.5) % 1 < 0.5;
			b.bulb.material.color.copy(b.color).multiplyScalar(on ? 5 : 0.35);
			b.on = on;
			b.halo.scale.setScalar(on ? 3 + 2.6 * night : 0.01);
			b.halo.material.opacity = 0.35 + 0.4 * night;
		});
	}

	// Out of play: parked far below the map, touching nothing. (Switching the body off mid-crash
	// can bring the physics engine down.)
	stash() {
		this.collider.setCollisionGroups(0);
		this.body.setGravityScale(0, true);
		this.body.resetForces(true);
		this.place(Math.random() * 30, Math.random() * 30, 0, -60);
	}

	unstash() {
		this.collider.setCollisionGroups(interactionGroups(GROUP.CAR, GROUP.WORLD | GROUP.CAR | GROUP.DEBRIS));
		this.body.setGravityScale(1, true);
	}

	// Puts the car somewhere, at rest. A yaw of 0 faces -Z.
	place(x, z, yaw, y = 0.3) {
		this.body.setTranslation({ x, y, z }, true);
		this.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
		this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
		this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
		this.sync();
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

	// Driving with a tail that lets go. The handbrake breaks the back wheels loose; the throttle keeps them loose.
	// Handbrake, throttle and a turn together spin a doughnut on the spot. Let go of the handbrake and it becomes a power slide.
	_slide(input, dt, mass) {
		this.body.resetForces(true);
		const fwd = this.forward(), v = this.body.linvel(), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
		const fs = v.x * fwd.x + v.z * fwd.z, latX = v.x - fwd.x * fs, latZ = v.z - fwd.z * fs, side = -v.x * fwd.z + v.z * fwd.x, lat = Math.abs(side), speed = Math.hypot(v.x, v.z);
		this.forwardSpeed = fs; this.lateralSpeed = lat;
		const t = this.body.translation();
		this.grounded = this.world.castRay(new RAPIER.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 }), this.tune.groundRayLength, true, undefined, undefined, this.collider) !== null;
		// Two keys at once: whichever went down last
		const both = input.left && input.right && input.last, digital = both ? (input.last === 'left' ? 1 : input.last === 'right' ? -1 : 0) : (input.left ? 1 : 0) - (input.right ? 1 : 0);
		const steer = input.steer ?? digital, gas = input.up && !input.down, hand = !!input.handbrake;
		// What it's carrying: how it pulls, stops, turns, holds the road, and its top speed
		const { pull = 1, stop = 1, turn: bend = 1, hold: bite = 1, top = 1 } = this.load ?? {}, bits = this.whole?.handling(), fastest = this.tune.maxSpeed * top;
		this.wheel = this.wheel ?? 0; this.turn = this.turn ?? 0; this.loose = this.loose ?? 0;
		// A key is all or nothing, so the wheel does what a thumb would: a tap nudges it, holding winds it on, slower the faster you're
		// going, and the other way catches it at once. Letting go means letting go: anything the car does after that feels like somebody else's hands.
		// A stick already does that, so it's only smoothed
		const quick = clamp((Math.abs(fs) - 6) / 15, 0, 1), catching = steer * this.wheel < 0;
		const ease = !this.eased ? (steer ? 6.5 : 9) : input.steer !== undefined ? 13 : catching ? 11 : steer ? (hand ? 8 : lerp(6.4, 4.4, quick)) : 15;
		this.wheel += clamp(steer - this.wheel, -ease * dt, ease * dt);
		const turned = this.eased && input.steer === undefined ? this.wheel * (.62 + .38 * Math.abs(this.wheel)) : this.wheel;
		// Feet aren't switches either
		this.foot = this.eased ? clamp((this.foot ?? 0) + (gas ? 7 : -12) * dt, 0, 1) : 1; this.stamp = this.eased ? clamp((this.stamp ?? 0) + (input.down ? 9 : -14) * dt, 0, 1) : 1;

		// How far the back has let go, 0 to 1. Grip comes back gradually, so a slide ends in a sweep, not a snap.
		const powering = gas && steer && this.loose > .3 && steer * this.turn > 0;
		// Flat out in a corner the tail hangs out a little by itself. It's not a slide, but you can feel one coming
		const lively = steer && gas && fs > 9 ? .24 * clamp((fs - 9) / 7, 0, 1) * Math.abs(turned) : 0;
		const want = hand ? 1 : powering ? .66 : lively;
		this.loose += clamp(want - this.loose, -(steer ? 1.6 : 2.1) * dt, 7 * dt);
		const L = this.loose, spin = Math.min(1, L * 1.5);
		this.burning = hand && gas && this.grounded;
		const standing = this.burning && !steer && speed < 4;

		if (this.grounded) {
			let a = 0;
			if (gas && fs < fastest && !standing) a = lerp(this.tune.engineAccel * (1.42 - .92 * clamp(fs / this.tune.maxSpeed, 0, 1) ** 1.5), 18, spin) * pull * (.35 + .65 * this.foot) * (bits?.pull ?? 1);   // jumps off the line
			if (input.down) a = fs > .5 ? -this.tune.brakeDecel * stop * (.3 + .7 * this.stamp) : fs > -this.tune.maxReverse ? -this.tune.engineAccel * 1.2 * pull : 0;
			this.body.addForce({ x: fwd.x * a * mass, y: 0, z: fwd.z * a * mass }, true);
			// Locked back wheels drag it to a stop
			// A handbrake turn keeps most of its speed, so it throws you round the corner instead of parking you in it
			const drag = standing ? 6 : hand && !gas ? Math.min(steer ? 1.2 : 10, speed * 4) : 0;
			if (drag && speed > .05) this.body.addForce({ x: -v.x / speed * drag * mass, y: 0, z: -v.z / speed * drag * mass }, true);
			// A corner taken flat out scrubs off speed
			const over = Math.max(0, fs - 14) * Math.abs(turned) * 1.25 * (1 - spin);
			this.body.addForce({ x: -fwd.x * over * mass, y: 0, z: -fwd.z * over * mass }, true);
			// A doughnut that wanders off is no fun: lean against wherever the circle has been drifting
			const way = 1 - Math.exp(-dt * 1.1), w = this.wander ??= { x: 0, z: 0 };
			if (this.burning && steer) { w.x += (v.x - w.x) * way; w.z += (v.z - w.z) * way; this.body.addForce({ x: -w.x * 3 * mass, y: 0, z: -w.z * 3 * mass }, true); } else w.x = w.z = 0;
			const grip = 2.5 + (this.tune.grip - 2.5) * (1 - L) ** 1.9;
			const hold = bite * Math.min(1, lerp(90, hand ? 15 : 30, spin) / Math.max(.01, lat * grip)) * (this.springs?.flying ? .2 : 1);   // sliding rubber can only push back so hard
			this.body.addForce({ x: -latX * grip * hold * mass, y: 0, z: -latZ * grip * hold * mass }, true);
		}

		// Turning: with the wheels gripping it follows the road speed; with the back loose the engine swings it round
		const pace = clamp((Math.abs(fs) - 7) / 16, 0, 1), held = turned * (this.eased ? 2.25 - 1.22 * pace : 2.35 - .95 * pace) * clamp(fs / 6, -1, 1) * bend;
		let free = turned * (this.burning ? 3.15 : hand ? 3.5 * Math.min(1, speed / 7) : 2.7 * Math.min(1, speed / 5)) * bend;
		// Off the handbrake the nose wants to follow where the car is really going, so a slide can be held or caught
		if (!hand && speed > 3) free -= Math.atan2(side, Math.abs(fs) + .5) * (steer ? 1.9 : 2.8);
		const settle = !steer && !hand && L < .1 && fs > 5 ? this.assist?.(this, fwd) ?? 0 : 0;
		this.turn += (lerp(held, free, spin) - this.turn) * (1 - Math.exp(-dt * lerp(this.eased && !steer ? 26 : 18, hand ? 9 : 6, spin) * bend));
		this.body.setAngvel({ x: 0, y: this.turn + settle + (this.tug ?? 0) + (bits?.drift ?? 0) * clamp(fs / 14, -1, 1), z: 0 }, true);

		// What the tyres are doing to the road: back pair, front pair
		const brake = input.down && fs > 7 ? .75 : 0;
		this.scrub = this.grounded ? [Math.max(this.burning ? 1 : 0, clamp((lat - 1.6) / 3.5, 0, 1), hand && speed > 2 ? .8 : 0, brake), Math.max(clamp((lat - 3.5) / 6, 0, 1) * .6, brake)] : [0, 0];
		this.drifting = this.scrub[0] > .25;
	}

	// One physics step of driving. Rapier keeps forces until they're reset, so clear last step's first.
	update(input, dt, mass = this.tune.mass) {
		if (this.tune.slide && !(this.slip > 0)) return this._slide(input, dt, mass);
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
		const hit = this.world.castRay(ray, this.tune.groundRayLength, true, undefined, undefined, this.collider);
		this.grounded = hit !== null;

		if (this.grounded && !(this.slip > 0)) {
			// Throttle, brake, and reverse.
			let accel = 0;
			if (input.up && fs < this.tune.maxSpeed) accel += this.tune.engineAccel;
			if (input.down) {
				if (fs > 0.5) accel -= this.tune.brakeDecel;
				// Half throttle isn't enough to break a standing cruiser free: it must beat the tyres' own friction, about 6.6 m/s²
				else if (fs > -this.tune.maxReverse) accel -= this.police ? Math.max(10, this.tune.engineAccel * .5) : this.tune.engineAccel * 0.5;
			}
			this.body.addForce({ x: fwd.x * accel * mass, y: 0, z: fwd.z * accel * mass }, true);
		}

		// Sideways grip pulls the car back in line. The handbrake drops it so the car slides.
		this.slip = Math.max(0, (this.slip ?? 0) - dt);
		const grip = this.slip > 0 ? 0.25 : input.handbrake ? this.tune.driftGrip : this.tune.grip;
		this.body.addForce({ x: -latX * grip * mass, y: 0, z: -latZ * grip * mass }, true);

		// Steering sets the turn rate directly, and only matters while moving.
		let steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
		if (!this.police) {
			// Turning hard scrubs off speed, so a corner taken flat out still works.
			const over = Math.max(0, fs - 11.5) * Math.abs(this.wheel ?? 0);
			if (this.grounded) this.body.addForce({ x: -fwd.x * over * 3.2 * mass, y: 0, z: -fwd.z * over * 3.2 * mass }, true);
			// The wheel takes a moment to turn, and turns less the faster you go. The handbrake swings the tail.
			const easing = steer ? 5.5 : 9;
			this.wheel = (this.wheel ?? 0) + Math.max(-easing * dt, Math.min(easing * dt, steer - (this.wheel ?? 0)));
			const pace = Math.max(0, Math.min(1, (Math.abs(fs) - 7) / 16));
			const rate = (2.5 - 0.75 * pace) * (input.handbrake ? 1.55 : 1);
			// Hands off the keys, the car settles back along the road.
			const settle = !steer && !input.handbrake && fs > 5 ? this.assist?.(this, fwd) ?? 0 : 0;
			if (this.slip > 0) { this.body.setAngvel({ x: 0, y: this.spin, z: 0 }, true); return; }
			this.body.setAngvel({ x: 0, y: this.wheel * rate * Math.max(-1, Math.min(1, fs / 6)) + settle, z: 0 }, true);
			return;
		}
		const turnScale = Math.max(-1, Math.min(1, fs / 6));
		if (this.slip > 0) { this.body.setAngvel({ x: 0, y: this.spin, z: 0 }, true); return; }
		this.body.setAngvel({ x: 0, y: steer * this.tune.steerRate * turnScale, z: 0 }, true);
	}
}
