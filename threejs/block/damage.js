import { bumperState, swingBumper } from './destruction.js';
import * as THREE from 'three';
import { RAPIER } from '../physics.js';
import { GROUP, interactionGroups } from '../groups.js';
import { emit, point } from './events.js';

// Only the three hero vehicles have detachable parts. Recycle the same meshes
// and remove their dynamic bodies when the street gets repaired.
export function detachableParts(scene, world) {
	const flying = [], dangling=new Map();
	function hit(car, impact, velocity) {
		const data = car.body80.userData;
		const seat = data.cabin.hit(impact);
		const door = seat !== undefined;
		if (door ? impact.deep < .35 : Math.abs(impact.at.z) < 2) return;
		const side = Math.sign(door ? impact.at.x : impact.at.z);
		const mesh = door ? data.doors[seat] : data.bumpers.get(side);
		if (mesh.parent !== car.body80) return;
		if(!door) {
			const old=dangling.get(mesh), next=bumperState(old,impact);
			if(next===old) return;
			if(next!=='lost') {
				next.car=car;
				dangling.set(mesh,next);
				emit('vehicle.rattle',{position:point(car.group.position)});
				return;
			}
			dangling.delete(mesh);
		}
		scene.attach(mesh);
		const { x, y, z } = mesh.position;
		const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z)
			.setRotation(mesh.quaternion).setLinvel(velocity.x * .6, 3, velocity.z * .6)
			.setAngvel({ x: 3 * side, y: impact.at.x * 6, z: 2 }).setCcdEnabled(true));
		// Door origins sit on the hinge. Offset the collider to the panel centre.
		const shape = door ? RAPIER.ColliderDesc.cuboid(.045,.245,.46).setTranslation(0,0,-.46)
			: RAPIER.ColliderDesc.cuboid(.92,.075,.1);
		world.createCollider(shape.setMass(door ? 22 : 12).setRestitution(.35)
			.setCollisionGroups(interactionGroups(GROUP.DEBRIS, GROUP.WORLD | GROUP.DEBRIS)), body);
		flying.push({ mesh, body, car });
		emit('vehicle.partLost', { part: door ? 'door' : 'bumper', position: point(mesh.position) });
	}
	function update(dt) {
		for(const [mesh,state] of dangling) {
			const angle=swingBumper(state,dt,state.car.horizontalSpeed());
			const pivot=.87*state.side;
			mesh.rotation.z=angle;
			mesh.position.copy(mesh.userData.home);
			mesh.position.x+=pivot*(Math.cos(angle)-1);
			mesh.position.y+=pivot*Math.sin(angle);
		}
		for (const { mesh, body } of flying) {
			mesh.position.copy(body.translation());
			mesh.quaternion.copy(body.rotation());
		}
	}
	function reset() {
		for(const mesh of dangling.keys()) {
			mesh.position.copy(mesh.userData.home);
			mesh.quaternion.identity();
		}
		dangling.clear();
		for (const { body, mesh, car } of flying) {
			world.removeRigidBody(body);
			car.body80.add(mesh);
			mesh.position.copy(mesh.userData.home);
			mesh.quaternion.identity();
			mesh.scale.setScalar(1);
		}
		flying.length = 0;
	}
	return { hit, update, reset };
}

// A small pool of soft grounding shadows. No additional shadow cameras.
export function contactShadows(scene) {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 64;
	const ctx = canvas.getContext('2d'), falloff = ctx.createRadialGradient(32,32,0,32,32,32);
	falloff.addColorStop(0,'#000b'); falloff.addColorStop(.45,'#0007'); falloff.addColorStop(1,'#0000');
	ctx.fillStyle = falloff; ctx.fillRect(0,0,64,64);
	const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry().rotateX(-Math.PI/2),
		new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }), 7);
	mesh.layers.set(1); mesh.frustumCulled = false; scene.add(mesh);
	const tmp = new THREE.Object3D();
	return (cars, crew, floor) => {
		mesh.count = 0;
		function place(p, yaw, w, d) {
			tmp.position.set(p.x, floor(p.x, p.z) + .029, p.z);
			tmp.rotation.y = yaw; tmp.scale.set(w, 1, d); tmp.updateMatrix();
			mesh.setMatrixAt(mesh.count++, tmp.matrix);
		}
		for (const car of cars) {
			const f = car.forward();
			place(car.group.position, Math.atan2(f.x,f.z), 3.4, 7);
		}
		for (const p of crew) place(p.pos, p.yaw, 1.5, 1.2);
		mesh.instanceMatrix.needsUpdate = true;
	};
}
