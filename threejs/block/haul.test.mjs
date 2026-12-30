import test from 'node:test';
import assert from 'node:assert/strict';
import { Stack, Prize, rope, HAULS } from './haul.js';
import { Springs } from './springs.js';
import { jobs } from './spree.js';
import { Heist } from './heist.js';
import { Controls } from './controls.js';

const after = (s, push, time) => { for (let t = 0; t < time; t += 1 / 60) s.step(1 / 60, typeof push === 'function' ? push(t) : push); return s; };
test('every shop has something ridiculous to steal', () => { for (const j of jobs) assert.ok(HAULS[j.id], j.id); });
test('crates survive careful driving, wobble in a corner and fall off if you push it', () => {
	assert.equal(after(new Stack(), 14, 3).count, 5); const w = after(new Stack(), 20, .8); assert.equal(w.count, 5); assert.ok(Math.abs(w.lean) > .15);
	const hard = after(new Stack(), 34, 1.6); assert.ok(hard.count < 5 && hard.count >= 2, hard.count); assert.ok(after(new Stack(), (t) => Math.sign(Math.sin(t * 4.5)) * 28, 6).count < 5);
});
test('the ATM spills but never quite empties, the swan can be ruined, the door only goes in a huge crash', () => {
	const atm = new Prize('atm', 600); for (let i = 0; i < 99; i++) atm.hit(1); assert.equal(atm.cash, 150);
	const swan = new Prize('swan', 1000); swan.hit(.2); assert.equal(swan.cash, 1000); swan.hit(.6); assert.ok(swan.cash < 1000); swan.hit(1); swan.hit(1); assert.equal(swan.cash, 0);
	const door = new Prize('vault', 2500); door.hit(.8); assert.equal(door.cash, 2500); door.hit(1); assert.equal(door.cash, 0);
});
test('a rope only pulls, and the car hardly minds', () => {
	const a = { x: 0, z: 0, vx: 0, vz: -20 }; assert.equal(rope(a, { x: 0, z: 4, vx: 0, vz: 0 }, 5), null);
	const p = rope(a, { x: 0, z: 5.1, vx: 0, vz: 0 }, 5); assert.ok(p.b.z < -15 && p.a.z > 0 && p.a.z < 3); assert.equal(rope(a, { x: 0, z: 5.1, vx: 0, vz: -30 }, 5), null);
});
test('swinging round a corner throws it wide', () => {
	const car = { x: 0, z: 0, vx: 0, vz: -14 }, b = { x: 0, z: 5, vx: 0, vz: -14 }; let wide = 0, yaw = 0; for (let i = 0; i < 90; i++) { yaw += 2.4 / 60; car.vx = Math.sin(yaw) * 14; car.vz = -Math.cos(yaw) * 14; car.x += car.vx / 60; car.z += car.vz / 60; const p = rope(car, b, 5); if (p) { b.vx += p.b.x; b.vz += p.b.z; } b.x += b.vx / 60; b.z += b.vz / 60; wide = Math.max(wide, Math.hypot(b.vx, b.vz)); assert.ok(Math.hypot(b.x - car.x, b.z - car.z) < 6.5); } assert.ok(wide > 14.5, wide);
});
test('the body rolls out of a corner, wobbles back, and always settles', () => {
	const s = new Springs(); const f = { x: 0, z: -1 }; let v = { x: 0, z: -12 }; s.step(1 / 60, v, f); let most = 0, yaw = 0; for (let i = 0; i < 50; i++) { yaw += 2.4 / 60; v = { x: Math.sin(yaw) * 14, z: -Math.cos(yaw) * 14 }; s.step(1 / 60, v, { x: Math.sin(yaw), z: -Math.cos(yaw) }); most = Math.max(most, s.roll + s.tip); }
	assert.ok(most > .15 && most < .7, most); let back = 0; for (let i = 0; i < 400; i++) { s.step(1 / 60, v, { x: Math.sin(yaw), z: -Math.cos(yaw) }); back = Math.min(back, s.roll); } assert.ok(back < -.01, 'should overshoot'); assert.ok(Math.abs(s.roll) < .004 && Math.abs(s.tip) < .004 && s.air === 0);
	s.kick(4); let high = 0; for (let i = 0; i < 300; i++) { s.step(1 / 60, v, { x: Math.sin(yaw), z: -Math.cos(yaw) }); high = Math.max(high, s.air); } assert.ok(high > .3 && s.air === 0);
});
test('Vern goes for the big prize, walks past the cash, and it goes on the car and not in the bag', () => {
	const site = jobs[1], crew = [0, 1, 2, 3].map((seat) => ({ seat, want: {}, out: false, mode: 'up', pos: { ...site.curb, y: 0 }, vel: { set() {} }, pace() {}, go(x, z) { this.pos.x = x; this.pos.z = z; }, face() {} })), loaded = [];
	const controls = new Controls(), state = { phase: 'pickup', bag: 0, drops: 1 }, car = { pos: site.curb, speed: 0 }; const h = new Heist(crew, controls, state, { exit() {}, beam() {}, say() {}, alarm() {}, clear: () => true, bust() {}, escape: () => { state.phase = 'run'; }, haul: () => false, aboard: (p) => loaded.push(p.seat) });
	controls.keys.send = true; h.actions(car); h.steer(crew[1], car, {}, .1); assert.ok(crew[1].target.safe); Object.assign(crew[1].pos, site.loot[2]); h.update(.1, car, []); assert.equal(crew[1].cash, 0);
	Object.assign(crew[1].pos, site.loot[3]); h.update(site.hold + .1, car, []); assert.ok(crew[1].haul); Object.assign(crew[1].pos, site.curb); h.update(.1, car, []); assert.deepEqual(loaded, [1]); assert.equal(state.bag, 0); for (const p of crew) p.out = false; h.update(.1, car, []); assert.equal(state.phase, 'run');
});
