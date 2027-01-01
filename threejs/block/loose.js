// What people drop when they're sent flying: hats, umbrellas, shopping, papers and money.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { brolly } from './figure.js';

const lathe = (p, s = 12) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(Math.max(r, .0005), y)), s);
const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const q = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// shape, how many, how high its middle sits, bounce, how it falls (0 like a stone, 1 like paper)
const KINDS = {
	hat: [() => lathe([[.001, 0], [.20, -.005], [.205, .006], [.115, .02], [.105, .06], [.085, .12], [.001, .13]], 16), 14, .02, .25, .25],
	cap: [() => mergeGeometries([lathe([[.115, 0], [.115, .04], [.09, .10], [.001, .13]]), new THREE.CylinderGeometry(.095, .1, .012, 12, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.3).translate(0, .012, .07)]), 14, .02, .25, .15],
	brolly: [() => mergeGeometries([brolly().translate(0, -.5, 0), new THREE.CylinderGeometry(.011, .011, 1, 6).translate(0, -.05, 0)]), 8, .5, .1, .9],
	bag: [() => new THREE.BoxGeometry(.18, .30, .30), 10, .09, .2, 0],
	fruit: [() => new THREE.SphereGeometry(.062, 9, 7), 30, .062, .55, 0],
	tooth: [() => new THREE.BoxGeometry(.034, .046, .026), 40, .02, .45, 0],
	dentures: [() => mergeGeometries([[0x000000, 0], [1, 1]].flatMap(([, up]) => [paint(new THREE.TorusGeometry(.062, .02, 6, 14, Math.PI).rotateX(-Math.PI / 2).scale(1, 1, 1.15).translate(0, up ? .062 : .018, -.02), 0xd1626a), ...Array.from({ length: 9 }, (_, i) => { const a = (i + .5) / 9 * Math.PI; return paint(new THREE.BoxGeometry(.018, .022, .014).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * .062, up ? .046 : .034, -Math.sin(a) * .071 - .02), 0xf7f2e2); })])), 6, .0, .5, 0],
	eye: [() => mergeGeometries([paint(new THREE.SphereGeometry(.05, 14, 10), 0xf3efe6), paint(new THREE.SphereGeometry(.0505, 12, 6, 0, 7, 0, .62), 0x3f86b8), paint(new THREE.SphereGeometry(.0512, 10, 5, 0, 7, 0, .30), 0x08080a)]), 8, .05, .78, 0],
	wig: [() => mergeGeometries([new THREE.SphereGeometry(.125, 14, 8, 0, 7, 0, 1.75).scale(.95, .85, 1.12), new THREE.SphereGeometry(.07, 8, 6).scale(1.3, .6, 1).translate(0, .06, .10)]), 8, .03, .12, .55],
	arm: [() => mergeGeometries([paint(new THREE.CylinderGeometry(.034, .047, .27, 9), 0xffffff), paint(new THREE.SphereGeometry(.05, 9, 7).scale(.75, 1.05, 1), 0xffffff).translate(0, .17, 0), ...[-.032, -.011, .011, .032].map((z, i) => paint(new THREE.CapsuleGeometry(.0105, .06, 2, 5), 0xffffff).translate(0, .235 - Math.abs(i - 1.5) * .008, z)), paint(new THREE.CapsuleGeometry(.012, .045, 2, 5), 0xffffff).rotateX(.9).translate(0, .175, .06), paint(new THREE.CylinderGeometry(.0475, .044, .03, 9), 0x7a0a0a).translate(0, -.145, 0), paint(new THREE.CylinderGeometry(.014, .014, .05, 6), 0xf1e6d0).translate(0, -.17, 0)]), 6, .05, .4, 0],
	sheet: [() => new THREE.PlaneGeometry(.27, .13, 2, 1).rotateX(-Math.PI / 2), 90, .012, 0, 1],
};
export class Loose {
	constructor(scene, floor) {
		this.floor = floor; this.lots = {};
		for (const [k, [shape, n, rest, bounce, drift]] of Object.entries(KINDS)) {
			const form = shape(), mesh = new THREE.InstancedMesh(form, new THREE.MeshStandardMaterial({ vertexColors: !!form.attributes.color, roughness: k === 'eye' || k === 'dentures' ? .2 : .75, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: .0 }), n);
			mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.castShadow = k !== 'sheet'; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false;
			scene.add(mesh);
			this.lots[k] = { mesh, rest, bounce, drift, items: Array.from({ length: n }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), c: new THREE.Color(), t: 0, size: 1 })), next: 0 };
		}
	}
	drop(kind, p, v, color, life = 14, size = 1) {
		const l = this.lots[kind], o = l.items[l.next++ % l.items.length], r = () => Math.random() - .5;
		o.p.copy(p); o.v.copy(v); o.c.set(color); o.life = life; o.t = Math.random() * 9; o.size = size;
		o.r.set(r() * 2, r() * 6, r() * 2); o.w.set(r() * 14, r() * 9, r() * 14); return o;
	}
	// Notes and papers bursting out
	flutter(p, v, n, colors) { for (let i = 0; i < n; i++) this.drop('sheet', p, new THREE.Vector3(v.x * (.3 + Math.random() * .5) + (Math.random() - .5) * 6, v.y * .5 + 3 + Math.random() * 4, v.z * (.3 + Math.random() * .5) + (Math.random() - .5) * 6), colors[i % colors.length], 9 + Math.random() * 6); }
	clear() { for (const l of Object.values(this.lots)) for (const o of l.items) o.life = 0; }
	update(dt) {
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
		for (const l of Object.values(this.lots)) {
			let n = 0;
			for (const o of l.items) {
				if (o.life <= 0) continue;
				o.life -= dt; o.t += dt;
				const ground = this.floor(o.p.x, o.p.z) + l.rest;
				if (o.p.y > ground + .003 || o.v.y > .1) {
					o.v.y -= 13 * dt;
					if (l.drift) { const k = Math.exp(-dt * l.drift * 3.2); o.v.x = o.v.x * k + Math.sin(o.t * 3.1) * l.drift * 1.6 * dt; o.v.z = o.v.z * k + Math.cos(o.t * 2.3) * l.drift * 1.6 * dt; const fall = -13 + 11.6 * l.drift; if (o.v.y < fall) o.v.y += (fall - o.v.y) * Math.min(1, dt * 14); }
					o.r.x += o.w.x * dt; o.r.y += o.w.y * dt; o.r.z += o.w.z * dt;
					if (l.drift > .8) { o.w.multiplyScalar(Math.exp(-dt * 1.4)); if (l.rest > .3) { o.r.x *= Math.exp(-dt * 3); o.r.z *= Math.exp(-dt * 3); } else o.w.x += Math.sin(o.t * 7) * 30 * dt; }
				}
				o.p.addScaledVector(o.v, dt);
				if (o.p.y < ground) {
					if (this.roll && l.rest > .015 && l.drift < .9) this.roll(o, o.p.x, o.p.z, Math.max(.03, l.rest * .8));
					o.p.y = ground;
					if (o.v.y < -1.2) { o.v.y *= -l.bounce; o.w.multiplyScalar(.6); } else o.v.y = 0;
					const k = Math.exp(-dt * (l.bounce > .5 ? .9 : 7)); o.v.x *= k; o.v.z *= k;
					if (l.bounce > .5) { o.r.x += o.v.z * dt / l.rest; o.r.z -= o.v.x * dt / l.rest; } else { const e = Math.min(1, dt * 12), flat = l.rest > .3 ? 2.0 : 0; o.r.x += (flat - o.r.x % Math.PI) * e; o.r.z += (0 - o.r.z % Math.PI) * e; if (l.rest > .3) o.p.y = ground - .25; }
				}
				l.mesh.setMatrixAt(n, m.compose(o.p, q.setFromEuler(o.r), s.setScalar(o.size * Math.min(1, o.life * 2)))); l.mesh.setColorAt(n, o.c); n++;
			}
			l.mesh.count = n; l.mesh.visible = n > 0;
			if (n) l.mesh.instanceMatrix.needsUpdate = l.mesh.instanceColor.needsUpdate = true;
		}
	}
}
