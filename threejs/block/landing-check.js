// From the console on /threejs/block/, run
// (await import('./landing-check.js')).checkLandings()
// Uses isolated bodies and never moves the live crew.
import { Doll } from './doll.js';
import { REST } from './figure.js';
import { cast } from './personality.js';

export function checkLandings() {
	let total = 0, slowest = 0;
	const world = { floor: () => 0, walls: [], cars: [], poles: [], awnings: [] };
	for (const role of cast) for (const hz of [30, 60, 144]) for (const spin of [-9, 0, 8]) for (const slip of [.35, .62]) {
		const p = new Float64Array(REST.flat());
		for (let i = 1; i < p.length; i += 3) p[i] += 1.8;
		const doll = new Doll(p, 1, { x: 4, y: 5, z: 6 }, { x: spin, y: 2, z: 0 }, role.flight);
		doll.role = role;
		doll.t = 0;
		world.slip = slip;
		let braced = false;
		while (doll.age < 14 && doll.still <= .5) {
			doll.update(1 / hz, world);
			if (!p.every(Number.isFinite)) throw Error('Invalid joint position');
			braced ||= doll.bracing;
		}
		if (!braced || doll.still <= .5) throw Error(`Landing failed for ${role.name} at ${hz} Hz, spin ${spin}, friction ${slip}`);
		slowest = Math.max(slowest, doll.age);
		total++;
	}
	return { total, slowest };
}
