import test from 'node:test';
import assert from 'node:assert/strict';
import { Cabin, crossing, material, reaction, surfaces, witness } from './chaos.js';

const nose = {x:0,z:1}, stopped = {x:0,z:0};

test('braking pitches riders forward, with a tighter driver belt and bounded recovery', () => {
	for (const hz of [30,60,120]) {
		const cabin = new Cabin(4);
		cabin.step(1/hz,{x:0,z:10},nose);
		for (let i=0;i<hz/10;i++) cabin.step(1/hz,stopped,nose);
		assert.ok(cabin.seats[0].z > 0 && cabin.seats[0].z < cabin.seats[3].z);
		for (let i=0;i<hz*3;i++) cabin.step(1/hz,stopped,nose);
		assert.ok(cabin.seats.every(s=>Math.abs(s.z)<.001));
	}
});

test('rotation alone adds no fictitious sideways shove', () => {
	const cabin = new Cabin(2), v = {x:5,z:8};
	cabin.step(1/60,v,nose);
	cabin.step(1/60,v,{x:1,z:0});
	assert.equal(cabin.seats[0].x,0);
});

test('side impacts loosen one hinge, repair clears motion and preserves seat ownership', () => {
	const cabin = new Cabin(4);
	cabin.seats[2].occupied = false;
	cabin.hit({at:{x:-1,z:0},deep:.3});
	cabin.step(1/60,stopped,nose);
	assert.ok(cabin.seats[1].angle>0);
	assert.equal(cabin.seats[0].angle,0);
	assert.ok(cabin.bent[1]>0);
	cabin.reset();
	assert.ok(cabin.bent.every(x=>!x));
	assert.ok(cabin.seats.every(s=>!s.loose && !s.angle));
	assert.equal(cabin.seats[2].occupied,false);
});

test('street reactions trigger once above material threshold or when tipped over', () => {
	for (const [kind,reason] of Object.entries({market:'fruit',cart:'roll',bin:'trash',hydrant:'jet',scaffold:'collapse',patio:'collapse',paper:'glass'})) {
		const p = {kind,up:1};
		assert.equal(reaction(p,.1),undefined);
		assert.equal(reaction(p,surfaces[material(kind)][2]),reason);
		p.up = .5;
		assert.equal(reaction(p,0),reason);
		p.spent = true;
		assert.equal(reaction(p,20),undefined);
	}
});

test('immediate danger overrides filming and distant onlookers keep walking', () => {
	assert.equal(witness(2,true,.8),'scatter');
	assert.equal(witness(8,true,.8),'film');
	assert.equal(witness(8,false,.8),'inspect');
	assert.equal(witness(18,true,.8),undefined);
});

test('officers only collide when closing fast', () => {
	const a = {pos:{x:1,z:0},vel:{x:5,z:0}}, b = {pos:{x:2,z:0},vel:{x:5,z:0}};
	assert.equal(crossing(a,b),false);
	b.vel.x = -5;
	assert.equal(crossing(a,b),true);
	b.pos.x = 0;
	assert.equal(crossing(a,b),false);
});

test('a jogging officer can bowl over a shopper without tripping a partner',()=>{
	const officer={pos:{x:0,z:0},vel:{x:4.3,z:0}};
	const shopper={pos:{x:.7,z:0},vel:{x:0,z:0}};
	assert.ok(crossing(officer,shopper,1.5));
	assert.ok(!crossing(officer,shopper));
	shopper.pos.x=-.7;
	assert.ok(!crossing(officer,shopper,1.5));
});
