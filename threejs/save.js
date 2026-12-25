// What carries over between jobs: money, unlocked gadgets, best scores. Kept in this browser.
export class Save {
	constructor() {
		this.data = { cash: 0, owned: [], best: {} };
		try {
			const old = JSON.parse(localStorage.getItem('smashanddash') ?? '{}');
			if (old.corner_store) this.data.best.corner_store = old.corner_store;   // from before the garage
			else Object.assign(this.data, old);
		} catch { /* private window: play on without saving */ }
		// For trying things out: ?cash=20000
		const extra = Number(new URLSearchParams(location.search).get('cash'));
		if (extra > 0) this.data.cash = Math.max(this.data.cash, extra);
	}

	write() { try { localStorage.setItem('smashanddash', JSON.stringify(this.data)); } catch { /* as above */ } }
	owns(id) { return this.data.owned.includes(id); }

	buy(g) {
		if (this.owns(g.id) || this.data.cash < g.price) return false;
		this.data.cash -= g.price;
		this.data.owned.push(g.id);
		this.write();
		return true;
	}

	finish(id, stars, total) {
		const old = this.data.best[id] ?? { stars: 0, total: 0 };
		this.data.best[id] = { stars: Math.max(old.stars, stars), total: Math.max(old.total, total) };
		this.data.cash += total;
		this.write();
		return this.data.best[id];
	}
}
