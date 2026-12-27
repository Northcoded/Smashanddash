import test from 'node:test';
import assert from 'node:assert/strict';
import { Balance, cast } from './personality.js';

function actor(seat) {
	return { seat, phase: 1, yaw: 0, t: .2, look: 0, w: { run: 1 }, vel: Object.freeze({ x: 3, z: 6 }) };
}
function pose() {
	return { lean: .2, roll: 0, twist: 0, sway: 0, headPitch: 0,
		legs: [[.7, .1, .4], [-.6, .1, .4]], arms: [[-.5,.1,.3,0],[.5,.1,.3,0]] };
}

test('four distinct silhouettes and cadences under identical input', () => {
	const shapes = new Set(), strides = new Set();
	for (const seat of cast.keys()) {
		const b = new Balance(seat), p = actor(seat);
		strides.add(b.update(p, 1/60, 0));
		shapes.add(JSON.stringify(b.pose(p, pose())));
		assert.deepEqual(p.vel, { x: 3, z: 6 });
	}
	assert.equal(shapes.size, 4);
	assert.equal(strides.size, 4);
});

test('wet stops, near misses, loot and recovery settle at different refresh rates', () => {
	for (const hz of [30,60,144]) for (const seat of cast.keys()) {
		const b = new Balance(seat), p = actor(seat);
		b.recover(-1);
		for (let i = 0; i < hz*4; i++) {
			p.scared = i < hz;
			p.cash = i < hz ? 900 : 0;
			if (i === hz) p.vel = { x: 0, z: 0 };
			b.update(p, 1/hz, 1);
			const q = b.pose(p, pose());
			assert.ok(Math.abs(q.roll) < 1.2 && Number.isFinite(q.lean));
			if (i === hz-1) assert.ok(b.flinch > .99 && b.load > .99);
		}
		assert.ok(Math.abs(b.pitch.x) + Math.abs(b.roll.x) + b.flinch + b.wobble + b.load < .001);
		b.recover(1); b.reset();
		assert.deepEqual(b, new Balance(seat));
	}
});

test('restrained poses keep priority over gestures', () => {
	const p = actor(1); p.cuffed = true;
	assert.deepEqual(new Balance(1).pose(p, pose()), pose());
});
