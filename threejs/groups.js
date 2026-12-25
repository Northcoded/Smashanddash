// Physics collision groups for Rapier.
// Each collider has a membership (the group it's in) and a filter (the groups it collides with).
// Two colliders collide only when each one's filter includes the other's membership.
//   World: collides with everything.
//   Car:   collides with the world and other cars. Crew pass through it.
//   Debris: rubble and knocked-over props. Collides with everything.
//   Crew:  collides with the world and debris only, so ragdoll parts don't tangle with each other or the car.
export const GROUP = { WORLD: 1, CAR: 2, CREW: 4, DEBRIS: 8 };
export const ALL = GROUP.WORLD | GROUP.CAR | GROUP.CREW | GROUP.DEBRIS;

// Rapier packs membership into the high 16 bits and the filter into the low 16 bits.
export function interactionGroups(membership, filter) {
	return ((membership << 16) | filter) >>> 0;
}
