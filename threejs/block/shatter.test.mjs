import test from 'node:test';
import assert from 'node:assert/strict';
import { area, cells, clip, gap, rect, seeds, share, Standing } from './shatter.js';

const dice=(s=7)=>()=>((s=Math.imul(s^s>>>15,1|s))^s+Math.imul(s^s>>>7,61|s))>>>0&0xffff ? ((s>>>0)%9973)/9973 : .5;
const L=5.25,H=3.8,hit={u:2.4,v:.8};
const wall=(kind='brick',at=hit)=>cells(seeds(kind,L,H,at,dice()),L,H);

test('clipping keeps the right side and remembers who cut it',()=>{
	const half=clip(rect(0,2,0,1),1,0,1,5);
	assert.equal(area(half),1);
	assert.deepEqual(half.filter(p=>p[2]===5).map(p=>p[0]),[1]);
	assert.equal(clip(rect(0,1,0,1),1,0,-1).length,0);
	assert.equal(area(clip(rect(0,1,0,1),1,0,9)),1);
});
test('pieces fill the panel exactly, whatever it is and wherever it was hit',()=>{
	for(const kind of ['brick','window','glass','shutter','shelf','post']) for(const at of [hit,{u:.02,v:.02},{u:L-.02,v:H-.02}]) {
		const parts=wall(kind,at);
		assert.ok(parts.length>8 && parts.length<130,`${kind} ${parts.length}`);
		assert.ok(Math.abs(parts.reduce((n,c)=>n+area(c.poly),0)-L*H)<1e-6);
		for(const c of parts) for(const j of c.next) assert.notEqual(j,c.i);
	}
});
test('the smallest pieces are where the car hit',()=>{
	const parts=wall(), size=list=>list.reduce((n,c)=>n+area(c.poly),0)/list.length;
	const near=parts.filter(c=>Math.hypot(c.u-hit.u,c.v-hit.v)<.6), far=parts.filter(c=>Math.hypot(c.u-hit.u,c.v-hit.v)>2);
	assert.ok(size(near)<size(far)*.7);
});
test('a hit opens a gap at bumper height and leaves both sides up',()=>{
	const s=new Standing(wall(),L), half=1.25, gone=s.breach(hit.u,half,2.7);
	assert.deepEqual(s.spans.map(q=>q.map(n=>+n.toFixed(2))),[[0,1.15],[3.65,5.25]]);
	for(const c of s.cells) if(c.state==='up') for(const p of c.poly) assert.ok(!(p[1]<1.1 && Math.abs(p[0]-hit.u)<.9),`piece in the way at ${p}`);
	assert.ok(s.cells.some(c=>c.state==='up' && c.u<.8) && s.cells.some(c=>c.state==='up' && c.u>4.4));
	assert.equal(s.breach(hit.u,half,2.7).length,0);
	assert.ok(gone.length>5);
});
test('hitting it again further along brings down what is left',()=>{
	const s=new Standing(wall(),L);
	s.breach(hit.u,1.25,2.7);
	s.breach(4.4,1.25,2.7);
	assert.deepEqual(s.spans.map(q=>q.map(n=>+n.toFixed(2))),[[0,1.15]]);
	s.breach(.5,1.25,2.7);
	assert.deepEqual(s.spans,[]);
	assert.equal(s.cells.filter(c=>c.state==='up' && Math.min(...c.poly.map(p=>p[1]))<.2).length,0);
	assert.equal(s.unsupported().length,s.cells.filter(c=>c.state==='up').length);
});
test('nothing falls from a wall that has not been touched',()=>assert.equal(new Standing(wall(),L).unsupported().length,0));
test('the gap suits the angle, and never gets silly',()=>{
	assert.ok(Math.abs(gap(0,17)-1.25)<.01);
	assert.ok(gap(10,14)>gap(0,17));
	assert.ok(gap(0,17,1.2)>2);
	for(const a of [0,5,50]) for(const s of [0,.7,1.57,3]) { const g=gap(a,8,s); assert.ok(g>=1.2 && g<=2.6); }
});
test('bricks stay whole and slabs are cut without losing any',()=>{
	const parts=wall(), bricks=[], slab={u0:0,u1:L,v0:0,v1:3};
	for(let i=0;i<8;i++) for(let j=0;j<10;j++) bricks.push({u0:i*.65,u1:i*.65+.62,v0:j*.3,v1:j*.3+.28});
	const own=[...share([...bricks,slab],parts).values()].flat();
	assert.equal(own.filter(o=>!o.cut).length,80);
	assert.ok(Math.abs(own.filter(o=>o.cut).reduce((n,o)=>n+area(o.poly),0)-L*3)<1e-6);
});
