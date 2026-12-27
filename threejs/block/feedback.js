// Times in seconds. Buffer one edge, not an entire held button.
export class UseWindow {
	constructor() { this.reset(); }
	reset() { this.pending = this.grace = 0; }
	tick(dt, pressed, close) {
		this.pending = pressed ? .12 : Math.max(0, this.pending - dt);
		this.grace = close ? .10 : Math.max(0, this.grace - dt);
	}
}
export function freezeTime(speed) {
	return speed < 10 ? 0 : Math.min(.06, .04 + (speed - 10) * .002);
}
export class Guidance {
	constructor() { this.reset(); }
	reset() { this.phase = ''; this.idle = 0; this.best = Infinity; this.count = 0; }
	update(dt, phase, distance, count) {
		if (phase !== this.phase || count !== this.count || distance < this.best - 2) {
			this.idle = 0;
			this.best = distance;
			this.count = count;
			this.phase = phase;
		} else this.idle += dt;
	}
	get stalled() { return this.idle >= 20; }
}
