// Seat zero always has a keyboard fallback. Start joins a free passenger seat.
// A on an unassigned pad pairs it with the wheel instead. Keep button edges
// between frames so one press never becomes two actions during physics substeps.
const blank = () => ({ up: false, down: false, left: false, right: false, handbrake: false, action: false, send: false, nitro: false, oil: false });
export class Controls {
	constructor() {
		this.keys = blank();
		this.seats = [null, null, null, null];
		this.previous = new Map();
		this.commands = [this.keys, null, null, null];
	}
	clear() {
		Object.assign(this.keys, blank(), { last: undefined });
		delete this.keys.steer;
		this.commands = [this.keys, null, null, null];
	}
	poll(pads, notify = () => {}) {
		const live = new Map(pads.filter(p => p && p.connected !== false).map(p => [p.index, p]));
		for (const id of this.previous.keys()) if (!live.has(id)) this.previous.delete(id);
		this.seats.forEach((id, i) => {
			if (id !== null && !live.has(id)) {
				this.seats[i] = null;
				notify(i, false);
			}
		});
		this.commands = [this.keys, null, null, null];
		for (const [id, pad] of live) {
			const on = n => !!pad.buttons[n]?.pressed;
			const old = this.previous.get(id) ?? [];
			const edge = n => on(n) && !old[n];
			this.previous.set(id, pad.buttons.map(b => b.pressed));
			let i = this.seats.indexOf(id);
			if (i < 0) {
				if (edge(9)) i = this.seats.indexOf(null, 1);
				else if (edge(0) && this.seats[0] === null) i = 0;
				if (i < 0) continue;
				this.seats[i] = id;
				notify(i, true);
				this.commands[i] = i ? blank() : this.keys;
				continue;
			}
			if (edge(8)) {
				this.seats[i] = null;
				notify(i, false);
				continue;
			}
			const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
			const cmd = {
				up: on(12) || y < -.35 || on(7), down: on(13) || y > .35 || on(6),
				left: on(14) || x < -.32, right: on(15) || x > .32,
				handbrake: on(2), action: edge(0), send: edge(3), nitro: edge(1), oil: edge(5)
			};
			// The stick steers by degrees. Left is positive, the way the car counts it
			if (Math.abs(x) > .14 && !on(14) && !on(15)) cmd.steer = -Math.sign(x) * ((Math.abs(x) - .14) / .86) ** 1.35;
			if (i === 0) { for (const k in blank()) cmd[k] ||= this.keys[k]; if (this.keys.left || this.keys.right) { delete cmd.steer; cmd.last = this.keys.last; } }
			this.commands[i] = cmd;
		}
		return this.commands;
	}
	consume() {
		for (const c of [this.keys, ...this.commands]) if (c) c.action = c.send = c.nitro = c.oil = false;
	}
}
