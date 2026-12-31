import * as THREE from 'three';
import { Cabin } from './chaos.js';

// Hinged outer skins over the existing dentable shell. All motion is local
// to the model so even a fully open door cannot snag a steering collider.
export function rig(g, mesh, paint, trim, wheels, made) {
	const data = g.userData, { from, place } = mesh.geometry.userData;
	const people = mesh.userData.people, P = mesh.geometry.attributes.position, rest = P.array.slice();
	const cabin = data.cabin = new Cabin(place.length);
	const doors = data.doors = made ?? place.map(([x,,z], i) => {
		const hinge = new THREE.Group();
		hinge.position.set(Math.sign(x)*.916, .69, z + (i < 2 ? .94 : .86));
		// The paint goes by where things are on the car, so the panel has to know. Otherwise it's painted like the inside
		const on = hinge.position;
		const panel = new THREE.Mesh(new THREE.BoxGeometry(.045,.49,.92).translate(on.x,on.y,on.z-.46), paint);
		panel.position.copy(on).negate();
		const handle = new THREE.Mesh(new THREE.BoxGeometry(.035,.036,.18), trim);
		handle.position.set(Math.sign(x)*.034,.11,-.75);
		hinge.add(panel, handle);
		hinge.userData.home = hinge.position.clone();
		g.add(hinge);
		return hinge;
	});
	const weight = new Float32Array(P.count);
	if (!people) for (const [i,[,,z]] of place.entries()) {
		for (let j=from[i]; j<from[i+1]; j++) {
			const k = THREE.MathUtils.smoothstep(P.getY(j), place[i][1]-.57, place[i][1]-.12);
			weight[j] = k * (i ? 1 : 1-THREE.MathUtils.smoothstep(P.getZ(j)-z,.2,.48));
		}
	}
	const last = place.map(()=>new THREE.Vector3());
	function pose(i, s = cabin.seats[i]) {
		last[i].copy(s);
		if (people) { people[i].visible = s.occupied; people[i].userData.sway.value.copy(s); return; }
		for (let j=from[i]; j<from[i+1]; j++) {
			const k = j*3, w = weight[j];
			if (!s.occupied) P.setXYZ(j, 0,.5,0);
			else {
				P.array[k] = rest[k]+s.x*w;
				P.array[k+1] = rest[k+1]+s.y*w;
				P.array[k+2] = rest[k+2]+s.z*w;
			}
		}
		P.needsUpdate = true;
	}
	data.poseSeat = pose;
	data.seats = place;
	data.seat = (i, taken) => {
		const s = cabin.seats[i];
		s.occupied = taken;
		if (!taken) s.open = .48;
		pose(i);
	};
	data.ride = (dt, v, f, present = true) => {
		cabin.step(dt,v,f);
		for (const [i,s] of cabin.seats.entries()) {
			if (doors[i].parent === g) doors[i].rotation.y = (i%2 ? 1 : -1)*s.angle;
			if (present && s.occupied && last[i].distanceToSquared(s) > 1e-6) pose(i);
		}
		for (const [i,w] of wheels.entries()) w.rotation.z = Math.sin(w.rotation.x)*cabin.bent[i^1];
	};
	const repair = data.repair;
	data.repair = () => {
		repair();
		cabin.reset();
		for (const [i,d] of doors.entries()) { d.rotation.y = 0; pose(i); }
		for (const w of wheels) w.rotation.z = 0;
	};
}
