// Shared footprint for the shop mesh, physics, pedestrian routes and loot.
// The storefront faces east. Leave a straight lane through the centre to the safe.
export const FRONT = 24.6, MID = 1.75, CURB = { x: 30.2, z: MID };
export const inside = p => p.x >= 12 && p.x < FRONT && Math.abs(p.z - MID) < 7.5;
export const fixtures = [
	// centre x, centre z, width, depth, height, type
	[7.5, MID, 9, 4.2, 4.9, 'stockroom'],
	...[1, -1].flatMap(s => [
		[7.5, MID + s*7.5, 9, .30, 4.6, 'side'],
		[11.80, MID + s*4.725, .4, 5.25, 3.8, 'brick'],
		[3.17, MID + s*4.725, .34, 5.25, 3.8, 'shutter'],
		[18.3, MID + s * 7.5, 12.6, .30, 4.6, 'side'],
		[FRONT - .13, MID + s * 4.65, .26, 6, 3.4, 'window'],
		[17.4, MID + s * 3.05, 4.4, 1, 1.25, 'shelf'],
		[18.4, MID + s * 6.85, 10.6, .85, 2.5, 'fridge']
	]),
	[12.6, MID, 1.2, 2, 1.7, 'safe'],
];
export const spots = [
	{ x: 21.6, z: MID - 4.5, amount: 300 },
	{ x: 21.6, z: MID + 4.5, amount: 300 },
	{ x: 17.5, z: MID, amount: 300 },
	{ x: 14.1, z: MID, amount: 600, safe: true }
];
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Route through the entrance from either side. The aisle ends before the lobby.
export function shopWay(from, dest) {
	const a = inside(from), b = inside(dest);
	if (!a && !b) return null;
	if (a !== b) {
		const approach = { x: a ? 22.4 : 26.5, z: MID };
		if (Math.abs(from.z - MID) > .75 || (a ? from.x < 21.8 : from.x > 27.1)) return approach;
		return { x: b ? 22.4 : 26.5, z: MID };
	}
	return dest;
}
