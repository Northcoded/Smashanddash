// Crash sparks with three.quarks 0.16, and chunky tyre smoke drawn as solid puffs so it
// catches shadows, headlights and sirens.
// Each effect is a short one-shot system: a single burst at time 0, then the system is
// removed once its particles have finished.
import * as THREE from 'three';
// Smoke with soft edges: solid in the middle, fading out where the surface turns away.
function softSmoke() {
	const m = new THREE.MeshStandardMaterial({ roughness: 1, emissive: 0x4a4652, emissiveIntensity: 0.45, transparent: true, depthWrite: false });
	m.onBeforeCompile = (s) => {
		s.vertexShader = 'attribute float fade;varying float vFade;varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
			vFade = fade; vL = position;
			vec3 q = position * 2.3 + instanceMatrix[3].xyz * .7;
			transformed *= 1. + .16 * (sin(q.x * 2.1) + sin(q.y * 2.7 + 1.) + sin(q.z * 2.4 + 2.));`);
		s.fragmentShader = 'varying float vFade;varying vec3 vL;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
			float rim = abs(dot(normalize(normal), normalize(vViewPosition)));
			diffuseColor.a = smoothstep(.02, .62, rim) * vFade;
			outgoingLight *= mix(.8, 1.08, smoothstep(-.8, .8, vL.y));
			#include <opaque_fragment>`);
	};
	return m;
}

// Flames: white-yellow heart, orange body, dark red ragged edge.
function flame() {
	const m = new THREE.MeshBasicMaterial({ fog: false, transparent: true, depthWrite: false });
	m.onBeforeCompile = (s) => {
		s.vertexShader = 'varying vec3 vN;varying vec3 vE;varying vec3 vL;\n' + s.vertexShader.replace('#include <project_vertex>', `
			vec3 q = position * 2.6 + instanceMatrix[3].xyz * 1.3;
			transformed *= 1. + .24 * (sin(q.x * 2.3) + sin(q.y * 2.9 + 1.) + sin(q.z * 2.5 + 2.));
			#include <project_vertex>
			vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vE = normalize(-mvPosition.xyz); vL = q;`);
		s.fragmentShader = 'varying vec3 vN;varying vec3 vE;varying vec3 vL;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
			float core = clamp(abs(dot(vN, vE)) + .16 * sin(vL.x * 3.1 + vL.y * 2.3) * sin(vL.z * 3.7), 0., 1.);
			float heat = diffuseColor.g / max(diffuseColor.r, .01);   // the colour cools as the flame ages
			vec3 hot = mix(vec3(1., .3, .02), vec3(2.1, 1.35, .42), smoothstep(.12, .5, heat));
			vec3 edge = mix(vec3(.16, .03, .02), vec3(1.05, .24, .02), smoothstep(.12, .45, heat));
			outgoingLight = mix(edge, hot, smoothstep(.35, .95, core)) * clamp(diffuseColor.r * 1.1, .25, 1.4);
			diffuseColor.a = smoothstep(.08, .5, core);
			#include <opaque_fragment>`);
	};
	return m;
}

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
const FLAMES = 140;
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
		const ball = new THREE.IcosahedronGeometry(1, 3);
		this.puffs = this._pool(ball, softSmoke(), PUFFS);
		this.fire = this._pool(ball, flame(), FLAMES);
		// Splinters and shards: thin, pointed, and no two sides alike. Never cubes
		const shard = new THREE.CylinderGeometry(.15, .75, .16, 3, 1).scale(.8, 1, 1.35); { const p = shard.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getZ(i) * .35); } const chip = shard.toNonIndexed(); chip.computeVertexNormals();
		this.chips = this._pool(chip, new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.35, envMapIntensity: 1.6 }), CHIPS, true);
		this.puffs.fade = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS), 1);
		this.puffs.mesh.geometry = ball.clone();
		this.puffs.mesh.geometry.setAttribute('fade', this.puffs.fade);
		this.puffs.mesh.renderOrder = 3;

		// Shockwave ring, and burn marks left on the ground.
		this.wave = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
		this.wave.visible = false;
		scene.add(this.wave);
		const c = document.createElement('canvas');
		c.width = c.height = 128;
		const g = c.getContext('2d');
		for (let i = 0; i < 70; i++) {
			const a = Math.random() * 7, d = Math.random() ** 0.7 * 34, R = 8 + Math.random() * 20, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d;
			const G = g.createRadialGradient(x, y, 0, x, y, R);
			G.addColorStop(0, 'rgba(18,14,14,.3)'); G.addColorStop(1, 'rgba(18,14,14,0)');
			g.fillStyle = G; g.fillRect(0, 0, 128, 128);
		}
		this.scorchMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
		this.scorches = [];
		this.burning = [];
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

	smokeFade() {
		this.puffs.items.forEach((p, i) => { const u = Math.min(1, p.age / p.life); this.puffs.fade.array[i] = Math.min(1, u * 8) * (1 - u) ** 1.3 * 0.92; });
		this.puffs.fade.needsUpdate = true;
	}

	// Little bouncing pieces.
	bits(at, velocity, count, color) {
		const r = () => Math.random() - 0.5, c = new THREE.Color(color);
		for (let i = 0; i < count; i++) {
			this._spawn(this.chips, at.clone().add(new THREE.Vector3(r(), r(), r())), velocity.clone().multiplyScalar(0.4 + Math.random() * 0.6).add(new THREE.Vector3(r() * 6, 2 + Math.random() * 4, r() * 6)),
				0.08 + Math.random() * 0.17, 1.6 + Math.random() * 1.8, c.clone().multiplyScalar(0.75 + Math.random() * 0.5));
		}
	}

	scorch(at, size, y = 0) {
		const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), this.scorchMat);
		m.position.set(at.x, y + 0.05 + this.scorches.length % 5 * 0.004, at.z);
		m.rotation.y = Math.random() * 6;
		this.scene.add(m);
		this.scorches.push(m);
		if (this.scorches.length > 24) this.scene.remove(this.scorches.shift());
	}

	// Wipes marks and fires, for a restart.
	clear() {
		for (const m of this.scorches) this.scene.remove(m);
		this.scorches = [];
		this.burning = [];
		for (const pool of [this.puffs, this.fire, this.chips]) for (const p of pool.items) p.age = p.life;
		this.flash.intensity = 0;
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
		this.wave.position.copy(at).setY(0.3);
		this.waveAge = 0;
		this.waveSize = radius * 1.7;
		this.scorch(at, radius * 1.5);
		// Fires keep burning, with smoke rising off them.
		for (let i = 0; i < 6; i++) this.burning.push({ at: at.clone().add(new THREE.Vector3(r() * radius * 0.5, 0.2, r() * radius * 0.5)).setY(0.2), left: 7 + Math.random() * 7, size: 0.4 + Math.random() * 0.5 });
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
		if (this.waveAge !== undefined && this.waveAge < 0.5) {
			this.waveAge += dt;
			const u = Math.min(1, this.waveAge / 0.5);
			this.wave.visible = u < 1;
			this.wave.scale.setScalar(this.waveSize * (1 - (1 - u) ** 3));
			this.wave.material.opacity = 0.7 * (1 - u) ** 1.5;
		}
		let burn = 0;
		this.burning = this.burning.filter((f) => {
			f.left -= dt;
			f.next = (f.next ?? 0) - dt;
			const k = Math.min(1, f.left / 2) * f.size;
			burn = Math.max(burn, k);
			if (f.next <= 0) {
				f.next = 0.07;
				const j = () => (Math.random() - 0.5) * f.size;
				this._spawn(this.fire, f.at.clone().add(new THREE.Vector3(j(), 0, j())), new THREE.Vector3(j(), 2.6 + Math.random() * 1.6, j()), k * (0.45 + Math.random() * 0.5), 0.4 + Math.random() * 0.25, 0xffffff);
				if (Math.random() < 0.3) this._spawn(this.puffs, f.at.clone().setY(1.3), new THREE.Vector3(1 + j(), 3 + Math.random(), j()), k * (0.7 + Math.random() * 0.7), 2 + Math.random(), 0x4a4550);
			}
			return f.left > 0;
		});
		if (this.burning.length && this.flash.intensity < 30) this.flash.position.copy(this.burning[0].at).setY(1.6);
		this.flash.intensity = Math.max(this.flash.intensity * Math.exp(-7 * dt), burn * (22 + Math.random() * 12));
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
			pool.mesh.visible = pool.items.some((p) => p.age < p.life);
			pool.mesh.instanceMatrix.needsUpdate = true;
			pool.mesh.instanceColor.needsUpdate = true;
		};
		// Swell fast, then shrink away.
		const swell = (u) => Math.min(1, u * 5) * (1 + u * 0.6) * (1 - u * u);
		// Smoke spreads out and thins instead of shrinking.
		each(this.puffs, (p, u) => { p.vel.multiplyScalar(1 - 1.4 * dt); return Math.min(1, u * 6 + 0.2) * (0.8 + u * 1.1); });
		this.smokeFade();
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
