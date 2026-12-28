import test from 'node:test';
import assert from 'node:assert/strict';
import { contactHit, impact, resolve, restore, materials, paneFor, mechanicalDamage } from './destruction.js';
import { fixtures, MID } from './layout.js';

const item = (kind='brick')=>({
	kind,axis:'x',x:0,z:0,damage:0,
	part:{visible:true}, cracks:{visible:false},
	box:{distanceToPoint:p=>Math.abs(p.x)},
	collider:{enabled:true,setEnabled(value){this.enabled=value;}}
});
const car={group:{position:{x:2,z:0}}};
const world=n=>({contactPair(a,b,fn){fn({numSolverContacts:()=>n});}});
test('a real contact and incoming velocity are required',()=>{
	const wall=item();
	assert.equal(contactHit(wall,car,world(0),{x:-24,z:0}),null);
	assert.equal(contactHit(wall,car,world(1),{x:-1,z:25}),null);
	assert.equal(contactHit(wall,car,world(1),{x:20,z:0}),null);
	assert.equal(contactHit(wall,car,world(1),{x:-11,z:0}).broken,true);
});
test('partial damage persists, break disables Rapier and routing once, reset is idempotent',()=>{
	const wall=item(), fixed={}, walls=[fixed,wall.box];
	for (const broken of [false,true]) {
		const hit=contactHit(wall,car,world(1),{x:-7.5,z:0});
		assert.equal(hit.broken,broken);
		resolve(wall,hit,walls);
		assert.equal(wall.part.visible,!broken);
		assert.equal(wall.cracks.visible,!broken);
		assert.equal(wall.collider.enabled,!broken);
		assert.equal(walls.includes(wall.box),!broken);
	}
	assert.equal(contactHit(wall,car,world(1),{x:-22,z:0}),null);
	for (let i=0;i<10;i++) restore([wall],walls);
	assert.deepEqual(walls,[fixed,wall.box]);
	assert.equal(wall.damage,0);assert.equal(wall.cracks.visible,false);
	assert.ok(wall.collider.enabled && wall.part.visible);
});
test('opposite directions, material resistance and tangential momentum',()=>{
	for(const kind of Object.keys(materials)) for(const sign of [-1,1]) {
		const wall=item(kind), speed=materials[kind].threshold;
		const hit=impact(wall,{x:sign*speed,z:3,y:.3},{x:-sign*2});
		assert.equal(hit.broken,true);
		assert.deepEqual(hit.velocity,{x:sign*speed*materials[kind].retain,z:3,y:.3});
	}
	assert.ok(materials.brick.retain<materials.window.retain);
});
test('a straight 1.76 m wide coupe fits through either shop lane once breached',()=>{
	for(const sign of [-1,1]) {
		const path=fixtures.filter(([x,z,w,d])=> Math.abs(z-(MID+sign*4.6))<d/2+.88);
		assert.deepEqual(path.map(p=>p[5]).sort(),['brick','shutter','window']);
		const exit=path.sort((a,b)=>a[0]-b[0]).reduceRight((speed,part)=>{
			const mat=materials[part[5]];
			assert.ok(speed>=mat.threshold);
			return speed*mat.retain;
		},21);
		assert.ok(exit>7);
	}
});
test('pane and mechanical response follow local impact, saturate and ignore taps',()=>{
	const damage={};
	for(const [x,z,pane,zone] of [[0,2.4,'front','radiator'],[0,-2.4,'rear','exhaust'],[-.9,0,'left','wheel'],[.9,1,'right','wheel']]){
		const at={x,z};
		assert.equal(paneFor({at,speed:4}),null);
		assert.equal(mechanicalDamage(damage,{at,speed:4}),undefined);
		assert.equal(paneFor({at,speed:14}),pane);
		assert.equal(mechanicalDamage(damage,{at,speed:25}),zone);
		assert.equal(damage[zone],1);
	}
});
