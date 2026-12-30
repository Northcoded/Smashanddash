// The crew's director. It decides who in the car talks, when, and what it takes to stop them. It never touches the game:
// block.js tells it what just happened, voices.js does the talking. The timing is the joke, so all of the timing is in here.
//
//   remark()  something happened, and somebody has a line for it. It waits for its beat, for the floor, or gives up
//   heard()   the police radio said something the crew can answer: they've got a scanner
//   tick()    otherwise they chat. A crash cuts them off, a chase doesn't, and afterwards they pick up where they left off
export const COLOUR = ['#dfe6f2', '#ff7a62', '#62e096', '#ffd257'];
const pick = (l) => l[Math.floor(Math.random() * l.length)];
// How much each kind of line matters, how long it can wait, and how long before that kind is allowed again
const KINDS = {
	cuffed: [5, 1, 0], freed: [5, 1.5, 0], cops: [4, 2.5, 0], rob: [4, 1, 0], away: [4, 6, 0], late: [4, 1, 12], hit: [4, 2.2, 28], alone: [3, 4, 60], passed: [3, 2, 18],
	lost: [3, 2, 60], fast: [2, .6, 40], hotdog: [3, 2.5, 30], person: [2, 2.5, 30], close: [2, .9, 28], 'cops-left': [2, .8, 22], 'cops-right': [2, .8, 22], 'cops-behind': [2, .8, 30], 'there-left': [2, 1, 30], 'there-right': [2, 1, 30],
	'cargo-atm': [4, 3, 0], 'cargo-crates': [4, 3, 0], 'cargo-swan': [4, 3, 0], 'cargo-vault': [4, 3, 0], 'cargo-hurt': [3, 2, 14], 'cargo-gone': [4, 3, 0],
};
const LINE = { hit: 'nav-hit', lost: 'nav-lost', fast: 'nav-fast' };   // named before there was a director
// What makes a subject come up
const TOPIC = { wave: 'person', noise: 'crash', belts: 'thrown', walt: 'radio', masks: 'cops', tip: 'rob', count: 'rob', manners: 'rob', bathroom: 'rob', therapist: 'crash' };

export class Banter {
	constructor(voices) { this.v = voices; this.reset(); }
	reset() { this.wants = []; this.talk = null; this.told ??= []; this.recent = {}; this.after = {}; this.nextChat = this.now() + 5; this.hush = 0; this.chatter = 0; this.peace = 0; }
	now() { return this.v.clock; }
	get chatting() { return !!this.talk && !this.talk.cut; }
	// seat: who it happened to, or null for anybody. beat: how long to leave it before saying anything
	remark(what, { seat = null, beat = 0, odds = 1, first = null } = {}) {
		const t = this.now(), [weight, patience, rest] = KINDS[what]; this.recent[what] = t;
		if (this.v.mode === 'off' || Math.random() > odds || t < (this.after[what] ?? 0) || weight < 3 && t < this.chatter) return false;
		this.wants = this.wants.filter((w) => w.what !== what); this.wants.push({ what, seat, first, weight, at: t + beat, until: t + beat + patience, rest }); return true;
	}
	// The radio's talking. Hold that thought, and maybe answer it
	heard(id, length) {
		const t = this.now(), a = this.v.answers?.[id]; this.radioUntil = t + length; if (/3$|again|old/.test(id)) this.recent.radio = t;
		if (a && t >= (this.after.answer ?? 0) && t >= (this.after[`answer-${id}`] ?? 0) && !(this.v.mode === 'clean' && !a.clean)) this.wants.push({ what: 'answer', id, seat: a.who, weight: 3, at: t + length + .3, until: t + length + 2.2, rest: 9 });
	}
	// Something hit them. force: 0 to 1. Whoever's talking gets caught on whatever sound they were making
	crash(force, thrown = false) {
		const t = this.now(); this.recent.crash = t; if (thrown) this.recent.thrown = t; this.peace = 0;
		// A big one gets a moment's silence. It's funnier
		this.hush = Math.max(this.hush, t + (force > .8 ? 1.3 : force > .5 ? .7 : .25)); this.cut(force); this.wants = this.wants.filter((w) => w.weight > 3);
	}
	// They stop. With no force, they finish what they're saying if they nearly have
	cut(force = 0) {
		const c = this.talk, live = this.live(), left = live ? 1 - this.v.progress(live) : 0;
		if (live && (force > .3 || left > .2)) { this.v.stop(live, force); if (c && live === c.line && 1 - left < .6) c.n--; }
		if (!c || c.cut) return; c.cut = this.now(); c.cuts++; const lines = this.v.chats[c.id].who;
		// Barely started: nobody ever mentioned it. Finished: good
		if (!c.n) { this.told.pop(); this._over(4); } else if (c.n >= lines.length) this._over();
	}
	// Something worth saying is about to be said, so the radio can wait
	get urgent() { const t = this.now(); return this.wants.some((w) => w.weight > 2 && w.at < t + .4); }
	live() { return this.v.live.find((q) => q.lane === 'car' && !q.cut && this.v.progress(q) < 1); }
	_over(rest = 13 + Math.random() * 11) { this.talk = null; this.nextChat = this.now() + rest; }
	_say(p, what) { const v = this.v.speak(p, what); if (v) this.last = v; return v; }

	// people: the four of them, or null for whoever isn't in the car. outside: the same four when they're on foot
	// calm: they could talk. start: quiet enough to bring something up. been: they've robbed something to talk about
	tick(dt, { people, outside = [], calm, start, been }) {
		const v = this.v, t = this.now(); if (v.mode === 'off' || !v.who) { this.wants = []; return; }
		this.peace = calm ? this.peace + dt : 0; this.wants = this.wants.filter((w) => w.until > t); if (v.solo) return;
		const radio = t < (this.radioUntil ?? 0), live = this.live();
		// What just happened comes first
		const w = this.wants.filter((q) => q.at <= t && (t >= this.hush || q.weight > 4) && (!radio || q.weight > 4)).sort((a, b) => b.weight - a.weight)[0];
		if (w) {
			const line = w.what === 'answer' ? `answer-${w.id}` : LINE[w.what] ?? w.what, can = [0, 1, 2, 3].filter((k) => (w.seat === null || w.seat === k) && (people[k] || w.what !== 'answer' && outside[k]) && v.has(k, line) && (w.weight > 4 || !v.fresh || v.fresh(k, line)));
			const k = can.includes(w.first) && Math.random() < .7 ? w.first : pick(can.length > 1 ? can.filter((q) => q !== this.lastSeat) : can), inside = people[k], who = inside ?? outside[k];
			if (!can.length) this.wants = this.wants.filter((q) => q !== w);
			else if (inside ? !live || live.chat && w.weight > 1 : !v.busy('street')) {
				if (inside && live) { if (v.progress(live) > .8 && w.until - t > .4) return; this.cut(); } else if (inside && this.chatting) this.cut();
				this.wants = this.wants.filter((q) => q !== w); const said = inside ? this._say(who, line) : (v.say(who, line), true);
				if (said) { this.lastSeat = k; this.after[w.what] = t + w.rest * (.8 + Math.random() * .5); if (w.id) this.after[line] = t + 200; if (w.weight < 3) this.chatter = t + 11; }
				return;
			}
		}
		this._chat(t, { people, calm, start, been, quiet: !radio && !live && t >= this.hush });
	}
	_chat(t, { people, calm, start, been, quiet }) {
		const v = this.v, c = this.talk, chats = v.chats ?? {};
		if (!c) {
			if (!calm || !start || !quiet || this.peace < 1.2 || t < this.nextChat || this.wants.length) return;
			const can = Object.keys(chats).filter((k) => (v.mode !== 'clean' || chats[k].clean) && (been || !chats[k].after) && chats[k].who.every(([w]) => people[w])); if (!can.length) return;
			let fresh = can.filter((k) => !this.told.includes(k)); if (!fresh.length) { this.told = this.told.slice(-3); fresh = can.filter((k) => !this.told.includes(k)); if (!fresh.length) fresh = can; }
			// Whatever's on their minds
			const about = fresh.filter((k) => t - (this.recent[TOPIC[k]] ?? -999) < 45), id = pick(about.length && Math.random() < .75 ? about : fresh); this.told.push(id); this.talk = { id, n: 0, at: t, cuts: 0 }; return;
		}
		const lines = chats[c.id].who, next = lines[c.n];
		if (c.cut) {   // Once it's quiet again, somebody picks up where they left off
			if (t - c.cut > 100 || c.cuts > 3) { this._over(); return; }
			if (this.peace < 1.2 || !quiet || !people[next[0]]) return;
			// They've only just done that. Let it go
			if (t - (this.anyway ?? -99) < 50) { this._over(6); return; }
			c.cut = 0; c.line = null;
			// Only the punchline left? Then no warning. Just say it, as if nothing had happened
			if (c.n === lines.length - 1) { c.at = t; return; }
			this.anyway = t; this._say(people[next[0]], 'anyway'); c.at = 0; return;
		}
		if (!quiet) return; if (!c.at) c.at = t + .1;
		if (!next) { this._over(); return; } if (!calm || !people[next[0]]) { this.cut(); return; }
		if (t < c.at + next[1]) return; const said = this._say(people[next[0]], `chat-${c.id}-${c.n}`); if (!said) { this._over(); return; }
		said.chat = c; c.line = said; said.el?.classList.add('chat'); if (said.el) said.el.style.color = COLOUR[next[0]]; c.n++; c.at = 0;
	}
}

// Where a thing is from the driver's seat: 'left', 'right', 'behind' or 'ahead'. forward: which way the car faces, on the ground
export const side = (from, forward, to) => (to.x - from.x) * -forward.z + (to.z - from.z) * forward.x > 0 ? 'right' : 'left';
export function whereabouts(from, forward, to) {
	const x = to.x - from.x, z = to.z - from.z, d = Math.hypot(x, z) || 1, along = (x * forward.x + z * forward.z) / d;
	return along < -.65 ? 'behind' : along > .8 ? 'ahead' : side(from, forward, to);
}
