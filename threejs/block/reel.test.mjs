import test from 'node:test';
import assert from 'node:assert/strict';
import { Reel, sample } from './reel.js';

const make=()=>({data:new Float32Array(1)});
const pos={x:0,y:1,z:2};
function advance(r,seconds) {
	for(let i=0;i<seconds*60;i++) r.record(1/60,f=>{f.data[0]=f.time;});
}

test('manual replay keeps ten seconds, samples between frames and clamps seeks',()=>{
	const r=new Reel(make);
	assert.equal(r.clip(false),null);
	advance(r,11);
	const {frames}=r.clip(false);
	assert.equal(frames.length,240);
	assert.ok(frames.at(-1).time-frames[0].time>9.9);
	assert.equal(sample(frames,0)[2],0);
	assert.equal(sample(frames,99)[2],1);
	assert.ok(Math.abs(sample(frames,(frames[1].time+frames[2].time)/2)[2]-.5)<.001);
});

test('retains the best incident through repeated wraps and releases all slots on reset',()=>{
	const r=new Reel(make);
	advance(r,2);
	r.event('launch',14,pos,{});
	advance(r,5);
	const before=r.best.frames.map(f=>f.data[0]);
	advance(r,65);
	assert.deepEqual(r.clip(true).frames.map(f=>f.data[0]),before);
	r.event('minor',3,pos);
	advance(r,6);
	assert.equal(r.best.label,'launch');
	r.event('winner',16,pos);
	advance(r,12);
	assert.equal(r.best.label,'winner');
	r.reset();
	assert.equal(r.clip(true),null);
	assert.equal(new Set([...r.ring,...r.spares]).size,480);
});

test('a chain qualifies for a highlight and a single weak hit does not',()=>{
	const r=new Reel(make);
	advance(r,2);
	r.event('cart',3,pos);
	assert.equal(r.clip(true),null);
	advance(r,4);
	for(const label of ['cart','stand','lamp','bin']) r.event(label,3,pos);
	advance(r,1);
	assert.equal(r.clip(true).label,'bin');
});

test('capture uses the final seconds even if the biggest crash was long ago',()=>{
	const r=new Reel(make);
	assert.equal(r.capture(),null);
	advance(r,1);
	r.event('old crash',20,pos);
	advance(r,8);
	const clip=r.capture();
	assert.ok(clip.frames[0].time>=r.time-5);
	assert.ok(r.time-clip.frames.at(-1).time<.05);
	assert.ok(clip.capture && clip.label!=='old crash');
});
