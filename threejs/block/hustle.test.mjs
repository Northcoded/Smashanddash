import assert from 'node:assert/strict';
import { Hustle, keen, LINK, names, reward, stay, TOP, worth } from './hustle.js';
const h = new Hustle(); assert.equal(h.update(1), 0); h.add('miss'); assert.equal(h.value, 60); h.add('miss').add('miss'); assert.equal(h.times, 2); assert.equal(h.value, 360);
assert.equal(h.update(LINK - .1), 0); assert.equal(h.update(.2), 360); assert.equal(h.value, 0); h.add('wreck'); assert.equal(h.lose(), 500); assert.equal(h.update(9), 0);
for (let i = 0; i < 99; i++) h.add('smash'); assert.equal(h.times, TOP);
assert.equal(reward(.3), 0); assert.ok(reward(1) > reward(.6) && reward(9) <= 1.15); assert.ok(stay(2) > stay(1));
assert.ok(keen(50, 20) > 27 && keen(5, 20) < 20 && keen(5, 20) > 17 && keen(15, 20) > 20 && keen(3, 0) >= 13);
assert.deepEqual(Object.keys(worth).sort(), Object.keys(names).sort());
