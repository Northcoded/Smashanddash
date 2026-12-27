import test from 'node:test';
import assert from 'node:assert/strict';
import {driverFor, plan, pursuitSpeed, steerLoan, findLoan, releaseLoan} from './patrol.js';

test('partners rotate after a drop, never crossing units',()=>{
	assert.deepEqual([0,1].flatMap(drop=>[0,1].map(unit=>driverFor(unit,drop))),[0,3,1,2]);
	for(let i=0;i<12;i++) for(let unit=0;unit<2;unit++)
		assert.equal((driverFor(unit,i)^1),driverFor(unit,i+1));
});
test('four approach lines and Walt only blocks in front of a moving car',()=>{
	assert.deepEqual([0,1,2,3].map(id=>plan(id,11,14,1,-11).tactic),['pinch','cut','ram','intercept']);
	assert.equal(plan(3,10,10,2,10).tactic,'block');
	assert.equal(plan(3,10,0,2,10).tactic,'intercept');
	assert.ok(pursuitSpeed(0,20)>pursuitSpeed(3,20));
});
test('borrow nearest visible sleeping car, preserve vertical motion, release on reset',()=>{
	const parked=x=>({body:{translation:()=>({x,z:0}),isSleeping:()=>true}});
	const a=parked(2),b=parked(3),c=parked(4),d=parked(5);
	a.borrower=0;b.body.isSleeping=()=>false;
	const pool=[a,b,c,d],cop={pos:{distanceTo:p=>p.x}};
	assert.equal(findLoan(cop,pool,(_,p)=>p.x!==4),d);
	assert.equal(findLoan(cop,pool,()=>false),null);
	let velocity;
	steerLoan({...d.body,rotation:()=>({w:1,y:0}),linvel:()=>({x:0,y:-4,z:0}),
		setAngvel:w=>assert.ok(Math.abs(w.y)<=2),setLinvel:v=>velocity=v},{x:5,z:50},1/60);
	assert.equal(velocity.y,-4);assert.ok(velocity.z>0 && velocity.z<1);
	const u={loan:a,search:a};releaseLoan(u);
	assert.equal(findLoan(cop,pool,()=>true),a);assert.equal(u.loan,null);assert.equal(u.search,null);
});
