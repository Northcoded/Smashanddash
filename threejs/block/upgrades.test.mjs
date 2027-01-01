import assert from 'node:assert/strict';
import { ids, Mods, upgrades } from './upgrades.js';
const m = new Mods(); let seed = 3; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 50; i++) { const o = new Mods().offer(R); assert.equal(new Set(o).size, 3); assert.ok(o.some((id) => upgrades[id].gadget), 'a gadget in the first three'); }
const base = { engineAccel: 10, maxSpeed: 20, grip: 5 }; assert.deepEqual(m.tune(base), base);
let n = 0; for (let o; (o = m.offer(R)).length; n++) { assert.ok(o.every((id) => !m.has(id))); m.add(o[0]); } assert.equal(n, ids.length, 'they all turn up in the end');
assert.ok(m.tune(base).maxSpeed > 20 && m.hold > 11 && m.bonus && m.knock < 1);
assert.ok(m.use('oil') && m.use('oil') && m.use('oil') && !m.use('oil')); m.refill(); assert.ok(m.use('oil'));
m.clear(); assert.equal(m.owned.size, 0); assert.ok(!m.use('nitro')); m.add('nonsense'); assert.equal(m.owned.size, 0);
for (const u of Object.values(upgrades)) { assert.ok(u.name && u.does && u.joke && u.view.length >= 3); assert.ok(u.does.length < 38, u.does); }
