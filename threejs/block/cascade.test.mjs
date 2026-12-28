import test from 'node:test';
import assert from 'node:assert/strict';
import { Spans } from './spans.js';
import { contactHit, restore } from './destruction.js';
import { events } from './events.js';
import { obstructed, queued } from './paths.js';
import { react, wardrobe } from './personality.js';

const box={min:{x:-1,y:0,z:-1},max:{x:1,y:2,z:1},distanceToPoint:()=>1};
test('paths include edges and respect height, width and removed obstacles',()=>{
	const a={x:-3,z:1}, b={x:3,z:1};
	assert.ok(obstructed([box],a,b,1,1,0));
	assert.ok(!obstructed([box],a,b,3,3,0));
	assert.ok(obstructed([box],a,b,3,0,0));
	assert.ok(!obstructed([box],a,b,1,1,-.1));
	assert.ok(!obstructed([],a,b,1,1,0));
	assert.ok(obstructed([box],a,a,2,2,2));
	assert.ok(!queued(a,[a,b],-1,0));
	assert.ok(queued(a,[a,b],1,0));
	assert.ok(!queued(a,[a,{x:0,z:4}],1,0));
});

test('side impacts break posts, vertical contacts and scrapes do not',()=>{
	const post={box,x:0,z:0,axis:'x',kind:'post'};
	const car={group:{position:{x:.5,z:2}}};
	const world=normal=>({contactPair(a,b,fn){fn({numSolverContacts:()=>1,normal:()=>normal});}});
	const v={x:0,y:0,z:-14};
	assert.equal(contactHit(post,car,world({x:0,y:0,z:-1}),v).broken,true);
	assert.equal(contactHit(post,car,world({x:1,y:0,z:0}),v),null);
	assert.equal(contactHit(post,car,world({x:0,y:1,z:0}),v),null);
});

test('shared bearing cascades once, opens routing and resets pending work',()=>{
	const spans=new Spans('test'), left={}, middle={}, right={}, walls=[box];
	const door={box,part:{visible:true},collider:{setEnabled(v){this.enabled=v;}}};
	const debris=[], log=[], chaos={scatter(...args){debris.push(args);}};
	const record=e=>log.push(e.detail.actor);
	events.addEventListener('building.collapse',record);
	try {
		spans.add({visible:true},[left,middle],{x:2,z:3},.16,door);
		spans.add({visible:true},[right,middle],{x:2,z:5},.36);
		spans.breakSupport(door,'getaway');
		spans.step(1,walls,chaos);
		assert.deepEqual(log,[]);
		spans.breakSupport(left,'police');
		spans.breakSupport(middle,'getaway');
		spans.step(.17,walls,chaos);
		assert.equal(door.collider.enabled,false);
		assert.deepEqual(walls,[]);
		assert.deepEqual(spans.parts.map(p=>p.visible),[false,true]);
		spans.step(.2,walls,chaos);
		spans.breakSupport(right,'police');
		spans.step(1,walls,chaos);
		assert.deepEqual(log,['police','getaway']);
		assert.equal(debris.length,5);
		restore([door],walls);
		spans.reset();
		spans.breakSupport(middle,'police');
		spans.reset();
		spans.step(1,walls,chaos);
		assert.equal(log.length,2);
		assert.ok(door.collider.enabled && spans.parts.every(p=>p.visible));
		assert.deepEqual(walls,[box]);
	} finally { events.removeEventListener('building.collapse',record); }
});

test('eight distinct reactions preserve the case hand and leave cuffs alone',()=>{
	const poses=new Set();
	for(const kind of ['crew','cop']) for(let i=0;i<4;i++) {
		assert.deepEqual(wardrobe(kind,i),wardrobe(kind,i));
		const p={mode:'up',w:{run:0},phase:0,cash:100,recoil:.8,sideStep:1,[kind==='crew'?'seat':'badge']:i};
		const q={arms:[[0,0,0,0],[0,0,0,0]],legs:[[0],[0]],headPitch:0,lean:0,twist:0,roll:0,sway:0};
		const initial=structuredClone(q);
		assert.deepEqual(react({...p,cuffed:true},q),initial);
		react(p,q);
		assert.ok(q.arms.flat().every(Number.isFinite));
		assert.equal(q.arms[0][0],0);
		poses.add(JSON.stringify(q));
	}
	assert.equal(poses.size,8);
});
