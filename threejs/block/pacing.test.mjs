import test from 'node:test';
import assert from 'node:assert/strict';
import { FrameWindow, Reflections, pixelRatio, Resolution, frameTime } from './pacing.js';

function play(r, seconds, hz) {
	let changes = 0;
	for (let i=0;i<seconds*hz;i++) if (r.sample(1/hz)) changes++;
	return changes;
}

test('small windows are drawn bigger than shown, and 4K smaller', () => {
	assert.ok(pixelRatio(3840,2160,1,'normal')<.6);
	assert.ok(pixelRatio(1920,1080,1,'normal')>1.1);
	assert.equal(pixelRatio(1069,810,1,'normal'),1.5);
	assert.equal(pixelRatio(1280,720,2,'high'),2);
	assert.equal(pixelRatio(1920,1080,1,'low'),2/3);
});

test('sustained overload settles at the floor without snapping back to full size', () => {
	const r = new Resolution();
	play(r,15,30);
	assert.equal(r.scale,.65);
	assert.equal(play(r,120,30),0);
	assert.equal(play(r,6,60),0);
	assert.ok(play(r,5,60)>0);
	assert.ok(r.scale<.8);
	play(r,90,60);
	assert.equal(r.scale,1);
});

test('occasional misses and background pauses do not resize buffers', () => {
	const r = new Resolution();
	for (let i=0;i<30;i++) {
		play(r,1,60);
		r.sample(.1);
		r.sample(3);
	}
	assert.equal(r.scale,1);
});

test('ordinary frame times pass through and long stalls have bounded catch-up', () => {
	for (const hz of [24,30,60,90,144]) assert.equal(frameTime(1/hz),1/hz);
	assert.equal(frameTime(2),.06);
});

test('reflection captures share the frame budget and refresh immediately after a cut', () => {
	const captures = new Reflections();
	for (const hz of [60,120]) {
		captures.reset();
		const frames = Array.from({length:hz},()=>captures.next(1/hz,true,true));
		assert.equal(frames.filter(p=>p==='road').length,30);
		assert.equal(frames.filter(p=>p==='car').length,15);
	}
	captures.reset();
	assert.equal(captures.next(.001,true,false),'road');
	assert.equal(captures.next(.01,true,false),undefined);
	assert.equal(captures.next(.1,false,false),undefined);
});

test('a missed refresh every nine frames is enough to lower resolution', () => {
	const r = new Resolution();
	for (let i=0;i<130;i++) r.sample(i%9 ? 1/60 : 1/30);
	assert.ok(r.scale<1);
});

test('high detail keeps refreshing both reflections at 30 fps', () => {
	const captures = new Reflections();
	const frames = Array.from({length:30},()=>captures.next(1/30,true,true));
	assert.ok(frames.includes('road') && frames.includes('car'));
});

test('frame overlay keeps real stalls and expires them after 180 samples',()=>{
	const f=new FrameWindow();
	f.add(.35);
	for(let i=0;i<179;i++) f.add(.016);
	assert.equal(f.summary(),'p95 16.0 ms · worst 350.0 ms');
	f.add(.018);
	assert.equal(f.summary(),'p95 16.0 ms · worst 18.0 ms');
	f.reset();
	assert.equal(f.summary(),'');
	f.add(.008);
	assert.equal(f.summary(),'p95 8.0 ms · worst 8.0 ms');
});
