import test from 'node:test';
import assert from 'node:assert/strict';
import { bend, project, Route, soon, street } from './route.js';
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
test('comes in off the end of a road and still knows left from right',()=>{
	// Heading in from past the junction at the south-east corner, wanting the south street
	assert.equal(new Route().plan({x:38,z:78},N,{x:.5,z:59}).turn,'left');
	// Heading in from the east end of the south street, wanting the east avenue: a right turn going north
	assert.equal(new Route().plan({x:66,z:52},W,{x:30,z:1.75}).turn,'right');
	// Driving out of town
	assert.equal(new Route().plan({x:38,z:78},S,{x:.5,z:59}).turn,'around');
	// Straight over a junction isn't a turn
	assert.equal(new Route().plan({x:38,z:78},N,{x:30,z:1.75}).turn,null);
});
test('following it always gets there, from anywhere, facing any way',()=>{
	const goals=[...jobs.map(j=>j.curb),{x:-29.95,z:12},{x:29.95,z:-16},{x:6,z:43.95},{x:-9,z:-43.95},{x:46.05,z:20},{x:-46.05,z:-20}];
	for(const to of goals) for(const [x,z] of [[38,0],[-38,30],[10,52],[-20,-52],[38,80],[-38,-80],[66,52],[-66,-52],[38,52],[-38,-50]]) for(const g of [N,S,E,W]) {
		// Pointing along the road, that is. Side on to it, it just points
		const corner=Math.abs(x)===38 && Math.abs(z)>=50 && Math.abs(z)<=52, avenue=Math.abs(x)===38; if(!corner && avenue!==!!g.z) continue;
		const r=new Route(), p={x,z}; let f=g, seen='';
		for(let i=0;i<12;i++) {
			const q=r.plan(p,f,to); seen+=(q.turn??'ahead')+' '; if(!q.turn) break;
			if(q.turn==='around') { f={x:-f.x,z:-f.z}; continue; }
			// Do as it says, not as it means
			const k=q.turn==='right'?1:-1; f={x:-q.into.z*k,z:q.into.x*k}; p.x=q.corner.x+f.x*12; p.z=q.corner.z+f.z*12;
		}
		const dx=to.x-p.x, dz=to.z-p.z; assert.ok(!seen.match(/(\w+ ){9}/),seen); assert.ok((dx*f.x+dz*f.z)>-13 && Math.abs(dx*-f.z+dz*f.x)<10,`${x},${z} facing ${g.x},${g.z} to ${to.x},${to.z}: ${seen}`);
	}
});
test('names the streets',()=>{ assert.equal(street({x:30,z:1.75}),'PALM AVENUE'); assert.equal(street({x:-9,z:-43.95}),'NINTH STREET'); });
