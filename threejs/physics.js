// Rapier setup. Rapier's WebAssembly has to load before anything else touches physics.
import RAPIER from '@dimforge/rapier3d-compat';

export async function createPhysics() {
	await RAPIER.init();
	// Gravity matches the Godot project's default (9.8 m/s²).
	return new RAPIER.World({ x: 0.0, y: -9.8, z: 0.0 });
}

export { RAPIER };
