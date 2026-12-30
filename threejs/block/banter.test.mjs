import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Banter, whereabouts, side } from './banter.js';
import { vowel, stretch, lettersIn } from './mouth.js';
import { lines as radio } from './radio/bank.js';

const index = JSON.parse(readFileSync(new URL('./assets/voices/index.json', import.meta.url)));
const crew = index.cast.crew, clip = (seat, what) => index[crew[seat]].clips.find((c) => c.k === what);
// The real script and the real lengths, with nobody actually talking
function set(mode = 'on') {
	const said = [], v = { clock: 0, mode, who: index, chats: index.chats, answers: index.answers, live: [], solo: false,
		has: (seat, what) => !!clip(seat, what), busy: () => false, progress: (q) => Math.min(1, (v.clock - q.from) / q.long),
		speak(p, what) { const c = clip(p.seat, what); if (!c) return null; const q = { lane: 'car', from: v.clock, long: c.d }; v.live = [q]; said.push({ at: v.clock, seat: p.seat, what, q }); return q; },
		say(p, what) { said.push({ at: v.clock, seat: p.seat, what, street: 1 }); }, stop(q, force) { q.cut = 1; q.force = force; } };
	const b = new Banter(v), people = [0, 1, 2, 3].map((seat) => ({ seat })), now = { people, outside: [null, null, null, null], calm: true, start: true, been: true };
	return { b, v, said, now, run(s) { for (let i = 0; i < s * 60; i++) { v.clock += 1 / 60; b.tick(1 / 60, now); } } };
}
const overlaps = (said) => said.some((a, i) => said.slice(i + 1).some((c) => !a.street && !c.street && !a.q.cut && c.at < a.at + a.q.long - .02));

test('everything the director can ask for has been recorded', () => {
	for (const [id, c] of Object.entries(index.chats)) c.who.forEach(([seat], n) => assert.ok(clip(seat, `chat-${id}-${n}`), `${id} ${n}`));
	for (const [id, a] of Object.entries(index.answers)) { assert.ok(radio[id], `the radio never says ${id}`); assert.ok(clip(a.who, `answer-${id}`), id); }
	for (const seat of [0, 1, 2, 3]) for (const what of ['anyway', 'fly', 'mega', 'yelp', 'oof']) assert.ok(clip(seat, what), `${seat} ${what}`);
	// Not everybody has to have something to say about everything, but somebody does
	for (const what of ['nav-hit', 'cops', 'rob', 'away', 'late', 'cuffed', 'alone']) assert.ok([0, 1, 2, 3].some((seat) => clip(seat, what)), what);
	const rude = /\b(fuck|shit|bastard|bitch|damn)/i;
	for (const [id, c] of Object.entries(index.chats)) if (c.clean) c.who.forEach(([seat], n) => assert.ok(!rude.test(clip(seat, `chat-${id}-${n}`).t)));
	for (const name of crew) for (const k of new Set(index[name].clips.map((c) => c.k))) if (!/^(clean|chat|answer)-/.test(k)) { const all = index[name].clips.filter((c) => c.k === k), bad = all.some((c) => rude.test(c.t ?? '') || c.g && /F+UCK|SHIT|BITCH/.test(c.g.slice(1).join(''))); assert.ok(!bad || index[name].clips.some((c) => c.k === `clean-${k}`), `${name} ${k} swears in polite mode`); }
});
test('a conversation runs in order, nobody talks over anybody, and the next one is different', () => {
	const s = set(); s.run(90); const chats = s.said.map((q) => q.what.split('-')), first = chats.filter((c) => c[1] === chats[0][1]);
	assert.deepEqual(first.map((c) => +c[2]), index.chats[chats[0][1]].who.map((_, i) => i)); assert.ok(!overlaps(s.said)); const ids = [...new Set(chats.map((c) => c[1]))]; assert.ok(ids.length > 1); assert.ok(s.said.length < 40, 'too much talking');
});
test('a crash cuts them off, leaves a silence, and they pick it up where they left off', () => {
	const s = set(); while (s.said.length < 3) s.run(.05); s.b.told = Object.keys(index.chats); const cut = s.said[2]; s.run(.3); s.b.crash(.9); const at = s.v.clock; assert.equal(cut.q.cut, 1); assert.equal(cut.q.force, .9);
	s.run(15); const next = s.said[3]; assert.ok(next.at - at > 1.2); const last = +cut.what.split('-')[2] === index.chats[cut.what.split('-')[1]].who.length - 1; assert.equal(next.what, last ? cut.what : 'anyway'); if (!last) assert.equal(s.said[4].what, cut.what);
});
test('if only the punchline is left, it gets said as if nothing had happened', () => {
	const s = set(); s.b.talk = { id: 'names', n: 4, at: 0, cuts: 0 }; s.b.peace = 2; while (!s.said.length) s.run(.05); s.run(.2); s.b.crash(1); s.run(8); assert.deepEqual(s.said.slice(0, 2).map((q) => q.what), ['chat-names-4', 'chat-names-4']);
});
test('a chase never starts a conversation but does not stop one either', () => {
	const s = set(); s.now.start = false; s.run(20); assert.equal(s.said.length, 0); s.now.start = true; while (s.said.length < 2) s.run(.1); s.now.start = false; const n = s.said.length; s.run(6); assert.ok(s.said.length > n);
});
test('what just happened comes before small talk, and after the silence', () => {
	const s = set(); while (s.said.length < 2) s.run(.05); s.run(.2); s.b.crash(.9); s.b.remark('hit', { beat: .1 }); const at = s.v.clock; s.run(3); const hit = s.said.find((q) => q.what === 'nav-hit'); assert.ok(hit && hit.at - at > 1.2);
});
test('they let the radio finish before they answer it', () => {
	const s = set(); s.now.start = false; const [id, a] = Object.entries(index.answers)[0]; s.b.heard(id, 2.5); s.run(2.4); assert.equal(s.said.length, 0); s.run(1); assert.deepEqual([s.said[0].what, s.said[0].seat], [`answer-${id}`, a.who]);
});
test('a near miss is only a near miss if nothing got hit', () => {
	const s = set(); s.now.start = false; s.b.remark('close', { beat: .4 }); s.run(.2); s.b.crash(.4); s.run(3); assert.equal(s.said.length, 0);
});
test('the same thing over and over gets one line, not ten', () => {
	const s = set(); s.now.start = false; for (let i = 0; i < 30; i++) { s.b.remark('person', { beat: .2 }); s.b.remark('close'); s.run(.5); } assert.ok(s.said.length <= 3, s.said.length);
});
test('someone who has been thrown out does not carry on chatting from the road', () => {
	const s = set(); while (s.said.length < 2) s.run(.05); const [, id, n] = s.said[1].what.split('-'), next = index.chats[id].who[+n + 1][0]; s.now.people = s.now.people.map((p, i) => i === next ? null : p); s.run(10); assert.ok(!s.said.slice(2).some((q) => q.seat === next));
});
test('polite mode keeps to polite conversations, and off is off', () => {
	const s = set('clean'); s.run(200); for (const q of s.said) if (q.what.startsWith('chat-')) assert.ok(index.chats[q.what.split('-')[1]].clean); const o = set('off'); o.run(40); o.b.remark('cops'); o.run(2); assert.equal(o.said.length, 0);
});
test('left is left', () => {
	const o = { x: 0, z: 0 }, north = { x: 0, z: -1 }; assert.equal(side(o, north, { x: 5, z: -5 }), 'right'); assert.equal(whereabouts(o, north, { x: -9, z: 1 }), 'left'); assert.equal(whereabouts(o, north, { x: 1, z: 9 }), 'behind'); assert.equal(whereabouts(o, north, { x: 1, z: -9 }), 'ahead'); assert.equal(side(o, { x: 1, z: 0 }, { x: 0, z: 5 }), 'right');
});
test('getting stuck on a vowel finds the vowel and holds it without clicks', () => {
	const fs = 24000, x = new Float32Array(fs); let seed = 7; for (let i = 0; i < fs; i++) { const t = i / fs; seed = seed * 16807 % 2147483647; x[i] = t < .3 ? (seed / 1073741824 - 1) * .12 : Array.from({ length: 8 }, (_, k) => Math.sin(2 * Math.PI * 125 * (k + 1) * t + k) / (k + 1)).reduce((a, b) => a + b, 0) * .15; }
	const v = vowel({ getChannelData: () => x, sampleRate: fs }, .15, .5); assert.ok(v.at >= .28 && Math.abs(v.period - 192) <= 1, JSON.stringify(v)); assert.equal(vowel({ getChannelData: () => x, sampleRate: fs }, 0, .2), null);
	const y = stretch(x, Math.round(v.at * fs), v.period, fs / 2); let own = 0, jump = 0; for (let i = 8000; i < 12000; i++) own = Math.max(own, Math.abs(x[i] - x[i - 1])); for (let i = 1; i < y.length; i++) jump = Math.max(jump, Math.abs(y[i] - y[i - 1])); assert.ok(jump < own * 1.4, `${jump} ${own}`);
	assert.equal(lettersIn('abc', 0), 0); assert.ok(lettersIn('Just a tip.', .5) > 2 && lettersIn('Just a tip.', 1) === 10);
});
