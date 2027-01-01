// What you can bolt to the car. One of three after every job. They stay on through a bust; only restarting the run takes them off.
// Rules only, no drawing (parts.js does that), so the tests can run it.
// view: where to stand to admire it, [degrees round from the front, height, distance, how far forward it is]. gadget: has a button, and this many goes a job
export const upgrades = {
	ram: { name: 'RAM BAR', does: 'ONE GOOD HIT WRECKS A COP CAR', joke: 'Off a cattle truck. The cattle were fine', view: [28, 1.15, 4.9, 1.2] },
	nitro: { name: 'NITRO', does: 'THREE BIG SHOVES A JOB', joke: 'Dentist says he wants the bottles back', gadget: 3, key: 'nitro', view: [205, 1.7, 4.6, -1.3] },
	oil: { name: 'OIL DRUMS', does: 'SPIN OUT WHOEVER IS BEHIND', joke: 'Two weeks of chip fat', gadget: 3, key: 'oil', view: [155, 1.5, 5.0, -1.7] },
	blower: { name: 'BIGGER ENGINE', does: 'QUICKER, AND FASTER FLAT OUT', joke: 'The bonnet no longer shuts', view: [42, 1.8, 4.5, 1] },
	tyres: { name: 'FAT TYRES', does: 'MORE GRIP. SPIKES DO NOTHING', joke: 'Borrowed from a tractor', view: [72, .9, 4.9] },
	rack: { name: 'ROOF RACK', does: '25% MORE FROM EVERY JOB', joke: 'Room for the good stuff. And a chair', view: [58, 2.5, 5.4] },
	plates: { name: 'ROAD SIGNS', does: 'BODYWORK TAKES TWICE THE BEATING', joke: 'The council thinks it was the wind', view: [84, 1.2, 5.2] },
	belts: { name: 'SEATBELTS', does: 'MUCH HARDER TO THROW THE CREW OUT', joke: 'Vern cried', view: [158, 1.75, 4.0, -.9] },
	taxi: { name: 'TAXI SIGN', does: 'COPS TAKE LONGER TO WORK IT OUT', joke: 'Somebody will try to get in', view: [38, 2.0, 5.0] },
};
export const ids = Object.keys(upgrades);
export class Mods {
	constructor() { this.owned = new Set(); this.left = {}; this.taken = 0; }
	has(id) { return this.owned.has(id); }
	add(id) { if (!upgrades[id]) return; this.owned.add(id); this.taken++; if (upgrades[id].gadget) this.left[id] = upgrades[id].gadget; }
	clear() { this.owned.clear(); this.left = {}; this.taken = 0; }
	refill() { for (const id of this.owned) if (upgrades[id].gadget) this.left[id] = upgrades[id].gadget; }
	use(id) { if (!(this.left[id] > 0)) return false; this.left[id]--; return true; }
	// Three you haven't got. The first time, one of them always has a button
	offer(random = Math.random) {
		const pool = ids.filter((id) => !this.has(id)), out = []; if (!this.owned.size) { const g = pool.filter((id) => upgrades[id].gadget); out.push(g[Math.floor(random() * g.length)]); }
		while (out.length < 3) { const rest = pool.filter((id) => !out.includes(id)); if (!rest.length) break; out.push(rest[Math.floor(random() * rest.length)]); }
		return out;
	}
	// How it drives now, from how it drove to begin with
	tune(base) { return { engineAccel: base.engineAccel * (this.has('blower') ? 1.2 : 1), maxSpeed: base.maxSpeed * (this.has('blower') ? 1.1 : 1), grip: base.grip * (this.has('tyres') ? 1.18 : 1) }; }
	// How much speed has to go in one hit before anybody leaves through the windscreen
	get hold() { return this.has('belts') ? 15.5 : 10.9; }
	get bonus() { return this.has('rack') ? .25 : 0; }
	get knock() { return this.has('plates') ? .5 : 1; }
	get head() { return this.has('taxi') ? 5 : 0; }
}
