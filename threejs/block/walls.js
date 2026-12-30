// Walls, windows, shutters and shelves that break where they're hit. shatter.js works out the pieces; this draws them, drops them,
// and leaves the rest of the panel standing with a gap you can drive through, solid on both sides and ready to be hit again.
import * as THREE from 'three';
import { RAPIER } from '../physics.js';
import { GROUP, interactionGroups } from '../groups.js';
import { cells, gap, seeds, share, Standing } from './shatter.js';

const CHUNKS = 560, SHARDS = 280, MOVING = 130, VERTS = 420, FINE = 72, G = 13;
const free = interactionGroups(GROUP.DEBRIS, GROUP.WORLD), solid = interactionGroups(GROUP.DEBRIS, GROUP.WORLD | GROUP.DEBRIS | GROUP.CAR);
// What's inside when it breaks, how heavy it is, how high the gap goes, how much it's thrown about
const STUFF = {
	brick: { core: 0x8d8073, weight: 46, top: 2.7, toss: 1 }, window: { core: 0x9a7b56, weight: 20, top: 2.9, toss: 1.1 }, shelf: { core: 0xd0a468, weight: 14, top: 2.6, toss: 1.25 },
	shutter: { core: 0xaeb9bd, weight: 9, top: 3, toss: 1.15 }, crate: { core: 0xd6ab70, weight: 12, top: 2.8, toss: 1.2 }, post: { core: 0xa9b0b2, weight: 30, top: 9, toss: .8 }
};
const rnd = () => Math.random(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const tint = new THREE.Color(), one = V(1, 1, 1), scale = V(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), box3 = new THREE.Box3(), mid = V(), size = V();

// One draw call for every piece in the game. Each piece has a fixed slot; the oldest rubble gives its slot up first.
class Pool {
	constructor(scene, material, slots, verts) {
		const empty = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) empty.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(9), 3)); empty.setIndex([0, 1, 2]);
		const mesh = this.mesh = new THREE.BatchedMesh(slots, slots * verts, slots * verts * 1.5, material);
		mesh.perObjectFrustumCulled = mesh.sortObjects = mesh.frustumCulled = false; mesh.castShadow = !material.transparent; mesh.receiveShadow = true;
		for (let i = 0; i < slots; i++) { mesh.addInstance(mesh.addGeometry(empty, verts, verts * 1.5)); mesh.setMatrixAt(i, HIDE); }
		scene.add(mesh); this.verts = verts; this.pose = new Float32Array(slots * 8); this.idle = Array.from({ length: slots }, (_, i) => slots - 1 - i);
		// The replays copy instance matrices. This hands them position, turn and size instead: half the memory
		const self = this; this.tape = { count: slots / 2, instanceMatrix: { array: this.pose, count: slots / 2, itemSize: 16, set needsUpdate(v) { self.repose(); } }, instanceColor: null };
	}
	place(i, p, q, s = 1) { p.toArray(this.pose, i * 8); q.toArray(this.pose, i * 8 + 3); this.pose[i * 8 + 7] = s; this.mesh.setMatrixAt(i, m4.compose(p, q, scale.setScalar(s))); }
	hide(i) { this.pose.fill(0, i * 8, i * 8 + 8); this.mesh.setMatrixAt(i, HIDE); }
	repose() { for (let i = 0; i < this.mesh.instanceCount; i++) { const a = this.pose, k = i * 8; if (a[k + 7]) this.mesh.setMatrixAt(i, m4.compose(mid.fromArray(a, k), q4.fromArray(a, k + 3), scale.setScalar(a[k + 7]))); else this.mesh.setMatrixAt(i, HIDE); } }
}

export class Walls {
	constructor({ scene, world, fixed, near, hurt }) {
		Object.assign(this, { scene, world, fixed, near, hurt });
		this.chunks = new Pool(scene, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), CHUNKS, VERTS);
		this.shards = new Pool(scene, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .3, roughness: .08, transparent: true, opacity: .5, depthWrite: false, envMapIntensity: 2 }), SHARDS, FINE);
		this.moving = []; this.falling = []; this.broken = new Set(); this.tapes = [this.chunks.tape, this.shards.tape];
	}
	// boxes: [x, y, z, w, h, d, colour, glass?] as drawn. at(x, z) and turned put them in the world
	panel(item, boxes, at = (x, z) => ({ x, z }), turned = false) {
		const x = item.axis === 'x', along = x ? 'z' : 'x', b = item.box, u0 = b.min[along], L = b.max[along] - u0, all = [], glass = [];
		for (const [px, py, pz, w, h, d, color, pane] of boxes) {
			const c = at(px, pz), W = turned ? d : w, D = turned ? w : d, u = (x ? c.z : c.x) - u0, U = x ? D : W, t = x ? W : D, n = x ? c.x : c.z;
			(pane ? glass : all).push({ u0: u - U / 2, u1: u + U / 2, v0: py - h / 2 - .15, v1: py + h / 2 - .15, w0: n - t / 2, w1: n + t / 2, color });
		}
		let H = 0; for (const q of [...all, ...glass]) H = Math.max(H, q.v1);
		// Bricks each carry their own bit of mortar, in place of the slab behind them
		if (item.kind === 'brick') { const slab = all.filter((q) => q.u1 - q.u0 > 2 && q.v1 - q.v0 > .6), rest = all.filter((q) => !slab.includes(q)), s = slab[0]; if (s) { all.length = 0; for (const q of rest) all.push(q, { u0: q.u0 - .02, u1: q.u1 + .02, v0: q.v0 - .02, v1: q.v1 + .02, w0: s.w0, w1: s.w1, color: s.color }); } }
		item.wall = { owner: this, item, x, along, u0, L, H, all, glass, stand: null, extra: [], hot: 0 }; return item;
	}
	// A thing hit this panel at a point in the world. Takes out a gap it'll fit through and leaves the rest up
	breach(item, items, at, v, mover) {
		const w = item.wall, K = STUFF[item.kind], u = Math.min(w.L - .01, Math.max(.01, at[w.along] - w.u0)), h = Math.min(w.H - .1, Math.max(.35, at.y - .15));
		const through = w.x ? v.x : v.z, across = w.x ? v.z : v.x, f = mover.forward?.(), slip = f ? Math.atan2(f.x * v.z - f.z * v.x, f.x * v.x + f.z * v.z) : 0;
		if (!w.stand) this.crack(w, { u, v: h });
		const half = item.kind === 'post' ? 9 : gap(across, through, slip, f ? .9 : .7, f ? 2.15 : .7), gone = w.stand.breach(u, half, K.top), speed = Math.hypot(v.x, v.z);
		w.hot = .6; w.push = { x: v.x, z: v.z };
		for (const c of gone) this.loosen(w, c, { u, v: h, vx: v.x, vz: v.z, speed, half });
		for (const s of w.panes) this.pop(w, s, Math.hypot(s.u - u, s.v - h) / 9, v);
		w.panes = []; this.settle(w); this.spans(w, items);
	}
	crack(w, hit) {
		const K = STUFF[w.item.kind], cut = cells(seeds(w.item.kind, w.L, w.H, hit, rnd), w.L, w.H), own = share(w.all, cut);
		w.stand = new Standing(cut, w.L); w.panes = []; this.broken.add(w);
		for (const c of cut) { const g = this.build(w, own.get(c.i), K.core, VERTS); if (g && (c.slot = this.take(this.chunks)) !== undefined) this.fill(this.chunks, c, g); }
		for (const p of w.glass) {
			const L = p.u1 - p.u0, H = p.v1 - p.v0, bits = cells(seeds('glass', L, H, { u: Math.min(L - .02, Math.max(.02, hit.u - p.u0)), v: Math.min(H - .02, Math.max(.02, hit.v - p.v0)) }, rnd), L, H);
			for (const c of bits) { const poly = c.poly.map((q) => [q[0] + p.u0, q[1] + p.v0, 1]), g = this.build(w, [{ b: { ...p, color: 0x9adce6 }, poly }], 0xd8f6f6, FINE); if (!g) continue; const s = { u: c.u + p.u0, v: c.v + p.v0, slot: this.take(this.shards) }; if (s.slot === undefined) break; this.fill(this.shards, s, g); w.panes.push(s); }
		}
	}
	// Each piece is a polygon with a thickness. Faces keep the paint; the broken edges show what it's made of
	build(w, bits, core, limit) {
		const P = [], N = [], C = [], I = [], shade = .86 + rnd() * .22; let room = limit;
		const put = (u, v, t, a, b, c, col) => { P.push(w.x ? t : u + w.u0, v + .15, w.x ? u + w.u0 : t); N.push(w.x ? c : a, b, w.x ? a : c); C.push(col.r, col.g, col.b); };
		for (const { b, poly } of bits) {
			const n = poly.length, need = n * 6; if (need > room) continue; room -= need;
			const paint = new THREE.Color(b.color).multiplyScalar(shade), raw = tint.set(core).multiplyScalar(shade), flip = w.x;
			for (const [t, s] of [[b.w0, -1], [b.w1, 1]]) { const k = P.length / 3; for (const p of poly) put(p[0], p[1], t, 0, 0, s, paint); for (let i = 1; i < n - 1; i++) (s > 0) !== flip ? I.push(k, k + i, k + i + 1) : I.push(k, k + i + 1, k + i); }
			for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n], du = q[0] - p[0], dv = q[1] - p[1], l = Math.hypot(du, dv) || 1, k = P.length / 3, col = p[2] === 1 ? raw : paint; for (const [r, t] of [[p, b.w0], [q, b.w0], [q, b.w1], [p, b.w1]]) put(r[0], r[1], t, dv / l, -du / l, 0, col); flip ? I.push(k, k + 2, k + 1, k, k + 3, k + 2) : I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
		}
		if (!I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
	}
	fill(pool, c, g) { box3.setFromBufferAttribute(g.attributes.position); box3.getCenter(mid); box3.getSize(size); c.at = mid.clone(); c.size = size.clone(); g.translate(-mid.x, -mid.y, -mid.z); pool.mesh.setGeometryAt(c.slot, g); pool.place(c.slot, c.at, q4.identity()); }
	take(pool) { if (!pool.idle.length) { const old = this.moving.find((q) => q.pool === pool); if (old) this.bin(old); } return pool.idle.pop(); }
	bin(o) { const i = this.moving.indexOf(o); if (i >= 0) this.moving.splice(i, 1); if (o.body) this.world.removeRigidBody(o.body); o.pool.hide(o.slot); o.pool.idle.push(o.slot); }
	loosen(w, c, hit) {
		if (c.slot === undefined || c.loose) return; c.loose = true; const K = STUFF[w.item.kind], s = c.size, mass = Math.min(8, Math.max(.5, s.x * s.y * s.z * K.weight)), near = hit ? Math.max(0, 1 - Math.hypot(c.u - hit.u, c.v - hit.v) / (hit.half * 1.6)) : 0;
		let vx = 0, vy = 0, vz = 0;
		if (hit) { const k = (.3 + near * .75 + rnd() * .2) * K.toss, out = (c.u - hit.u) * (1 + rnd()) * Math.min(1.6, hit.speed / 9); vx = hit.vx * k + (w.x ? 0 : out); vz = hit.vz * k + (w.x ? out : 0); vy = (.6 + (c.v - hit.v) * 1.1 + rnd() * 2.2) * Math.min(1.4, hit.speed / 11); }
		else if (w.push) { vx = w.push.x * .06; vz = w.push.z * .06; }
		while (this.moving.filter((q) => q.body).length >= MOVING) this.bin(this.moving.find((q) => q.body));
		const spin = hit ? 5 : 1.6, body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.at.x, c.at.y, c.at.z).setLinvel(vx, vy, vz).setAngvel({ x: (rnd() - .5) * spin, y: (rnd() - .5) * spin, z: (rnd() - .5) * spin }).setLinearDamping(.25).setAngularDamping(.7));
		this.world.createCollider(RAPIER.ColliderDesc.cuboid(Math.max(.03, s.x * .44), Math.max(.03, s.y * .42), Math.max(.03, s.z * .44)).setMass(mass).setRestitution(.12).setFriction(.8).setCollisionGroups(free), body);
		this.moving.push({ pool: this.chunks, slot: c.slot, body, age: 0, mass });
	}
	pop(w, s, delay, v) { const k = .25 + rnd() * .7, r = () => rnd() - .5; this.moving.push({ pool: this.shards, slot: s.slot, wait: delay + rnd() * .05, p: s.at, v: V(v.x * k + r() * 3, .5 + rnd() * 2.6, v.z * k + r() * 3), r: new THREE.Euler(), w: V(r() * 16, r() * 10, r() * 16), age: 0, life: 9 + rnd() * 7 }); }
	settle(w) { for (const { c, delay } of w.stand.unsupported()) if (!c.due) { c.due = true; this.falling.push({ w, c, left: delay + rnd() * .12 }); } }
	// Solid bits either side of the gap. Each is a panel in its own right to whatever hits it next
	spans(w, items) {
		for (const e of w.extra) this.drop(e, items); w.extra = []; const { item } = w, b = item.box;
		for (const [a, z] of w.stand.spans) {
			const box = b.clone(); box.min[w.along] = w.u0 + a; box.max[w.along] = w.u0 + z; box.getCenter(mid); box.getSize(size);
			const h = box.max.y - .15, collider = this.fixed(mid.x, .15 + h / 2, mid.z, size.x, h, size.z), e = { part: { visible: true }, collider, kind: item.kind, x: mid.x, z: mid.z, box, axis: item.axis, damage: .3, from: item, wall: w, spare: true };
			this.near.push(box); items.push(e); w.extra.push(e);
		}
	}
	drop(e, items) { this.world.removeCollider(e.collider, true); let i = this.near.indexOf(e.box); if (i >= 0) this.near.splice(i, 1); i = items.indexOf(e); if (i >= 0) items.splice(i, 1); }
	// Whatever it was holding up has come down, and takes the rest with it
	collapse(item, items, push) {
		const w = item.wall; if (!w) return; if (!w.stand) { this.crack(w, { u: w.L / 2, v: w.H * .8 }); item.part.visible = false; } w.push = { x: push.x * 5, z: push.z * 5 }; w.stand.spans = []; if (items) this.spans(w, items);
		for (const c of w.stand.cells) if (c.state === 'up') { c.state = 'hit'; if (!c.due) { c.due = true; this.falling.push({ w, c, left: rnd() * .22 + Math.max(0, w.H - c.v) * .03 }); } } for (const s of w.panes) this.pop(w, s, rnd() * .2, push); w.panes = [];
	}
	step(dt) {
		for (const w of this.broken) w.hot = Math.max(0, w.hot - dt);
		for (let i = this.falling.length - 1; i >= 0; i--) { const f = this.falling[i]; if ((f.left -= dt) > 0) continue; this.falling.splice(i, 1); f.c.state = 'hit'; this.loosen(f.w, f.c); }
		for (let i = this.moving.length - 1; i >= 0; i--) {
			const o = this.moving[i]; if (!o) continue; o.age += dt;
			if (o.body) {
				// Let it fly clear before it can touch the car, or the car gets kicked by its own rubble
				if (!o.solid && o.age > .9) { o.solid = true; o.body.collider(0).setCollisionGroups(solid); }
				if (o.body.isSleeping()) { if (o.asleep) continue; o.asleep = true; } else o.asleep = false;
				mid.copy(o.body.translation()); if (mid.y < -3) { this.bin(o); continue; } o.pool.place(o.slot, mid, q4.copy(o.body.rotation()));
				if (!o.hurt && o.age < 2 && mid.y < 1.9 && o.mass > .8) { const v = o.body.linvel(); if (v.x * v.x + v.z * v.z + v.y * v.y > 26 && this.hurt?.(mid, v)) o.hurt = true; }
				continue;
			}
			if ((o.wait -= dt) > 0) continue; if ((o.life -= dt) <= 0) { this.bin(o); continue; }
			if (!o.down) {
				o.v.y -= G * dt; o.p.addScaledVector(o.v, dt); o.r.x += o.w.x * dt; o.r.y += o.w.y * dt; o.r.z += o.w.z * dt;
				const floor = .185; if (o.p.y < floor) { o.p.y = floor; if (o.v.y < -2.4) { o.v.y *= -.24; o.v.x *= .6; o.v.z *= .6; o.w.multiplyScalar(.5); } else { o.v.y = 0; const k = Math.exp(-dt * 6); o.v.x *= k; o.v.z *= k; o.lie = (o.lie ?? 0) + dt; if (o.lie > .5) o.down = true; } }
			}
			o.pool.place(o.slot, o.p, q4.setFromEuler(o.r), Math.min(1, o.life * 1.5));
		}
	}
	// Break one of each before the game starts, so the first real one doesn't hitch
	warm(items) { for (const kind of new Set(items.map((i) => i.kind))) { const i = items.find((q) => q.kind === kind); if (i.wall) for (let n = 0; n < 3; n++) { this.crack(i.wall, { u: i.wall.L * .4, v: 1 }); this.reset([i]); } } }
	// Good as new
	reset(items) {
		for (const w of [...this.broken]) { if (items && !items.includes(w.item)) continue; for (const e of w.extra) this.drop(e, items ?? []); w.extra = []; this.falling = this.falling.filter((f) => f.w !== w); for (const c of w.stand.cells) if (c.slot !== undefined && !c.loose) { this.chunks.hide(c.slot); this.chunks.idle.push(c.slot); } for (const s of w.panes) { this.shards.hide(s.slot); this.shards.idle.push(s.slot); } w.stand = null; w.panes = []; w.hot = 0; w.push = null; this.broken.delete(w); }
	}
	sweep() { while (this.moving.length) this.bin(this.moving[0]); }
}
