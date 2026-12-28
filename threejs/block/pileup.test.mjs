import test from 'node:test';
import assert from 'node:assert/strict';
import { bumperState, swingBumper } from './destruction.js';
import { splitPatrol, regroupCommand, rushEntrance } from './patrol.js';
import { reaction, Ignitions, shove } from './chaos.js';

test('bumper pivots on the surviving bolt, ignores chatter and breaks on another hit',()=>{
	for(const hz of [30,60,120]) for(const x of [-1,1]) {
		const hit={deep:.2,at:{x}};
		assert.equal(bumperState(undefined,{...hit,deep:.1}),undefined);
		assert.equal(bumperState(undefined,{...hit,deep:.35}),'lost');
		const dangling=bumperState(undefined,hit);
		assert.equal(bumperState(dangling,hit),dangling);
		for(let i=0;i<2*hz;i++) {
			const roll=swingBumper(dangling,1/hz,18);
			assert.ok(-x*roll>0 && Math.abs(roll)<.52);
		}
		assert.equal(bumperState(dangling,hit),'lost');
	}
});

test('a failed block staggers the cruisers, then releases both',()=>{
	const a={blockTime:1}, b={};
	assert.equal(splitPatrol(a,b),a);
	assert.equal(a.blockTime,0);
	assert.ok(regroupCommand(a,.1).handbrake);
	assert.ok(regroupCommand(b,.1).down);
	assert.ok(regroupCommand(a,.75).up);
	for(const u of [a,b]) assert.equal(regroupCommand(u,2),undefined);
	assert.equal(splitPatrol(a,b),null);
	assert.ok(regroupCommand(a,.1).down);
	assert.ok(regroupCommand(b,.1).handbrake);
});

test('only a straight fast approach to an intact entrance with the player behind it qualifies',()=>{
	const door={kind:'shutter',x:-3,z:5};
	const rush=(x,speed=12)=>rushEntrance({x:1,z:5},{x,z:5},{x:-1,z:0},speed,[door]);
	assert.ok(rush(-8));
	assert.ok(!rush(-1) && !rush(-8,4));
	door.kind='wall';
	assert.ok(!rush(-8));
	door.kind='window'; door.damage=1;
	assert.ok(!rush(-8));
});

test('blasts chain once per pump and reset cancels a delayed ignition',()=>{
	const q=new Ignitions(), a={kind:'pump',up:1}, b={...a}, log=[];
	assert.equal(reaction(a,2),undefined);
	assert.equal(reaction(a,5),'ignite');
	const fire=p=>{log.push(p);q.arm(b,.32);};
	q.arm(a,.18);
	assert.ok(!q.arm(a,.01));
	q.step(.1,fire); assert.equal(log.length,0);
	q.step(.08,fire); assert.equal(log.length,1);
	q.step(.31,fire); assert.equal(log.length,1);
	q.step(.01,fire); q.step(2,fire);
	assert.deepEqual(log,[a,b]);
	assert.equal(reaction(b,30),undefined);
	q.arm({},.2); q.reset(); q.step(1,fire);
	assert.equal(log.length,2);
});

test('blast is radial and bounded, with finite lift at the origin',()=>{
	const p={x:0,z:0};
	assert.deepEqual(shove(p,p,6,10),{x:0,y:5.5,z:0});
	assert.equal(shove(p,{x:-3,z:0},6,10).x,-5);
	assert.equal(shove(p,{x:0,z:6},6,10),undefined);
});
