import test from 'node:test';
import assert from 'node:assert/strict';
import { Controls } from './controls.js';
import { Heist } from './heist.js';
import { CURB, spots } from './layout.js';

const pad = (index, ...pressed) => ({
	index, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) }))
});
function fixture() {
	const crew = [0, 1, 2, 3].map(seat => ({
		seat, want: {}, out: false, mode: 'up', pos: { ...CURB, y: 0 }, vel: { set() {} }, pace() {}
	}));
	const controls = new Controls();
	const state = { phase: 'pickup', bag: 0 };
	const car = { pos: CURB, speed: 0 };
	const h = new Heist(crew, controls, state, {
		exit() {}, beam() {}, say() {}, alarm() {}, clear: () => true,
		bust: () => state.phase = 'bust', escape: () => state.phase = 'run'
	});
	return { crew, controls, state, car, h };
}

test('three pads join independently and holding Start does not repeat', () => {
	const c = new Controls();
	const pads = [pad(4, 9), pad(1, 9), pad(2, 9)];
	c.poll(pads); c.poll(pads);
	assert.deepEqual(c.seats, [null, 4, 1, 2]);
	c.poll([pad(4, 0), pad(2), pad(6, 0)]);
	assert.equal(c.commands[1].action, true);
	assert.equal(c.commands[2], null);
	assert.equal(c.commands[0].action, false);
	c.consume();
	c.poll([pad(4, 0), pad(2), pad(6, 7)]);
	assert.equal(c.commands[1].action, false);
	assert.equal(c.commands[0].up, true);
});

test('solo driver can send AI, cash only counts after delivery', () => {
	const { crew, controls, state, car, h } = fixture();
	controls.keys.send = true;
	h.actions(car);
	assert.deepEqual(crew.map(p => p.out), [false,true,true,true]);
	crew.slice(1).forEach((p,i) => Object.assign(p.pos, spots[i]));
	h.update(.1, car, []);
	assert.equal(state.bag, 0);
	crew.slice(1).forEach(p => Object.assign(p.pos, CURB));
	h.update(.1, car, []);
	assert.equal(state.bag, 1125);   // three quick grabs: 300, then a quarter more each time
	assert.equal(state.phase,'rob');
	crew[1].hop=1.8;
	crew[2].out=crew[3].out=false;
	h.update(.1,car,[]);
	assert.equal(state.phase,'rob');
	crew[1].out=false;
	h.aboard(crew[1]);
	h.update(.1,car,[]);
	assert.equal(state.phase, 'run');
});

test('safe requires continuous presence and cannot pay twice', () => {
	const { crew, controls, state, car, h } = fixture();
	controls.keys.action = true;
	h.actions(car);
	const p = crew[0];
	Object.assign(p.pos, spots[3]);
	h.update(1.5, car, []);
	Object.assign(p.pos, CURB);
	h.update(.1, car, []);
	Object.assign(p.pos, spots[3]);
	h.update(.6, car, []);
	assert.equal(p.cash, 0);
	h.update(1.5, car, []);
	assert.equal(p.cash, 600);
	Object.assign(p.pos, CURB);
	h.update(.1, car, []);
	assert.equal(state.bag, 600);
	Object.assign(p.pos, spots[3]);
	h.update(3, car, []);
	assert.equal(p.cash, 0);
});

test('an officer can cuff someone, a crew member can free them and reset clears recovery', () => {
	const { crew, controls, car, h } = fixture();
	controls.keys.action = true;
	h.actions(car);
	h.alarm();
	const cop = { out:true, mode:'up', pos: { ...CURB } };
	crew[1].pos.x -= 4;
	h.update(1.7, car, [cop]);
	assert.ok(crew[0].cuffed);
	h.help(crew[1], crew[0]);
	h.update(2, car, [cop]);
	assert.equal(crew[0].cuffed, false);
	crew[0].hop = 1;
	h.reset();
	assert.equal(crew[0].hop, 0);
	assert.equal(h.alert, false);
});

import { Guidance, freezeTime } from './feedback.js';

test('a boarding edge is buffered for 120ms and only fires once', () => {
	for (const [delay, boards] of [[.11,true],[.13,false]]) {
		const { crew, controls, car, h } = fixture();
		const p = crew[0];
		p.out = true;
		p.pos.clone = () => ({ ...p.pos });
		p.pos.x += 3.6;
		controls.keys.action = true;
		h.actions(car);
		assert.equal(p.hop, 0);
		p.pos.x -= .6;
		h.actions(car, delay);
		assert.equal(!!p.hop, boards);
		p.hop = 0;
		h.actions(car);
		assert.equal(p.hop, 0);
	}
});

test('late boarding has 100ms grace with distance, wall and speed limits', () => {
	for (const [delay, clear, speed, offset, boards] of [[.09,true,3,3.5,true],[.11,true,3,3.5,false],[.05,false,3,3.5,false],[.05,true,9,3.5,false],[.05,true,3,4,false]]) {
		const { crew, controls, car, h } = fixture();
		const p = crew[0];
		p.out = true;
		p.pos.clone = () => ({ ...p.pos });
		h.actions(car);
		h.hooks.clear = () => clear;
		p.pos.x += offset;
		car.speed = speed;
		controls.keys.action = true;
		h.actions(car, delay);
		assert.equal(!!p.hop, boards);
	}
});

test('hints wait for 20 seconds without progress, then clear on progress', () => {
	const hint = new Guidance();
	hint.update(.1,'pickup',30,0);
	hint.update(19.99,'pickup',30,0);
	assert.ok(!hint.stalled);
	hint.update(.02,'pickup',30,0);
	assert.ok(hint.stalled);
	hint.update(.02,'pickup',25,0);
	assert.ok(!hint.stalled);
	hint.update(21,'pickup',25,0);
	hint.update(.02,'rob',25,0);
	assert.ok(!hint.stalled);
});

test('heavy hits freeze for 40 to 60ms, scrapes never freeze', () => {
	assert.deepEqual([4,10,15,30].map(freezeTime), [0,.04,.05,.06]);
});

import { events } from './events.js';
test('only officers inside the actual cuff radius get to argue about credit',()=>{
	const {crew,controls,car,h}=fixture();
	controls.keys.action=true;h.actions(car);h.alarm();
	for(const p of crew.slice(1))p.pos.x+=10;
	const claims=[];
	const onClaim=e=>claims.push(e.detail);
	events.addEventListener('police.incident',onClaim);
	try {
		h.update(1.7,car,[0,1,2].map(badge=>({badge,out:true,mode:'up',pos:{...CURB,x:CURB.x+(badge===1?8:0)}})));
		assert.deepEqual(claims,[{kind:'claim',officerId:0,partnerId:2,crewId:0}]);
	} finally { events.removeEventListener('police.incident',onClaim); }
});

test('a stranded crew can be left deliberately after the alarm, never mid-hop',()=>{
	const {crew,controls,state,car,h}=fixture();
	h.start();
	state.bag=300;
	const send=()=>{controls.keys.send=true; h.actions(car);};
	send();
	assert.equal(state.phase,'rob');
	h.alarm();
	crew[1].hop=1.5;
	send();
	assert.equal(state.phase,'rob');
	crew[1].hop=0;
	send();
	assert.equal(state.phase,'run');
});

test('the active address gates entry and jewellery cases take time',()=>{
	const {crew,controls,state,car,h}=fixture();
	state.drops=2;h.reset();
	controls.keys.send=true;h.actions(car);
	assert.equal(state.phase,'pickup');
	car.pos=h.site.curb;
	controls.keys.send=true;h.actions(car);
	assert.equal(state.phase,'rob');
	crew[1].pos={...h.loot[0],y:0};
	h.update(.3,car,[]);
	assert.equal(crew[1].cash,0);
	h.update(.36,car,[]);
	assert.equal(crew[1].cash,700);
	h.update(.5,car,[]);
	assert.equal(crew[1].cash,700);
});
test('bank vault progress resets on exit and the alarm keeps advancing',()=>{
	const {crew,state,car,h}=fixture();
	state.drops=3;h.reset();car.pos=h.site.curb;
	h.start();h.exit(crew[0]);
	const vault=h.loot[3];
	crew[0].pos={...vault,y:0};
	h.update(3,car,[]);
	assert.equal(vault.taken,false);
	crew[0].pos={...car.pos,y:0};
	h.update(1,car,[]);
	assert.equal(h.safeTime,0);
	crew[0].pos={...vault,y:0};
	h.update(4,car,[]);
	assert.equal(h.alert,true);
	assert.equal(crew[0].cash,2500);
});
