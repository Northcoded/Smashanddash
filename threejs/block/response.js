import * as THREE from 'three';
import {batch} from './store.js';
import {checkpoint,onSpikes} from './spree.js';
import {emit} from './events.js';

export function response(scene,fixed,near,car,say) {
	function group() {
		const g=new THREE.Group();
		scene.add(g);g.visible=false;
		return g;
	}
	const strip=group(),van=group(),air=group();
	const black=0x111824,steel=0x324558,white=0xe4eae3;
	const spike=batch(strip),truck=batch(van),heli=batch(air);
	spike.box(0,.055,0,7,.1,.45,black);
	for(let i=-13;i<=13;i++) {
		spike.box(i*.25,.16,0,.075,.26,.07,white);
		if(i%2) spike.box(i*.25,.11,0,.22,.02,.42,0xffae24);
	}
	spike.finish();
	truck.box(0,1.38,0,6,1.95,2.4,black);
	truck.box(-2,1.83,0,1.7,.7,2.43,steel);
	truck.box(0,.9,0,6.1,.15,2.47,white);
	for(const s of [-1,1]) {
		truck.box(1.8*s,.5,0,.95,.95,2.48,0x090b10);
		truck.box(.5*s,2.42,0,1,.2,.45,s>0?0xe32524:0x2866ff);
	}
	const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;
	const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.font='900 55px Arial';ctx.fillText('S.W.A.T.',8,52);
	const label=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true});
	for(const s of [-1,1]) {
		const m=new THREE.Mesh(new THREE.PlaneGeometry(2.9,.72),label);
		m.position.set(.83,1.7,1.22*s);m.rotation.y=s>0?0:Math.PI;van.add(m);
	}
	truck.finish();
	heli.box(0,0,0,1.75,1.45,3,black);
	heli.box(0,.1,1.2,1.8,.9,1.25,steel);
	heli.box(0,.23,-3,.4,.42,3.8,white);
	heli.box(0,.6,-4.75,.15,1.6,.6,black);
	for(const s of [-1,1]) {
		heli.box(.88*s,-1,0,.12,.12,3.6,black);
		heli.box(.8*s,-.8,0,.12,.5,.12,black);
	}
	heli.finish();
	const rotor=new THREE.Group(),blades=batch(rotor);
	air.add(rotor);rotor.position.y=1;
	blades.box(0,0,0,10,.07,.19,black);blades.box(0,0,0,.19,.07,10,black);blades.finish();
	const beam=new THREE.Mesh(new THREE.ConeGeometry(3.8,1,24,1,true),
		new THREE.MeshBasicMaterial({color:0xfff3b9,transparent:true,opacity:.12,depthWrite:false}));
	const spot=new THREE.Mesh(new THREE.CircleGeometry(3.8,32),beam.material);
	spot.rotation.x=-Math.PI/2;scene.add(beam,spot);
	const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3();
	const barrier=fixed(0,-40,0,6.2,2.5,2.5);
	barrier.setEnabled(false);
	const bounds=new THREE.Box3();
	let post,age;
	function clear() {
		strip.visible=van.visible=air.visible=beam.visible=spot.visible=false;
		barrier.setEnabled(false);
		const i=near.indexOf(bounds);
		if(i>=0) near.splice(i,1);
		post=null;
	}
	function deploy(level,drop) {
		clear();
		if(level<2) return;
		post=checkpoint(drop);age=0;
		strip.visible=true;
		strip.position.set(post.strip.x,0,post.strip.z);
		van.rotation.y=strip.rotation.y=post.avenue?0:Math.PI/2;
		if(level>=3) {
			van.visible=true;
			van.position.set(post.van.x,0,post.van.z);
			barrier.setTranslation({x:post.van.x,y:1.25,z:post.van.z});
			barrier.setRotation(van.quaternion);
			barrier.setEnabled(true);
			bounds.setFromObject(van);near.push(bounds);
		}
		if(level>=4) {
			air.visible=beam.visible=spot.visible=true;
			air.position.copy(car.group.position).add(new THREE.Vector3(6,11,-5));
		}
		emit('police.deployed',{level});
	}
	function update(dt) {
		if(!post) return;
		const p=car.group.position;
		if(strip.visible && car.horizontalSpeed()>1 && onSpikes(p,post)) {
			strip.visible=false;
			const v=car.body.linvel();
			car.body.setLinvel({x:v.x*.51,y:v.y,z:v.z*.51},true);
			Object.assign(car.damage,{wheel:.88,side:1,front:true});
			car.loose=1;
			say('SPIKES! RIGHT FRONT BLOWN',true);
			emit('police.spikes',{});
		}
		if(!air.visible) return;
		age+=dt;
		rotor.rotation.y+=dt*29;
		axis.set(p.x+7*Math.cos(age*.55),11+Math.sin(age),p.z+7*Math.sin(age*.55));
		air.position.lerp(axis,1-Math.exp(-dt*2.7));
		air.rotation.y=Math.atan2(p.x-air.position.x,p.z-air.position.z);
		spot.position.set(p.x,.22,p.z);
		axis.subVectors(air.position,spot.position);
		beam.position.lerpVectors(air.position,spot.position,.5);
		beam.scale.y=axis.length();
		beam.quaternion.setFromUnitVectors(up,axis.normalize());
	}
	clear();
	return {clear,deploy,update,rotor,strip,van,air,beam,spot};
}
