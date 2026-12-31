import assert from 'node:assert/strict';
import { phone, prompts, zoomFor } from './phone.js';
import { stick } from './touch.js';
assert.equal(phone, false);
assert.deepEqual(prompts('E / A  GET OUT   •   G / Y  SEND CREW'), { act: 'GET OUT', send: 'SEND CREW', rest: '' });
assert.deepEqual(prompts('E / A  BOARD   •   ATM +$600'), { act: 'BOARD', send: '', rest: 'ATM +$600' });
assert.equal(prompts('PULL UP AT QUICK STOP').rest, 'PULL UP AT QUICK STOP');
assert.equal(zoomFor(16 / 9), 1); assert.ok(zoomFor(.46) >= .5 && zoomFor(.46) < .6);
// Left is positive, the way the car counts it. A resting thumb doesn't steer
assert.equal(stick(3, 0, false).steer, 0); assert.ok(stick(-60, 0, false).steer > .99); assert.ok(stick(60, 0, false).steer < -.99);
assert.ok(Math.abs(stick(30, 0, false).steer) < .5);
assert.deepEqual(stick(40, -40, true), { up: true, down: false, left: false, right: true });
assert.deepEqual(stick(2, 2, true), { up: false, down: false, left: false, right: false });
console.log('phone ok');
