import * as THREE from 'three';
import {batch} from './store.js';
import {checkpoint,onSpikes} from './spree.js';
import {emit} from './events.js';
import {beamM,helicopter,spotM,swat} from './units.js';

export function response(scene,fixed,near,car,say) {
	function group() {
		const g=new THREE.Group();
		scene.add(g);g.visible=false;
		return g;
	}
	const strip=group(),van=group(),air=group();
	const black=0x111824,white=0xe4eae3;
	const spike=batch(strip);
	spike.box(0,.055,0,7,.1,.45,black);
	for(let i=-13;i<=13;i++) {
		spike.box(i*.25,.16,0,.075,.26,.07,white);
		if(i%2) spike.box(i*.25,.11,0,.22,.02,.42,0xffae24);
	}
	spike.finish();
	const {flash}=swat(van),{rotor,tail,lights}=helicopter(air);
	const beam=new THREE.Mesh(new THREE.ConeGeometry(3.8,1,48,8,true),beamM());
	const spot=new THREE.Mesh(new THREE.CircleGeometry(3.8,48),spotM());
	spot.rotation.x=-Math.PI/2;scene.add(beam,spot);
	const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3();
	const barrier=fixed(0,-40,0,6.2,2.5,2.5);
	barrier.setEnabled(false);
	const bounds=new THREE.Box3(),ahead=new THREE.Vector3(0,0,1),was=new THREE.Vector3(),drift=new THREE.Vector3(),lens=new THREE.Vector3();
	let post,age,clock=0;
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
			ahead.copy(car.forward());air.position.copy(car.group.position).addScaledVector(ahead,26).setY(19);was.copy(air.position);drift.set(0,0,0);
		}
		emit('police.deployed',{level});
	}
	function update(dt) {
		if(!post) return;
		clock+=dt;flash.forEach((m,i)=>m.material.color.setHex(m.userData.hex).multiplyScalar(Math.sin(clock*13+i*Math.PI)>0?3.4:.25));
		const p=car.group.position;
		if(strip.visible && car.horizontalSpeed()>1 && onSpikes(p,post)) {
			strip.visible=false;
			if(car.spikeproof) { say('SPIKES? WHAT SPIKES'); return; }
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
		// Out in front and off to one side, swinging across, where you can see it and it isn't sat between you and the car
		tail.rotation.x+=dt*41;const blink=(age*1.3)%1<.12;lights[2].visible=lights[3].visible=blink;
		const f=car.forward();ahead.lerp(f,1-Math.exp(-dt*1.1)).setY(0);if(ahead.lengthSq()<.01) ahead.copy(f);ahead.normalize();
		const away=9.5+1.5*Math.sin(age*.4),across=7.5*Math.sin(age*.5+1.2);
		axis.set(p.x+ahead.x*away+ahead.z*across,9.6+.7*Math.sin(age*1.1),p.z+ahead.z*away-ahead.x*across);
		air.position.lerp(axis,1-Math.exp(-dt*2.2));
		// It tips the way it's going, and keeps its nose on you
		if(dt>0) drift.lerp(axis.subVectors(air.position,was).divideScalar(dt),1-Math.exp(-dt*3));was.copy(air.position);
		const yaw=Math.atan2(p.x-air.position.x,p.z-air.position.z),c=Math.cos(yaw),n=Math.sin(yaw);
		air.rotation.set(THREE.MathUtils.clamp((drift.x*n+drift.z*c)*.018,-.3,.3)+.10,yaw,THREE.MathUtils.clamp(-(drift.x*c-drift.z*n)*.018,-.3,.3),'YXZ');
		spot.position.set(p.x,.22,p.z);
		// From the lamp under its belly
		lens.set(.55,-1.1,.95).applyEuler(air.rotation).add(air.position);axis.subVectors(lens,spot.position);
		beam.position.lerpVectors(lens,spot.position,.5);
		beam.scale.y=axis.length();
		beam.quaternion.setFromUnitVectors(up,axis.normalize());
	}
	clear();
	return {clear,deploy,update,rotor,strip,van,air,beam,spot};
}
