// No two robberies the same. Each visit may come with something you only find out on the way in. No drawing, so the tests can run it.
// pay: what the small stuff's worth. time: seconds on or off the alarm. more: how many extra piles are lying about.
// hot: the alarm's already ringing. dark: no alarm until you touch something. jackpot: one pile is worth five
export const TWISTS = [
	{ id: 'delivery', name: 'DELIVERY DAY', line: 'DELIVERY DAY  •  EXTRA CASH ON THE FLOOR', more: 3 },
	{ id: 'inside', name: 'INSIDE JOB', line: 'INSIDE JOB  •  SOMEBODY SLOWED THE ALARM', time: 8 },
	{ id: 'hot', name: 'ALARM’S ALREADY RINGING', line: 'SOMEBODY BEAT YOU TO IT  •  COPS COMING, PAYS DOUBLE', hot: true, pay: 2 },
	{ id: 'dark', name: 'POWER CUT', line: 'POWER CUT  •  NO ALARM TILL YOU TOUCH SOMETHING', dark: true },
	{ id: 'jackpot', name: 'JACKPOT', line: 'JACKPOT  •  ONE PILE IS WORTH FIVE. IT’S THE SHINY ONE', jackpot: true },
	{ id: 'payday', name: 'PAYDAY', line: 'PAYDAY  •  MORE MONEY, TWITCHIER ALARM', pay: 1.6, time: -4, more: 1 },
];
export const draw = (last, luck = Math.random()) => { const all = TWISTS.filter((t) => t.id !== last); return all[Math.floor(luck * all.length) % all.length]; };
// What's in the shop tonight. spots: the usual piles. extra: where more could go
export function stock(spots, extra, twist, luck = Math.random()) {
	const t = twist ?? {}, out = spots.map((s) => ({ ...s, taken: false, amount: s.safe ? s.amount : Math.round(s.amount * (t.pay ?? 1) / 10) * 10 }));
	for (const at of extra.slice(0, t.more ?? 0)) out.push({ ...at, amount: Math.round(spots[0].amount * .6 * (t.pay ?? 1) / 10) * 10, taken: false, extra: true });
	if (t.jackpot) { const small = out.filter((s) => !s.safe), s = small[Math.floor(luck * small.length) % small.length]; s.amount *= 5; s.hot = true; }
	return out;
}
// Grab quickly and each one's worth more than the last
export const STREAK = 3;
export const bonus = (n) => 1 + .25 * Math.min(4, n - 1);
