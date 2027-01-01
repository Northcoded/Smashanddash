// What the show says: the time, the place, and the line under it. Words only, so the tests can run it. Nobody swears on television.
const AVENUES = ['HARBOUR', 'PALM'], STREETS = ['NINTH', 'THIRD'];
// Where you are, the way a dispatcher would say it
export const corner = ({ x, z }) => `${STREETS[z >= 0 ? 1 : 0]} & ${AVENUES[x >= 0 ? 1 : 0]}`;
// The night starts at 11:31. A minute goes by every seven seconds you play, and a quarter of an hour between jobs
export function clock(seconds, drops = 0) {
	const m = (23 * 60 + 31 + Math.floor(seconds / 7) + drops * 14) % 1440, h = Math.floor(m / 60);
	return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
export const places = { corner_store: 'QUICK STOP, PALM AVENUE', liquor: 'LAST CALL LIQUOR, THIRD STREET', jewels: 'LUSTRE JEWELS, HARBOUR AVENUE', bank: 'UNION BANK, NINTH STREET' };
// On the card before a job: somebody who was there
export const quotes = {
	corner_store: ['They said they were the health inspector', 'He paid for the gum. Just the gum', 'They asked if I do bags', 'I thought it was my break'],
	liquor: ['They asked what goes with duct tape', 'I carded them. They were proud', 'Gary let them in', 'They took the crates and left a tip'],
	jewels: ['They asked if the swan comes in a bag', 'One of them proposed to me', 'They tried it on first', 'He said it was for his mother. All of it'],
	bank: ['They took the door. The actual door', 'They waited in line', 'They used the pen and took the pen', 'They asked about our savings rate'],
};
export const lines = {
	arrive: { corner_store: 'FOUR CUSTOMERS. NO SHOPPING LIST', liquor: 'IT IS PAST CLOSING. THEY KNOW', jewels: 'JUST BROWSING', bank: 'HERE TO MAKE A WITHDRAWAL' },
	run: { corner_store: 'SUSPECTS STOLE A CASH MACHINE', liquor: 'SUSPECTS LEFT WITH THE STOCK ROOM', jewels: 'SUSPECTS HAVE THE SWAN', bank: 'SUSPECTS TOOK THE VAULT DOOR' },
	plain: ['SUSPECTS ARE ARGUING ABOUT THE RADIO', 'SUSPECTS HAVE MISSED THE EXIT', 'SUSPECTS BELIEVE THIS IS GOING WELL'],
	fly: ['HAS LEFT THE VEHICLE', 'WAS NOT WEARING A SEATBELT', 'IS BETWEEN VEHICLES', 'TOOK THE WINDSCREEN WITH HIM'],
	air: 'THEY CAN SEE YOUR BALD SPOT FROM UP HERE',
	spikes: 'THAT WAS ALL FOUR TYRES',
};
// On the kerb, hands up, telling it to the camera
export const excuses = {
	any: ['“I WANT IT NOTED THAT I WAS DRIVING WELL”', '“IS THIS LIVE? HI MUM”', '“WE WERE BRINGING IT BACK”', '“THE OTHER GUY DID IT. HIM. WITH THE FACE”', '“I HAVE NEVER MET THESE PEOPLE”', '“CAN WE DO THAT AGAIN? I BLINKED”'],
	corner_store: ['“NEVER SEEN THAT CASH MACHINE BEFORE”', '“IT FOLLOWED US OUT”'],
	liquor: ['“IT IS A LARGE PARTY”', '“THOSE ARE FOR PERSONAL USE”'],
	jewels: ['“THE SWAN CAME WILLINGLY”', '“IT WAS LIKE THAT WHEN WE GOT IT”'],
	bank: ['“WHAT DOOR”', '“IT WAS A VERY LOOSE DOOR”'],
};
// Never the same one twice in a row
export function picker(random = Math.random) {
	const last = new Map();
	return (key, list) => { const from = list.length > 1 ? list.filter((q) => q !== last.get(key)) : list, q = from[Math.floor(random() * from.length)]; last.set(key, q); return q; };
}
// One caption at a time, and not one after another. A big moment can push in front of a small one
export class Captions {
	constructor(gap = 7) { Object.assign(this, { gap, left: 0, rest: 0, weight: 0, now: null }); }
	ask(title, line, weight = 1, time = 4.2) {
		if (this.left > 0 ? weight <= this.weight : this.rest > 0 && weight < 2) return false;
		Object.assign(this, { left: time, weight, now: { title, line } }); return true;
	}
	update(dt) { if (this.left > 0) { this.left -= dt; if (this.left <= 0) { this.now = null; this.rest = this.gap; } } else this.rest = Math.max(0, this.rest - dt); return this.now; }
	clear() { this.left = this.rest = 0; this.now = null; }
}
