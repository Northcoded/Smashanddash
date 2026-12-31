import { bumperState, swingBumper } from './destruction.js';
import * as THREE from 'three';
import { RAPIER } from '../physics.js';
import { GROUP, interactionGroups } from '../groups.js';
import { emit, point } from './events.js';
import { Assembly, flap } from './assembly.js';

// Only the three hero vehicles have detachable parts. Recycle the same meshes
// and remove their dynamic bodies when the street gets repaired.
export function detachableParts(scene, world) {
	const flying = [], dangling=new Map(), loose=new Map(), knocked=new Set(), V=new THREE.Vector3(), box=new THREE.Box3();
	const whole = car => car.whole ??= new Assembly([...Object.keys(car.body80.userData.panels??{}),...['front','back'].flatMap(e=>['left','right'].map(s=>`wheel-${e}-${s}`))]);
	const wheelOf = (car,name) => car.body80.userData.wheels[[1,0,3,2][['wheel-front-left','wheel-front-right','wheel-back-left','wheel-back-right'].indexOf(name)]];
	// Panels hinge along their edge nearest the cabin
	function hinge(car,name) {
		const p=car.body80.userData.panels[name];
		box.setFromBufferAttribute(p.geometry.attributes.position);
		return name==='trunk' ? {y:box.max.y-.03,z:box.max.z,way:1} : name==='hood' ? {y:box.max.y-.03,z:box.min.z,way:-1} : {y:box.min.y,z:box.min.z,way:-1};
	}
	// It's off. Panels keep their place on the car as their origin, so the collider goes where the metal is
	function shed(car,name,velocity) {
		const spec=car.whole.specs[name], [along,up,spin]=spec.fly, f=car.forward(), wheel=name.startsWith('wheel');
		let mesh, shape;
		if(wheel) {
			const from=wheelOf(car,name);
			from.updateWorldMatrix(true,false);
			mesh=spares(car)[car.body80.userData.wheels.indexOf(from)];
			from.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale);
			mesh.visible=true;
			from.visible=false;
			scene.add(mesh);
			shape=RAPIER.ColliderDesc.roundCylinder(.10,.32,.02).setRotation({x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2}).setRestitution(.55).setFriction(.7);
		} else {
			mesh=car.body80.userData.panels[name];
			loose.delete(mesh);
			mesh.geometry.computeBoundingBox();
			box.copy(mesh.geometry.boundingBox);
			const c=box.getCenter(new THREE.Vector3()), s=box.getSize(new THREE.Vector3());
			scene.attach(mesh);
			shape=RAPIER.ColliderDesc.cuboid(s.x*.46,Math.max(.03,s.y*.3),s.z*.46).setTranslation(c.x,c.y,c.z).setRestitution(.3).setFriction(.5);
		}
		const side=/left/.test(name)?1:-1, right={x:-f.z,z:f.x};
		const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(mesh.position.x,mesh.position.y,mesh.position.z).setRotation(mesh.quaternion)
			.setLinvel(velocity.x*(wheel?1.05:.62)+f.x*along*6-(wheel?right.x*side*3.4:0),up,velocity.z*(wheel?1.05:.62)+f.z*along*6-(wheel?right.z*side*3.4:0))
			.setAngvel(wheel?{x:right.x*-24,y:0,z:right.z*-24}:{x:right.x*spin,y:(Math.random()-.5)*5,z:right.z*spin}).setAngularDamping(wheel?.12:.5).setCcdEnabled(true));
		world.createCollider(shape.setMass(spec.mass).setCollisionGroups(interactionGroups(GROUP.DEBRIS,GROUP.WORLD|GROUP.DEBRIS)),body);
		flying.push({mesh,body,car,spare:wheel,panel:!wheel});
		emit('vehicle.partLost',{part:wheel?'wheel':name,position:point(mesh.getWorldPosition(V))});
	}
	function hit(car, impact, velocity) {
		const data = car.body80.userData;
		knocked.add(car);
		for(const {name,state} of whole(car).hit(impact)) {
			if(state==='gone') shed(car,name,velocity);
			else { loose.set(data.panels[name],{car,name,t:Math.random()*9,...hinge(car,name)}); emit('vehicle.rattle',{position:point(car.group.position)}); }
		}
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
		const shape = door ? RAPIER.ColliderDesc.cuboid(.045,.245,mesh.userData.half??.46).setTranslation(0,0,-(mesh.userData.half??.46))
			: RAPIER.ColliderDesc.cuboid(.92,.075,.1);
		world.createCollider(shape.setMass(door ? 22 : 12).setRestitution(.35)
			.setCollisionGroups(interactionGroups(GROUP.DEBRIS, GROUP.WORLD | GROUP.DEBRIS)), body);
		flying.push({ mesh, body, car });
		emit('vehicle.partLost', { part: door ? 'door' : 'bumper', position: point(mesh.position) });
	}
	function update(dt) {
		for(const [mesh,s] of loose) {
			s.t+=dt;
			const speed=s.car.horizontalSpeed(), a=flap(s.t,speed)*(s.name==='roof'?.35:1)*s.way;
			mesh.rotation.x=a;
			// Turn about the hinge, not the middle of the car
			mesh.position.set(0,s.y-(s.y*Math.cos(a)-s.z*Math.sin(a)),s.z-(s.y*Math.sin(a)+s.z*Math.cos(a)));
			if(s.car.whole.blow(speed,dt)===s.name) shed(s.car,s.name,s.car.body.linvel());
		}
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
		for(const [mesh,{car}] of loose) { mesh.position.set(0,0,0); mesh.quaternion.identity(); }
		loose.clear();
		for (const { body, mesh, car, spare, panel } of flying) {
			world.removeRigidBody(body);
			if(spare) { mesh.visible=false; continue; }
			if(panel) { car.body80.add(mesh); mesh.position.set(0,0,0); mesh.quaternion.identity(); mesh.scale.setScalar(1); continue; }
			car.body80.add(mesh);
			mesh.position.copy(mesh.userData.home);
			mesh.quaternion.identity();
			mesh.scale.setScalar(1);
		}
		flying.length = 0;
		for(const car of knocked) {
			car.whole.mend();
			for(const w of car.body80.userData.wheels) w.visible=true;
		}
		knocked.clear();
	}
	return { hit, update, reset };
}

// The wheels that roll away. Made up front and kept out of sight, so replays can show them too
export const spares = car => car.body80.userData.spares ??= car.body80.userData.wheels.map(w=>{
	const mesh=w.clone(true);
	mesh.visible=false;
	return mesh;
});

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
