// Cap the total number of shaded pixels even when the browser spans a 4K TV.
// Keep the HUD at CSS resolution.
export function pixelRatio(width, height, dpr, quality) {
	// Phones have far more pixels than they need to look sharp, and no fan
	if (quality === 'phone') return Math.min(dpr, 2, Math.sqrt(820000 / Math.max(1, width * height)));
	const pixels = quality === 'high' ? 3686400 : quality === 'low' ? 921600 : 2900000;
	// Draw it bigger than it's shown where there's room in the budget. Nothing smooths an edge or a far-off sign like more pixels.
	// Resolution below takes it back down on a machine that can't keep up
	return Math.min(quality === 'low' ? Math.min(dpr, 1) : quality === 'high' ? 2 : 1.5, Math.sqrt(pixels / Math.max(1,width*height)));
}

// Evaluate a whole window of presentation intervals. Isolated shader compiles,
// tab switches and intentional hitstop shouldn't resize all the render targets.
export class Resolution {
	constructor(target = 52) {
		this.target = target;
		this.scale = 1;
		this.reset();
	}
	reset() {
		this.elapsed = this.count = this.slow = this.fast = 0;
		this.cooldown = 1;
	}
	sample(seconds) {
		if (!(seconds > 0) || seconds > .25) return false;
		if (this.cooldown > 0) { this.cooldown -= seconds; return false; }
		this.elapsed += seconds;
		this.count++;
		if (seconds > 1/this.target) this.slow++;
		if (this.elapsed < 1 || this.count < 8) return false;
		const late = this.slow / this.count;
		this.fast = late < .03 && this.count / this.elapsed > 58 ? this.fast+1 : 0;
		this.elapsed = this.count = this.slow = 0;
		const old = this.scale;
		if (late > .09) this.scale = Math.max(.65,old-.12);
		else if (this.fast >= 8) this.scale = Math.min(1,old+.06);
		if (this.scale === old) return false;
		this.reset();
		return true;
	}
}

// A slow frame must not start an unbounded string of catch-up frames.
export function frameTime(seconds) {
	return Math.max(0, Math.min(seconds, .06));
}

// Keep the previous road image paired with its world-to-texture matrix.
// Reserve separate frames for the high-detail car's cube faces.
export class Reflections {
	constructor() { this.reset(); }
	reset() { this.age = Infinity; this.cube = 0; }
	next(seconds, wet, high) {
		this.age += seconds;
		this.cube += seconds;
		const overdue = high && this.cube >= .1 && this.age < .1;
		if (wet && !overdue && this.age >= 1/30 - .001) {
			this.age = 0;
			return 'road';
		}
		if (high && this.cube >= 1/15 - .001 && (!wet || this.age < .1)) {
			this.cube = 0;
			return 'car';
		}
	}
}

// Measure wall time before any simulation clamp. Only used with the P overlay.
export class FrameWindow {
	constructor() {
		this.times=new Float64Array(180);
		this.sorted=new Float64Array(180);
		this.reset();
	}
	reset() { this.count=this.cursor=0; }
	add(seconds) {
		this.times[this.cursor]=seconds*1000;
		this.cursor=(this.cursor+1)%this.times.length;
		this.count=Math.min(this.times.length,this.count+1);
	}
	summary() {
		if(!this.count) return '';
		this.sorted.set(this.times);
		const a=this.sorted.subarray(0,this.count).sort();
		return 'p95 '+a[Math.ceil(.95*a.length)-1].toFixed(1)+' ms · worst '+a[a.length-1].toFixed(1)+' ms';
	}
}
