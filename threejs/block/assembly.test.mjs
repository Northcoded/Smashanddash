import test from 'node:test';
import assert from 'node:assert/strict';
import { Assembly, flap, PARTS } from './assembly.js';

const all=()=>new Assembly(Object.keys(PARTS)), front={at:{x:.1,z:2.4},deep:.3}, rear={at:{x:0,z:-2.4},deep:.3};
test('scratches do nothing, however many',()=>{
	const a=all();
	for(let i=0;i<200;i++) assert.deepEqual(a.hit({at:{x:0,z:2.4},deep:.12}),[]);
});
test('a hood flaps, then goes, once',()=>{
	const a=all(), log=[];
	for(let i=0;i<4;i++) for(const o of a.hit(front)) if(o.name==='hood') log.push(o.state);
	assert.deepEqual(log,['loose','gone']);
	assert.equal(a.state('trunk'),'on');
	for(let i=0;i<3;i++) a.hit(rear);
	assert.equal(a.state('trunk'),'gone');
});
test('it falls apart over a run, not in one crash',()=>{
	const a=all();
	assert.ok(a.hit({at:{x:.4,z:2.4},deep:.38}).every(o=>o.state==='loose'));
	let most=0;
	for(let i=0;i<40;i++) most=Math.max(most,a.hit({at:{x:i%2?.8:-.8,z:i%3?1.8:-1.8},deep:.38}).filter(o=>o.state==='gone').length);
	assert.ok(most<=2);
});
test('there are always two wheels left',()=>{
	const a=all();
	for(let i=0;i<200;i++) a.hit({at:{x:i%2?.8:-.8,z:i%4<2?1.6:-1.6},deep:.38});
	assert.equal(a.wheels(),2);
	for(const n of ['hood','trunk','roof']) assert.equal(a.state(n),'gone');
});
test('missing a wheel pulls that way, missing panels make it quicker',()=>{
	const a=all();
	a.parts.get('wheel-front-left').state='gone';
	const h=a.handling();
	assert.ok(h.drift>0 && h.pull<1);
	a.mend();
	a.parts.get('hood').state='gone';
	assert.ok(a.handling().pull>1 && a.handling().drift===0);
});
test('wind only takes what is already loose, and only at speed',()=>{
	const a=all();
	assert.equal(a.blow(30,1/60,0),null);
	a.hit(front); a.hit(front);
	assert.equal(a.state('hood'),'loose');
	assert.equal(a.blow(10,1/60,0),null);
	assert.equal(a.blow(23,1/60,0),'hood');
});
test('a flapping hood never folds through the car',()=>{ for(let t=0;t<20;t+=.01) for(const s of [0,8,25]) { const f=flap(t,s); assert.ok(f>.01 && f<.95); } });
