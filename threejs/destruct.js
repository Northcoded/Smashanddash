// Destructible world. Buildings stay whole and cheap to draw until something hits them. Then they're
// sliced into chunks: the ones that were hit fly off, and any left without support come down.
// Trees, lamps, fences and hay bales come loose and tumble.
import * as THREE from 'three';
import { RAPIER } from './physics.js';
import { GROUP, ALL, interactionGroups } from './groups.js';

const MAX_LOOSE = 230;      // chunks and props moving about at once. The oldest fade away first.
const SPAN = 2.4;           // how far a chunk can hang sideways from something holding it up
const GRID = 8;             // metres, for finding what's near a car
const DEBRIS_GROUPS = interactionGroups(GROUP.DEBRIS, ALL);

const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const keyOf = (x, y, z) => (x + 64) | ((y + 8) << 8) | ((z + 64) << 16);

// Cuts polygons along every grid plane on one axis. A vertex is [x, y, z, nx, ny, nz, u, v].
function slice(polys, axis, start, size) {
	const out = [];
	for (let poly of polys) {
		let lo = Infinity, hi = -Infinity;
		for (const v of poly) { lo = Math.min(lo, v[axis]); hi = Math.max(hi, v[axis]); }
		for (let k = Math.floor((lo - start) / size + 1e-4) + 1; start + k * size < hi - 1e-4; k++) {
			const at = start + k * size, below = [], above = [];
			for (let i = 0; i < poly.length; i++) {
				const a = poly[i], b = poly[(i + 1) % poly.length], da = a[axis] - at, db = b[axis] - at;
				if (da <= 0) below.push(a);
				if (da >= 0) above.push(a);
				if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
					const t = da / (da - db), m = a.map((n, q) => n + (b[q] - n) * t);
					below.push(m); above.push(m);
				}
			}
			if (below.length > 2) out.push(below);
			poly = above;
			if (poly.length < 3) break;
		}
		if (poly.length > 2) out.push(poly);
	}
	return out;
}

// parts: [{ geometry, matrix, material, broken }], matrix placing it in the world.
export class Destructible {
	constructor(wreck, { parts, bounds, body, tough = 1, tint = 0, hide, show, onHit, fuel = false }) {
		Object.assign(this, { wreck, parts, bounds, body, tough, tint, hide, show, onHit, fuel });
		this.cells = null;
	}

	// First hit: swap the whole building for sliced chunks that look exactly the same.
	shatter() {
		if (this.cells) return;
		const { min, max } = this.bounds, dims = max.clone().sub(min);
		const size = this.size = THREE.MathUtils.clamp(Math.max(dims.y / 9, Math.min(dims.x, dims.z) / 5), 0.6, 1.7);
		this.origin = new THREE.Vector3((min.x + max.x) / 2, 0, (min.z + max.z) / 2);
		const start = [min.x - this.origin.x, Math.min(0, min.y), min.z - this.origin.z];
		this.cells = new Map();
		const v = new THREE.Vector3(), n = new THREE.Vector3(), normal = new THREE.Matrix3();
		this.parts.forEach((part, pi) => {
			const g = part.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
			normal.getNormalMatrix(part.matrix);
			const verts = [];
			for (let i = 0; i < P.count; i++) {
				v.fromBufferAttribute(P, i).applyMatrix4(part.matrix).sub(this.origin);
				n.fromBufferAttribute(N, i).applyMatrix3(normal).normalize();
				verts.push([v.x, v.y, v.z, n.x, n.y, n.z, U ? U.getX(i) : 0, U ? U.getY(i) : 0]);
			}
			const idx = g.index, count = idx ? idx.count : P.count;
			for (let i = 0; i < count; i += 3) {
				let polys = [[0, 1, 2].map((k) => verts[idx ? idx.getX(i + k) : i + k])];
				for (const axis of [0, 1, 2]) polys = slice(polys, axis, start[axis], size);
				for (const p of polys) {
					const c = [0, 1, 2].map((a) => Math.floor((p.reduce((s, q) => s + q[a], 0) / p.length - start[a]) / size));
					const key = keyOf(...c);
					let cell = this.cells.get(key);
					if (!cell) {
						cell = { c, key, tris: {}, mid: new THREE.Vector3(...c.map((q, a) => start[a] + (q + 0.5) * size)) };
						this.cells.set(key, cell);
					}
					const list = cell.tris[pi] ??= [];
					for (let k = 1; k < p.length - 1; k++) list.push(p[0], p[k], p[k + 1]);
				}
			}
		});
		this.rest = this._strain();
		this.hide();
		if (this.body) this.wreck.world.removeRigidBody(this.body);
		this.body = null;
		this.solid = this.wreck.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(this.origin.x, 0, this.origin.z));
		for (const cell of this.cells.values()) {
			const h = size / 2;
			cell.collider = this.wreck.world.createCollider(
				RAPIER.ColliderDesc.cuboid(h, h, h).setTranslation(cell.mid.x, cell.mid.y, cell.mid.z).setCollisionGroups(interactionGroups(GROUP.WORLD, ALL)), this.solid);
		}
		this.meshes = this.parts.map((p) => {
			const m = new THREE.Mesh(new THREE.BufferGeometry(), p.broken);
			m.position.copy(this.origin);
			if (p.broken.userData.squash) m.customDepthMaterial = p.broken.userData.squash;
			m.castShadow = m.receiveShadow = true;
			m.visible = !(p.roof && this.wreck.roofOff);
			this.wreck.scene.add(m);
			return m;
		});
		this._redraw();
	}

	_geometry(cells, pi, shift, tall) {
		let n = 0;
		for (const c of cells) n += c.tris[pi]?.length ?? 0;
		if (!n) return null;
		const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
		let i = 0;
		for (const c of cells) for (const v of c.tris[pi] ?? []) {
			pos[i * 3] = v[0] - shift.x; pos[i * 3 + 1] = v[1] - shift.y; pos[i * 3 + 2] = v[2] - shift.z;
			nor[i * 3] = v[3]; nor[i * 3 + 1] = v[4]; nor[i * 3 + 2] = v[5];
			uv[i * 2] = v[6]; uv[i * 2 + 1] = v[7];
			i++;
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
		g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
		g.setAttribute('tall', new THREE.BufferAttribute(new Float32Array(n).fill(tall), 1));
		g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(n).fill(this.tint), 1));
		return g;
	}

	_redraw() {
		const cells = [...this.cells.values()], tall = this.bounds.max.y;
		this.meshes.forEach((m, pi) => {
			m.geometry.dispose();
			m.geometry = this._geometry(cells, pi, new THREE.Vector3(), tall) ?? new THREE.BufferGeometry();
			m.frustumCulled = !!m.geometry.attributes.position;
			m.visible = m.frustumCulled && !(this.parts[pi].roof && this.wreck.roofOff);
		});
	}

	// How far each chunk is, sideways, from a straight stack down to the ground.
	_strain() {
		const cost = new Map(), rings = [[]];
		for (const c of this.cells.values()) if (c.c[1] === 0) { cost.set(c.key, 0); rings[0].push(c); }
		for (let r = 0; r < rings.length; r++) {
			for (let q = 0; q < (rings[r]?.length ?? 0); q++) {
				const { c, key } = rings[r][q];
				if (cost.get(key) !== r) continue;
				for (const [x, y, z] of SIDES) {
					const near = this.cells.get(keyOf(c[0] + x, c[1] + y, c[2] + z));
					if (!near) continue;
					const next = r + (y === 1 ? 0 : 1);
					if (next < (cost.get(near.key) ?? Infinity)) { cost.set(near.key, next); (rings[next] ??= []).push(near); }
				}
			}
		}
		return cost;
	}

	// Breaks out everything within radius of a point. Returns how many chunks went.
	hit(point, radius, velocity, blast = 0) {
		if (!this.cells) this.shatter();
		const at = point.clone().sub(this.origin), gone = [];
		for (const c of this.cells.values()) if (c.mid.distanceTo(at) < radius + this.size * 0.45) gone.push(c);
		if (!gone.length) return 0;
		const first = !this.wasHit;
		this.wasHit = true;
		this._remove(gone);
		for (const c of gone) {
			const out = c.mid.clone().sub(at).normalize().multiplyScalar(2.5 + blast);
			const v = velocity.clone().multiplyScalar(0.55 + Math.random() * 0.4).add(out);
			v.y += 1.5 + Math.random() * 3 + blast * 0.4;
			this._loosen([c], v, 7);
		}
		// Whatever has lost its support comes down, as bigger lumps.
		const strain = this._strain(), base = [...this.rest].filter(([k, r]) => r === 0 && this._isBase(k)).length;
		const left = [...this.cells.values()].filter((c) => c.c[1] === 0).length;
		const fall = [];
		for (const c of this.cells.values()) {
			const s = strain.get(c.key);
			if (left < base * 0.42 || s === undefined || s * this.size > Math.max(SPAN, (this.rest.get(c.key) ?? 0) * this.size + SPAN * 0.6)) fall.push(c);
		}
		if (fall.length) {
			this._remove(fall);
			const lumps = new Map();
			for (const c of fall) {
				const k = c.c.map((q) => Math.floor(q / 2)).join();
				(lumps.get(k) ?? lumps.set(k, []).get(k)).push(c);
			}
			const lean = at.clone().setY(0).normalize();
			for (const l of lumps.values()) {
				const h = l[0].mid.y;
				this._loosen(l, new THREE.Vector3(lean.x * h * 0.16 + Math.random() - 0.5, -0.5, lean.z * h * 0.16 + Math.random() - 0.5), 0.7);
			}
			this.wreck.effects.dust(this.origin.clone().setY(1), Math.min(60, 12 + fall.length / 2), Math.max(this.bounds.max.x - this.bounds.min.x, 4) * 0.6);
			this.wreck.shake(Math.min(1, fall.length / 60), this.origin);
		}
		this._redraw();
		if (first) this.onHit?.(point);
		return gone.length;
	}

	_isBase(key) { return ((key >> 8) & 255) === 8; }

	_remove(cells) {
		for (const c of cells) {
			this.cells.delete(c.key);
			this.wreck.world.removeCollider(c.collider, false);
		}
	}

	_loosen(cells, velocity, spin) {
		const mid = cells.reduce((s, c) => s.add(c.mid), new THREE.Vector3()).divideScalar(cells.length);
		const g = new THREE.Group(), box = new THREE.Box3();
		this.parts.forEach((p, pi) => {
			const geo = this._geometry(cells, pi, mid, 0);
			if (!geo) return;
			geo.computeBoundingBox();
			box.union(geo.boundingBox);
			const m = new THREE.Mesh(geo, p.broken);
			m.castShadow = m.receiveShadow = true;
			g.add(m);
		});
		if (box.isEmpty()) return;
		const world = mid.clone().add(this.origin);
		this.wreck.addLoose(g, box, world, new THREE.Quaternion(), velocity, spin, { mass: 14 * cells.length, own: true });
		this.wreck.effects.bits(world, velocity, 3, this.wreck.colorOf(this.tint));
	}

	restore() {
		if (!this.cells) return;
		for (const m of this.meshes) { this.wreck.scene.remove(m); m.geometry.dispose(); }
		this.wreck.world.removeRigidBody(this.solid);
		this.cells = null;
		this.wasHit = false;
		this.body = this.wreck.box(this.bounds);
		this.show();
	}
}

// How props behave when hit. slow: share of speed lost. min: slowest speed that knocks it loose.
const PROPS = {
	tree: { slow: 0.15, min: 7, mass: 120, radius: 0.5 },
	lamp: { slow: 0.06, min: 5, mass: 60, radius: 0.3 },
	fence: { slow: 0.015, min: 2, mass: 18, radius: 0.9 },
	bush: { slow: 0.01, min: 3, mass: 6, radius: 0.7 },
	car: { slow: 0.12, min: 4.5, mass: 210, radius: 1.3 },
	bale: { slow: 0.08, min: 3, mass: 70, radius: 0.9 },
};

export class Wreckage {
	constructor(scene, world, effects) {
		Object.assign(this, { scene, world, effects });
		this.grid = new Map();
		this.buildings = [];
		this.props = [];
		this.loose = [];
		this.roofOff = false;
		this.quake = 0;
		this.pending = [];
	}

	box(b) {
		const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
		const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(c.x, c.y, c.z));
		this.world.createCollider(RAPIER.ColliderDesc.cuboid(Math.max(s.x / 2, 0.05), Math.max(s.y / 2, 0.05), Math.max(s.z / 2, 0.05)).setCollisionGroups(interactionGroups(GROUP.WORLD, ALL)), body);
		return body;
	}

	_index(item, x0, x1, z0, z1) {
		for (let i = Math.floor(x0 / GRID); i <= Math.floor(x1 / GRID); i++) for (let j = Math.floor(z0 / GRID); j <= Math.floor(z1 / GRID); j++) {
			const k = `${i},${j}`;
			(this.grid.get(k) ?? this.grid.set(k, []).get(k)).push(item);
		}
	}

	near(p, r) {
		const out = new Set();
		for (let i = Math.floor((p.x - r) / GRID); i <= Math.floor((p.x + r) / GRID); i++) for (let j = Math.floor((p.z - r) / GRID); j <= Math.floor((p.z + r) / GRID); j++) {
			for (const o of this.grid.get(`${i},${j}`) ?? []) out.add(o);
		}
		return out;
	}

	addBuilding(opts) {
		const b = new Destructible(this, { ...opts, body: this.box(opts.bounds) });
		this.buildings.push(b);
		this._index(b, opts.bounds.min.x, opts.bounds.max.x, opts.bounds.min.z, opts.bounds.max.z);
		return b;
	}

	// make: builds a loose copy, as { group, box } with the group's origin where the prop stands.
	addProp(kind, pos, yaw, { make, hide, show, collider }) {
		const p = { prop: true, kind, ...PROPS[kind], pos, yaw, make, hide, show, collider, body: collider ? this.box(collider) : null, up: true };
		this.props.push(p);
		this._index(p, pos.x - 1, pos.x + 1, pos.z - 1, pos.z + 1);
	}

	addCrop(x, z, color, set) {
		const c = { crop: true, pos: new THREE.Vector3(x, 0, z), color, set, up: true };
		this.props.push(c);
		this._index(c, x, x, z, z);
	}

	colorOf(tint) { return this.palette?.[Math.floor(tint * this.palette.length) % this.palette.length] ?? 0xd8c8b0; }

	addLoose(group, box, pos, quat, velocity, spin, { mass, own = false }) {
		if (![pos.x, pos.y, pos.z, velocity.x, velocity.y, velocity.z].every(Number.isFinite)) return;
		const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
		const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z)
			.setRotation(quat).setLinvel(velocity.x, velocity.y, velocity.z)
			.setAngvel({ x: (Math.random() - 0.5) * spin, y: (Math.random() - 0.5) * spin, z: (Math.random() - 0.5) * spin }).setLinearDamping(0.15).setAngularDamping(0.5));
		this.world.createCollider(RAPIER.ColliderDesc.cuboid(Math.max(0.08, s.x * 0.45), Math.max(0.08, s.y * 0.45), Math.max(0.08, s.z * 0.45))
			.setTranslation(c.x, c.y, c.z).setMass(mass).setFriction(0.8).setRestitution(0.15).setCollisionGroups(DEBRIS_GROUPS), body);
		group.position.copy(pos);
		group.quaternion.copy(quat);
		this.scene.add(group);
		this.loose.push({ group, body, own, fade: 1 });
	}

	_drop(l) {
		this.scene.remove(l.group);
		if (l.own) l.group.traverse((o) => o.geometry?.dispose());
		this.world.removeRigidBody(l.body);
	}

	knock(p, velocity) {
		if (!p.up) return;
		p.up = false;
		p.hide();
		if (p.body) this.world.removeRigidBody(p.body);
		p.body = null;
		const { group, box } = p.make();
		const v = velocity.clone().multiplyScalar(0.75);
		v.y = 2 + velocity.length() * 0.16;
		const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw);
		this.addLoose(group, box, p.pos.clone().setY(0.1), q, v, 6, { mass: p.mass });
		if (p.kind === 'tree' || p.kind === 'bush') this.effects.bits(p.pos.clone().setY(p.kind === 'tree' ? 3.5 : 0.6), v, 14, 0x5fb548);
		if (p.kind === 'car') {
			this.effects.bits(p.pos.clone().setY(1.2), v, 14, 0xbfe4ff);
			this.effects.crashSparks(p.pos.clone().setY(0.8));
			this.shake(0.3, p.pos);
		}
		if (p.kind === 'bale') this.effects.bits(p.pos.clone().setY(1), v, 16, 0xe6bd4f);
		if (p.kind === 'fence') this.effects.bits(p.pos.clone().setY(0.6), v, 4, 0x8a5a3c);
	}

	// A moving car against everything around it. Call before the physics step.
	ram(car) {
		const v = car.body.linvel(), speed = Math.hypot(v.x, v.z);
		if (speed < 2) return;
		const vel = new THREE.Vector3(v.x, 0, v.z), dir = vel.clone().normalize();
		const p = car.group.position, lead = 0.35 + speed / 45;
		const nose = p.clone().addScaledVector(dir, 1.9);
		let keep = 1;
		const q = car.group.quaternion.clone().invert(), local = new THREE.Vector3();
		const touching = (x, z, r) => {
			local.set(x - p.x, 0, z - p.z).applyQuaternion(q);
			const ahead = new THREE.Vector3(x - p.x, 0, z - p.z).dot(dir);
			return Math.abs(local.x) < 1 + r && Math.abs(local.z) < 1.95 + r + lead && ahead > -1.5;
		};
		for (const o of this.near(p, 5)) {
			if (o.crop) {
				if (o.up && touching(o.pos.x, o.pos.z, 0.5)) {
					o.up = false;
					o.set(true);
					this.effects.bits(o.pos.clone().setY(0.8), vel, 3, o.color);
				}
				continue;
			}
			if (o.prop) {
				if (o.up && speed > o.min && touching(o.pos.x, o.pos.z, o.radius)) { this.knock(o, vel); keep *= 1 - o.slow; }
				continue;
			}
			const min = 7 + o.tough * 1.5;
			if (speed < min) continue;
			const b = o.bounds, cx = THREE.MathUtils.clamp(p.x + dir.x * lead, b.min.x, b.max.x), cz = THREE.MathUtils.clamp(p.z + dir.z * lead, b.min.z, b.max.z);
			if (!touching(cx, cz, 0)) continue;
			o.shatter();
			let near = null, best = Infinity;
			for (const c of o.cells.values()) {
				const x = c.mid.x + o.origin.x, z = c.mid.z + o.origin.z;
				if (c.mid.y - o.size / 2 > 1.5 || !touching(x, z, o.size * 0.5)) continue;
				const d = Math.hypot(x - nose.x, z - nose.z);
				if (d < best) { best = d; near = new THREE.Vector3(x, 1.0, z); }
			}
			if (!near) continue;
			const n = o.hit(near.lerp(nose.clone().setY(1), 0.4), 1.25 + speed * 0.035, vel);
			if (n) {
				keep *= 1 - Math.min(0.3, 0.02 * n * o.tough);
				this.effects.dust(near, 9, 1.6);
				this.shake(0.35, near);
			}
		}
		if (keep < 1) car.body.setLinvel({ x: v.x * keep, y: v.y, z: v.z * keep }, true);
	}

	// Blows a hole in everything nearby and throws whatever's loose.
	explode(at, radius, cars = [], crew = []) {
		this.effects.explosion(at, radius);
		this.shake(1.2, at);
		for (const o of this.near(at, radius)) {
			if (o.crop) {
				if (o.up && o.pos.distanceTo(at) < radius) { o.up = false; o.set(true); }
			} else if (o.prop) {
				const away = o.pos.clone().sub(at).setY(0), d = away.length();
				if (o.up && d < radius) this.knock(o, away.normalize().multiplyScalar(16 * (1.2 - d / radius)));
			} else if (o.bounds.distanceToPoint(at) < radius * 0.8) {
				if (o.fuel && !o.wasHit) this.pending.push({ in: 0.25 + Math.random() * 0.3, b: o });
				else if (!o.fuel) o.hit(at, radius * 0.62, new THREE.Vector3(), 9);
			}
		}
		const push = (body, power) => {
			const t = body.translation(), d = new THREE.Vector3(t.x - at.x, 0, t.z - at.z), len = d.length();
			if (len > radius * 1.5) return false;
			const k = power * (1 - len / (radius * 1.6));
			d.normalize();
			const v = body.linvel();
			body.setLinvel({ x: v.x + d.x * k, y: v.y + k * 0.75, z: v.z + d.z * k }, true);
			return true;
		};
		for (const l of this.loose) push(l.body, 15);
		for (const c of cars) push(c.body, 11);
		for (const c of crew) c.blast?.(at, radius);
	}

	shake(power, at) { this.onShake?.(power, at); }

	update(dt) {
		for (const f of this.pending) {
			f.in -= dt;
			if (f.in <= 0) f.b.hit(f.b.bounds.getCenter(new THREE.Vector3()).setY(1), 2, new THREE.Vector3(0, 3, 0));
		}
		this.pending = this.pending.filter((f) => f.in > 0);
		const extra = this.loose.length - MAX_LOOSE;
		this.loose = this.loose.filter((l, i) => {
			const t = l.body.translation();
			if (i < extra || l.fade < 1 || t.y < -8) l.fade -= dt * 2.5;
			if (l.fade <= 0) { this._drop(l); return false; }
			const r = l.body.rotation();
			l.group.position.set(t.x, t.y, t.z);
			l.group.quaternion.set(r.x, r.y, r.z, r.w);
			l.group.scale.setScalar(Math.max(0.01, l.fade));
			return true;
		});
	}

	// Puts the whole town back together.
	reset() {
		for (const l of this.loose) this._drop(l);
		this.loose = [];
		this.pending = [];
		for (const b of this.buildings) b.restore();
		for (const p of this.props) if (!p.up) { p.up = true; if (p.crop) { p.set(false); continue; } p.show(); if (p.collider) p.body = this.box(p.collider); }
	}
}
