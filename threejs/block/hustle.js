// Driving for money. Everything you nearly hit, slide past or go through adds to a pot, and every link makes the whole pot worth more.
// Leave it alone for a moment and it's yours. Hit something hard first and it's gone. No drawing, so the tests can run it.
export const LINK = 3.1, TOP = 8;
export const worth = { miss: 60, slide: 45, tail: 35, smash: 20, glass: 40, wall: 150, air: 80, blast: 250, wreck: 500, oil: 250 };
export const names = { miss: 'NEAR MISS', slide: 'SLIDE', tail: 'ON YOUR TAIL', smash: 'SMASH', glass: 'DISPLAY MODEL', wall: 'NEW DOOR', air: 'AIRBORNE', blast: 'KABOOM', wreck: 'COP CAR WRECKED', oil: 'CHIP FAT' };
export class Hustle {
	constructor() { this.clear(); }
	clear() { this.pot = this.count = this.left = 0; this.kind = ''; this.best = this.best ?? 0; }
	get times() { return Math.min(TOP, 1 + Math.floor(this.count / 3)); }
	get value() { return Math.round(this.pot * this.times); }
	add(kind, k = 1) { this.pot += worth[kind] * k; this.count++; this.left = LINK; this.kind = kind; return this; }
	// Gives back what you've just earned, once the chain runs out
	update(dt) { if (this.left <= 0) return 0; this.left -= dt; if (this.left > 0) return 0; const v = this.value; this.best = Math.max(this.best, v); this.clear(); return v; }
	lose() { const v = this.value; this.clear(); return v; }
}
// Holding a slide winds up a shove. How long it lasts, by how long you held it
export const reward = (held) => held < .5 ? 0 : Math.min(1.15, .3 + held * .42);
// Every so often on the run somebody makes another phone call
export const HEAT = 20;
export const stay = (steps) => 1 + .25 * steps;
// How fast a cop car will go. Far behind, it flies; on your bumper it only just keeps up, so you can always do something about it
export function keen(distance, you, heat = 1) { const far = Math.min(1, Math.max(0, (distance - 9) / 26)); return Math.max(13, (you - 1.2 + heat * .35) * (1 - far) + (28 + heat) * far); }
