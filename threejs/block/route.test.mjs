import test from 'node:test';
import assert from 'node:assert/strict';
import { bend, project, Route, soon } from './route.js';
import { jobs } from './spree.js';

const N={x:0,z:-1}, S={x:0,z:1}, E={x:1,z:0}, W={x:-1,z:0};
test('knows the turn from the far end of the street',()=>{
	// Up the east side heading north, going to the bank on the north street
	const r=new Route().plan({x:38,z:40},N,{x:.5,z:-59});
	assert.equal(r.turn,'left');
	assert.equal(Math.round(r.distance),92);
	assert.deepEqual([r.corner.x,r.corner.z],[38,-52]);
	// Same place, coming the other way round
	assert.equal(new Route().plan({x:-38,z:0},N,{x:.5,z:-59}).turn,'right');
});
test('says nothing about turning on the last stretch',()=>{
	const r=new Route().plan({x:20,z:-52},W,{x:-20,z:-52});
	assert.equal(r.turn,null);
	assert.equal(r.distance,40);
});
test('moves on to the next turn as soon as you are round this one',()=>{
	const route=new Route(), to={x:.5,z:59};
	const a=route.plan({x:38,z:-30},N,{x:-38,z:-20});
	assert.equal(a.turn,'left');
	const b=route.plan({x:34,z:-52},W,{x:-38,z:-20});
	assert.equal(b.turn,'left');
	assert.deepEqual([b.corner.x,b.corner.z],[-38,-52]);
	assert.equal(new Route().plan({x:38,z:44},S,to).turn,'right');
});
test('tells you to turn round only when that is shorter, and does not dither',()=>{
	assert.equal(new Route().plan({x:38,z:0},S,{x:38,z:-40}).turn,'around');
	// Straight across the block, both ways are the same length. Pick one and stick to it
	const r=new Route(), picks=new Set();
	for(let i=0;i<20;i++) picks.add(r.plan({x:38,z:(i%2-.5)*8},N,{x:-38,z:0}).turn);
	assert.equal(picks.size,1);
});
test('every job can be reached from every other, one turn at a time',()=>{
	for(const from of jobs) for(const to of jobs) if(from!==to) {
		const route=new Route(), p={...from.curb}; let f=E, turns=0, last=1e9;
		const first=route.plan(p,f,to.curb);
		assert.ok(!first.lost);
		for(let i=0;i<8;i++) {
			const r=route.plan(p,f,to.curb);
			if(!r.turn) break;
			if(r.turn==='around') { f={x:-f.x,z:-f.z}; continue; }
			f=r.out; p.x=r.corner.x+f.x*12; p.z=r.corner.z+f.z*12; turns++;
			assert.ok(r.total<last+1); last=r.total;
		}
		assert.ok(turns<=2,`${from.id} to ${to.id}: ${turns} turns`);
		assert.equal(route.plan(p,f,to.curb).turn,null);
	}
});
test('warns in time to brake, earlier the faster you go',()=>{
	assert.ok(soon(50,17) && !soon(50,10) && soon(20,4));
});
test('the arrows on the road go in one way and out the other',()=>{
	const r=new Route().plan({x:38,z:0},N,{x:.5,z:-59}), a=bend(r);
	assert.ok(Math.abs(Math.sin(a[0].yaw-Math.atan2(0,-1)))<1e-6);
	assert.ok(Math.abs(Math.sin(a.at(-1).yaw-Math.atan2(-1,0)))<1e-6);
	assert.ok(a[0].x>38 && a.at(-1).z<-52);
});
test('finds the road from anywhere near it',()=>{
	assert.ok(project({x:30,z:1.75}).off<9);
	assert.equal(project({x:0,z:0}).off,38);
});
