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
		seat, out: false, mode: 'up', pos: { ...CURB, y: 0 }, vel: { set() {} }, pace() {}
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
	assert.equal(state.bag, 900);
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
