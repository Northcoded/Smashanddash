import test from 'node:test';
import assert from 'node:assert/strict';
import { Director } from './director.js';
import { lines } from './bank.js';
import { readFileSync } from 'node:fs';

function fixture() {
	const bus=new EventTarget(), played=[];
	const desk=new Director(bus,{stop(){},tick(){},play(id){played.push(id);return 1;}});
	const send=(type,detail={})=>bus.dispatchEvent(new CustomEvent(type,{detail}));
	const heat=currentLevel=>send('police.heatChanged',{currentLevel});
	const hit=()=>send('police.collision',{officerId:0,partnerId:1,target:'partner'});
	return {desk,send,heat,played,hit};
}
test('no reports outside a pursuit and no listener after disposal',()=>{
	const {desk,heat,hit}=fixture();
	hit();assert.equal(desk.points,0);
	heat(1);desk.dispose();hit();assert.equal(desk.points,0);
});
test('remembers the store and officers between drops, reset starts a fresh shift',()=>{
	const {desk,heat,hit,send,played}=fixture();
	for(let i=0;i<2;i++){
		send('job.started',{jobId:'corner_store'});heat(1);desk.tick(.2);
		hit();heat(0);
	}
	assert.deepEqual(played,['call','return']);
	assert.deepEqual(desk.mistakes,[2,2,0,0]);
	desk.reset();assert.equal(desk.jobs+desk.points+desk.queue.length,0);
});
test('two kinds of mistakes and callbacks',()=>{
	const {desk,send,heat,hit}=fixture();heat(1);
	send('police.collision',{officerId:0,target:'shopper'});
	assert.ok(desk.queue.some(q=>q.id==='shopper'));
	desk.clear();hit();assert.ok(desk.queue.some(q=>q.id==='repeat'));
});
test('dispatch cuts in, then holds eight seconds of silence',()=>{
	const {desk,heat,hit,played,send}=fixture();heat(1);
	hit();desk.tick(.2);hit();hit();desk.tick(.2,true);
	assert.deepEqual(played,['rook','hot']);
	hit();send('crew.ejected');desk.tick(7.99);assert.equal(played.length,2);
	desk.tick(.02);assert.equal(played.at(-1),'silent');
});
test('rescue cancels queued arrest, low priority lines expire under speech',()=>{
	const {desk,heat,send,played}=fixture();heat(1);
	send('crew.arrested');send('crew.rescued');desk.tick(.3);
	send('crew.ejected');desk.tick(3,true);desk.tick(6);
	assert.deepEqual(played,['rescue']);
});
test('bank matches the written cast and ordered non-overlapping takes',()=>{
	const source=JSON.parse(readFileSync(new URL('lines.json',import.meta.url)));
	assert.deepEqual(Object.keys(lines),Object.keys(source));
	let end=0;
	for(const [id,[actor,text,start,length]] of Object.entries(lines)){
		assert.deepEqual(source[id],[actor,text]);
		assert.ok(start>=end && length>0);end=start+length;
	}
});
test('start and finish a blockade, skip stale reports, distinguish actual wrecks',()=>{
	const {desk,heat,send,played}=fixture();heat(1);
	const report=kind=>send('police.incident',{kind,officerId:3});
	report('block'); report('leak'); desk.tick(.3);
	assert.deepEqual(played,['leak3']);
	assert.ok(!desk.queue.some(q=>q.id.startsWith('block')));
	report('wrecked');report('borrow');assert.equal(desk.wrecks,1);
	assert.equal(desk.mistakes[3],2);
	heat(0);assert.equal(desk.queue.length,0);desk.reset();assert.equal(desk.wrecks,0);
});
test('radio dispute ends on rescue, then patrol gets an open microphone',()=>{
	const {desk,heat,send,played}=fixture();heat(1);
	send('police.incident',{kind:'claim',officerId:0,partnerId:1});
	send('crew.rescued');desk.tick(.2);
	assert.deepEqual(played,['rescue']);assert.equal(desk.queue.length,0);
	desk.tick(33);desk.tick(.2);
	assert.equal(played[1],'open0');
});
test('each patrol event has four actor-specific reports and two replies',()=>{
	for(const kind of ['ride','wrecked','borrow','friendly','claim','miss','block','leak','medic','jam','open']){
		for(let n=0;n<6;n++)assert.equal(lines[kind+n][0],Math.min(n,4));
	}
});

test('dispatch remembers a wreck through the drop and gets an answer',()=>{
	const {desk,send,heat,played}=fixture();
	heat(1);
	send('police.incident',{kind:'wrecked',officerId:2});
	heat(0);
	send('job.started',{jobId:'liquor'});
	heat(2);
	desk.tick(.2);desk.tick(4);desk.tick(4);
	assert.deepEqual(played,['liquor','tow','towReply']);
	assert.equal(desk.callback,null);
});
test('a flat cancels pending strip instructions and changes the next deployment',()=>{
	const {desk,send,heat,played}=fixture();
	heat(2);send('police.deployed',{level:2});send('police.spikes');
	desk.tick(.2);desk.tick(4);
	assert.deepEqual(played,['stripHit']);
	heat(0);heat(3);send('police.deployed',{level:3});desk.tick(4);
	assert.equal(played.at(-1),'stripAgain');
	desk.reset();assert.equal(desk.flats,0);
});
test('spree audio timings are ordered and match the scripts',async()=>{
	const {spree}=await import('./spree.js');
	const source=JSON.parse(readFileSync(new URL('spree.json',import.meta.url)));
	let end=0;
	for(const [id,[actor,text,start,duration]] of Object.entries(spree)) {
		assert.deepEqual([actor,text],source[id]);
		assert.ok(start>=end && duration>0);
		end=start+duration;
	}
	assert.equal(Object.keys(spree).length,Object.keys(source).length);
});
