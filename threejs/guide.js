// Shows what to do, in the world itself: signs over the cash, a trail to follow, where to drop it,
// which one is you, and how close you need to be to the clerk.
import * as THREE from 'three';
import { STATE } from './crew.js';

function sign(text, bg, fg, scale = 1) {
	const c = document.createElement('canvas'), g = c.getContext('2d');
	c.height = 128;
	g.font = '700 74px Fredoka, sans-serif';
	const w = c.width = Math.max(128, Math.ceil(g.measureText(text).width) + 70);
	g.font = '700 74px Fredoka, sans-serif';
	g.fillStyle = bg;
	g.beginPath(); g.roundRect(6, 6, w - 12, 116, 58); g.fill();
	g.lineWidth = 8; g.strokeStyle = fg; g.stroke();
	g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
	g.fillText(text, w / 2, 68);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false }));
	s.userData.size = [scale * w / 128, scale];
	s.scale.set(...s.userData.size, 1);
	s.renderOrder = 8;
	return s;
}

const ring = (r, width, color) => {
	const m = new THREE.Mesh(new THREE.RingGeometry(r - width, r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 }));
	m.renderOrder = 4;
	return m;
};

const STEPS = 14;

export class Guide {
	constructor(scene, job) {
		this.job = job;
		this.time = 0;
		this.cash = job.station.cash.map(() => sign('$', '#2fae55', '#ffffff', 1.05));
		this.you = sign('YOU', '#ffd23f', '#1d2550', 0.8);
		this.drop = sign('DROP CASH', '#2fae55', '#ffffff', 1.05);
		this.go = sign('GET IN', '#ffd23f', '#1d2550', 1.05);
		this.park = sign('PARK HERE', '#ffd23f', '#1d2550', 1.7);
		this.halo = ring(0.95, 0.2, 0xffd23f);
		this.zone = ring(3.4, 0.28, 0x4fd675);
		this.guard = ring(3.4, 0.13, 0xff5a4d);
		const arrow = new THREE.Shape([[-0.42, -0.28], [0, 0.1], [0.42, -0.28], [0.42, 0.08], [0, 0.46], [-0.42, 0.08]].map((p) => new THREE.Vector2(...p)));
		this.trail = new THREE.InstancedMesh(new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: 0xff8a00, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, fog: false }), STEPS);
		this.trail.frustumCulled = false;
		this.trail.renderOrder = 4;
		this.all = [...this.cash, this.you, this.drop, this.go, this.park, this.halo, this.zone, this.guard, this.trail];
		scene.add(...this.all);
	}

	// Where to go next, in the station's own frame, going through the door if need be.
	_path(from, to) {
		const s = this.job.station, a = s.toLocal(from), b = s.toLocal(to);
		const mid = s.inside(a) === s.inside(b) ? [] : s.inside(a) ? [s.doorIn, s.doorOut] : [s.doorOut, s.doorIn];
		return [a, ...mid, b].map((p) => s.toWorld(p));
	}

	draw(dt) {
		this.time += dt;
		for (const o of this.all) o.visible = false;
		const j = this.job, t = this.time, bob = Math.sin(t * 4) * 0.14;
		if (j.phase === 'arrive') {
			this.park.visible = true;
			this.park.position.copy(j.pad.position).setY(4.6 + bob * 2);
			return;
		}
		if ((j.phase !== 'rob' && j.phase !== 'escape') || !j.onFoot) return;
		const me = j.my, car = j.car.group.position;
		this.you.visible = this.halo.visible = true;
		this.you.position.copy(me.pos).setY(3 + bob);
		this.halo.position.copy(me.pos).setY(0.17);
		if (me.cuffed) return;

		const loot = j.phase === 'rob' && !j.full && !j.leaving, load = me.hands.length;
		let goal = null;
		if (loot) j.spots.forEach((s, i) => {
			if (!s.stack.length) return;
			this.cash[i].visible = true;
			this.cash[i].position.copy(j.station.toWorld(s.at)).setY(s.y + 1.55 + bob);
			if (load < 3 && (!goal || s.stand.distanceTo(j.station.toLocal(me.pos)) < goal.d)) goal = { d: s.stand.distanceTo(j.station.toLocal(me.pos)), at: j.station.toWorld(s.stand) };
		});
		if (load >= 3 || !goal) goal = { at: car.clone().setY(0) };
		if (load || !loot) {
			const board = load ? this.drop : this.go;
			board.visible = this.zone.visible = true;
			board.position.copy(car).setY(3.7 + bob);
			this.zone.material.color.setHex(load ? 0x4fd675 : 0xffd23f);
			this.zone.position.copy(car).setY(0.1);
		}
		if (j.phase === 'rob' && !j.alarm) {
			this.guard.visible = true;
			const watched = j.people.some((p) => p.c.state === STATE.WALKING && p.pos.distanceTo(j.station.toWorld(j.station.clerk)) < 3.4);
			this.guard.material.color.setHex(watched ? 0x4fd675 : 0xff4d3d);
			this.guard.position.copy(j.station.toWorld(j.station.clerk)).setY(0.18);
		}

		// Marching arrows along the way there
		const path = this._path(me.pos, goal.at), legs = [];
		let total = 0;
		for (let i = 1; i < path.length; i++) { const d = path[i - 1].distanceTo(path[i]); legs.push(d); total += d; }
		if (total < 2.6) return;
		this.trail.visible = true;
		const m = new THREE.Matrix4(), gap = 1.15;
		for (let i = 0; i < STEPS; i++) {
			let d = 1.2 + ((t * 2.2) % gap) + i * gap, k = 0;
			if (d > total - 0.7) { this.trail.setMatrixAt(i, m.makeScale(0, 0, 0)); continue; }
			while (k < legs.length - 1 && d > legs[k]) d -= legs[k++];
			const a = path[k], b = path[k + 1], p = a.clone().lerp(b, d / (legs[k] || 1));
			m.makeRotationY(Math.atan2(b.x - a.x, b.z - a.z)).setPosition(p.x, 0.2, p.z);
			this.trail.setMatrixAt(i, m);
		}
		this.trail.instanceMatrix.needsUpdate = true;
	}
}
