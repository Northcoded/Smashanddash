import test from 'node:test';
import assert from 'node:assert/strict';
import { LEAD, TAIL, lens, pace, round, shotAt, stand } from './director.js';

const path=Array.from({length:20},(_,i)=>({x:-30+i*1.6,y:.5,z:0})), focus={x:0,y:.5,z:0}, clear=()=>true;
test('slow motion eases in before the hit, holds, and lets go',()=>{
	assert.equal(pace(-1),1);
	assert.ok(Math.abs(pace(.2)-.26)<.001);
	assert.equal(pace(2),1);
	for(let b=-1;b<2;b+=1/120) assert.ok(Math.abs(pace(b+1/120)-pace(b))<.05);
});
test('a highlight is long enough to follow and only cuts once',()=>{
	let seconds=0, cuts=0, was;
	for(let b=-LEAD;b<TAIL;) { const s=shotAt(b); if(was && s!==was) cuts++; was=s; b+=pace(b)/60; seconds+=1/60; }
	assert.ok(seconds>8 && seconds<11, seconds);
	assert.equal(cuts,1);
});
test('the camera waits ahead of the car, out of its way',()=>{
	const e=stand(path,focus,clear);
	assert.ok(e.x>0);
	assert.ok(Math.abs(e.z)>2);
	assert.ok(path.every(p=>Math.hypot(p.x-e.x,p.z-e.z)>4));
});
test('it finds a spot with a view when most are walled off, and goes overhead when they all are',()=>{
	const e=stand(path,focus,eye=>eye.z<-3 && eye.x<0);
	assert.ok(e.z<-3 && e.x<0);
	assert.ok(stand(path,focus,()=>false).y>10);
});
test('it will not film the back of a parked taxi',()=>{
	const e=stand(path,focus,clear), taxi={x:e.x*.6,z:e.z*.6}, f=stand(path,focus,clear,[taxi]);
	assert.ok(f.y>4 || Math.hypot(f.x-e.x,f.z-e.z)>2);
});
test('the lens keeps the car in frame near and far',()=>{ for(const d of [3,9,30]) assert.ok(lens(d)>=16 && lens(d)<=58); assert.ok(lens(9)>lens(30)); });
test('the second shot starts on the same side as the first',()=>{
	const a=stand(path,focus,clear), b=round(a,focus,.42);
	assert.ok(a.x*b.x+a.z*b.z>0);
});
