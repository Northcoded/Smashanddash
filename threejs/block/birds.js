// Pigeons and crows on the wires and rooftops. A fast car or a crash puts the whole flock up;
// they wheel about, then settle somewhere quieter.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function bird() {
	const l = [], add = (g, part, shade) => {
		g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
		const n = g.attributes.position.count;
		g.setAttribute('part', new THREE.Float32BufferAttribute(new Array(n).fill([part, shade]).flat(), 2));
		l.push(g);
	};
	// Nose along +Z, feet at the origin
	add(new THREE.SphereGeometry(0.1, 10, 7).scale(0.8, 0.85, 1.75).rotateX(-0.35).translate(0, 0.13, 0), 0, 1);
	add(new THREE.SphereGeometry(0.055, 8, 6).translate(0, 0.25, 0.15), 3, 0.7);
	add(new THREE.ConeGeometry(0.015, 0.05, 4).rotateX(Math.PI / 2).translate(0, 0.245, 0.22), 3, 0.25);
	add(new THREE.BoxGeometry(0.1, 0.012, 0.2).rotateX(0.25).translate(0, 0.075, -0.24), 0, 0.5);
	for (const s of [-1, 1]) {
		const shape = [[0.05, 0.10], [0.05, -0.12], [0.26, -0.15], [0.26, 0.11], [0.56, -0.13], [0.52, 0.01]], p = [];
		for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [3, 2, 4], [3, 4, 5]]) for (const k of s > 0 ? [a, b, c] : [a, c, b]) p.push(shape[k][0] * s, 0.16, shape[k][1]);
		const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
		g.computeVertexNormals();
		add(g, s > 0 ? 1 : 2, 0.8);
	}
	return mergeGeometries(l);
}

export class Birds {
	// perches: lists of places a flock can sit, each [{ x, y, z, yaw }, ...]
	// sizes: how many birds in each little group
	constructor(scene, perches, sizes) {
		this.perches = perches;
		const flocks = sizes.length, n = sizes.reduce((a, b) => a + b, 0), geo = bird();
		let slot = 0;
		this.act = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);   // wing beat, wings open, pecking
		geo.setAttribute('act', this.act);
		const wings = `attribute vec2 part;attribute vec3 act;varying float vS;
			vec3 fly(vec3 p){float s=part.x<1.5?1.:-1.;if(part.x>.5&&part.x<2.5){float r=max(0.,abs(p.x)-.05),o=act.y,beat=sin(act.x)*.95+.15,tip=sin(act.x-.7)*.6;
				vec3 open=vec3(s*(.05+cos(beat)*min(r,.21)+cos(beat+tip)*max(0.,r-.21)),p.y+sin(beat)*min(r,.21)+sin(beat+tip)*max(0.,r-.21),p.z);
				vec3 shut=vec3(s*(.078+r*.02),.17-abs(p.z)*.10-r*.05,p.z*.62-r*.34-.01);return mix(shut,open,o);}
				if(part.x>2.5){p.z+=act.z*.05;p.y-=act.z*.17;p=mix(p,p+vec3(0.,-.07,.05),act.y);}return p;}\n`;
		const patch = (m, main) => { m.onBeforeCompile = (s) => {
			s.vertexShader = wings + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=fly(position);vS=part.y;');
			if (main) s.fragmentShader = 'varying float vS;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vS;');
		}; m.customProgramCacheKey = () => `bird${main}`; return m; };
		const mesh = this.mesh = new THREE.InstancedMesh(geo, patch(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide, flatShading: false }), true), n);
		mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), false);
		mesh.castShadow = true; mesh.frustumCulled = false;
		scene.add(mesh);
		const spare = perches.map((_, i) => i).sort(() => Math.random() - 0.5);
		this.flocks = Array.from({ length: flocks }, (_, f) => {
			const at = spare.pop(), crow = f % 4 === 3;
			const birds = Array.from({ length: sizes[f] }, () => {
				const i = slot++, c = new THREE.Color(crow ? 0x15161c : [0x6d7480, 0x8a8f98, 0x565c68, 0xb9b6ae, 0x7a6a5e][Math.floor(Math.random() * 5)]);
				mesh.setColorAt(i, c);
				return { i, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, bank: 0, open: 0, beat: Math.random() * 6, peck: 0, next: Math.random() * 4, wait: -1, up: false, size: (crow ? 0.95 : 0.72) * (0.92 + Math.random() * 0.16), spin: Math.random() < 0.5 ? -1 : 1, r: 5 + Math.random() * 7, high: 1.5 + Math.random() * 4 };
			});
			const flock = { at, birds, air: 0, home: new THREE.Vector3() };
			this._seat(flock, at);
			for (const b of birds) { b.pos.copy(b.spot); b.yaw = b.spot.yaw; }
			return flock;
		});
		this.update(0, []);
	}

	_seat(flock, at) {
		const line = this.perches[at], start = Math.random() * Math.max(0, line.length - flock.birds.length);
		flock.at = at; flock.home.set(0, 0, 0);
		flock.birds.forEach((b, k) => {
			const s = line[Math.min(line.length - 1, Math.floor(start + k))];
			b.spot = Object.assign(new THREE.Vector3(s.x, s.y, s.z), { yaw: s.yaw + (Math.random() - 0.5) * 0.7 + (Math.random() < 0.25 ? Math.PI : 0) });
			flock.home.add(b.spot);
		});
		flock.home.divideScalar(flock.birds.length);
	}

	// Something loud or fast at a point: every flock in reach goes up.
	startle(x, z, reach) {
		for (const f of this.flocks) {
			if (f.air > 0 || Math.hypot(f.home.x - x, f.home.z - z) > reach) continue;
			f.air = 9 + Math.random() * 8;
			f.centre = f.home.clone();
			// The nearest one goes first and the rest follow in a ripple
			for (const b of f.birds) { b.wait = 0.02 + Math.hypot(b.pos.x - x, b.pos.z - z) * 0.022 + Math.random() * 0.14; b.from = [x, z]; }
		}
	}

	update(dt, cars) {
		for (const c of cars) { const s = Math.hypot(c.vx, c.vz); if (s > 6) this.startle(c.x + c.vx * 0.45, c.z + c.vz * 0.45, 8 + s * 0.55); }
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), s = new THREE.Vector3(), want = new THREE.Vector3();
		for (const f of this.flocks) {
			if (f.air > 0) {
				f.air -= dt;
				if (f.air <= 0) {
					// Somewhere else to sit, preferably empty
					const free = this.perches.map((_, i) => i).filter((i) => !this.flocks.some((o) => o.at === i));
					this._seat(f, free.length ? free[Math.floor(Math.random() * free.length)] : f.at);
				}
			}
			for (const b of f.birds) {
				let pitch = 0;
				if (b.wait >= 0 && (b.wait -= dt) < 0) {
					b.up = true;
					const a = Math.atan2(b.pos.x - b.from[0], b.pos.z - b.from[1]) + (Math.random() - 0.5) * 1.5, v = 4 + Math.random() * 3;
					b.vel.set(Math.sin(a) * v, 3.4 + Math.random() * 2.4, Math.cos(a) * v);
				}
				if (b.up) {
					if (f.air > 0) {
						// Wheel round above where they were
						const dx = b.pos.x - f.centre.x, dz = b.pos.z - f.centre.z, d = Math.hypot(dx, dz) || 1, pull = (b.r - d) * 0.55;
						want.set((-dz / d * b.spin * 9) + dx / d * pull, (f.centre.y + b.high - b.pos.y) * 1.3 + Math.sin(b.beat * 0.07 + b.i) * 1.2, (dx / d * b.spin * 9) + dz / d * pull);
					} else {
						// Come in from above, slow down, settle
						want.copy(b.spot).sub(b.pos);
						const flat = Math.hypot(want.x, want.z);
						want.y += Math.min(5, flat * 0.32);
						const d = want.length();
						want.multiplyScalar(Math.min(10, d * 1.7 + 0.8) / (d || 1));
						if (b.pos.distanceToSquared(b.spot) < 0.05) { b.up = false; b.pos.copy(b.spot); b.vel.set(0, 0, 0); b.yaw = b.spot.yaw; }
					}
					if (b.up) {
						b.vel.lerp(want, 1 - Math.exp(-2.3 * dt));
						b.pos.addScaledVector(b.vel, dt);
						const yaw = Math.atan2(b.vel.x, b.vel.z), turn = Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw));
						b.yaw += turn * Math.min(1, dt * 8);
						b.bank += (THREE.MathUtils.clamp(-turn * 2.2, -0.8, 0.8) - b.bank) * Math.min(1, dt * 5);
						pitch = -THREE.MathUtils.clamp(b.vel.y * 0.07, -0.5, 0.6);
						const glide = b.vel.y < 0.4 && Math.sin(b.beat * 0.05 + b.i * 2) > 0.45;
						b.beat += dt * (glide ? 2.5 : 17 + Math.max(0, b.vel.y) * 2.2);
					}
				} else {
					// Sitting: a peck, a shuffle, a look round
					b.next -= dt; b.bank *= Math.exp(-6 * dt);
					if (b.next < 0) { b.next = 1 + Math.random() * 5; if (Math.random() < 0.6) b.nod = 0.5; else b.yaw += (Math.random() - 0.5) * 1.2; }
					b.nod = Math.max(0, (b.nod ?? 0) - dt);
				}
				b.open += ((b.up ? 1 : 0) - b.open) * Math.min(1, dt * 14);
				m.compose(b.pos, q.setFromEuler(e.set(pitch, b.yaw, b.bank)), s.setScalar(b.size));
				this.mesh.setMatrixAt(b.i, m);
				this.act.setXYZ(b.i, b.beat, b.open, b.up ? 0 : Math.sin(Math.min(1, (b.nod ?? 0) * 2) * Math.PI));
			}
		}
		this.mesh.instanceMatrix.needsUpdate = this.act.needsUpdate = true;
	}
}
