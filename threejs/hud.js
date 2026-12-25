// On-screen display: goal, bag, timer, meters, pop-up messages and the result card.
const $ = (id) => document.getElementById(id);
const money = (n) => `$${n.toLocaleString('en-US')}`;

export class Hud {
	update(s) {
		$('goal').textContent = s.goal;
		$('goal').hidden = !s.goal;
		$('prompt').textContent = s.prompt;
		$('prompt').hidden = !s.prompt;
		$('hint').hidden = s.phase !== 'arrive';
		const playing = s.phase === 'rob' || s.phase === 'escape';
		$('bag').hidden = !playing;
		$('bagCash').textContent = `${money(s.bag)} / ${money(s.limit)}`;
		$('bagFill').style.width = `${(s.bag / s.limit) * 100}%`;
		$('timer').hidden = !playing;
		$('timer').textContent = s.copsHere ? (s.copsLeft ? `COPS × ${s.copsLeft}` : 'CLEAR!') : `0:${String(Math.ceil(s.time ?? 0)).padStart(2, '0')}`.replace('0:60', '1:00');
		$('timer').className = s.copsHere ? (s.copsLeft ? 'cops' : 'clear') : (s.time ?? 99) < 15 ? 'low' : '';
		const [label, value, kind] = s.held ? ['BREAKING FREE', s.free, 'good'] : s.bust > 0.02 ? ['BUSTED', s.bust, 'bad'] : s.clear > 0.02 ? ['GETTING AWAY', s.clear, 'good'] : s.nerve > 0.2 ? ['CLERK REACHING FOR ALARM', s.nerve, 'bad'] : ['', 0, ''];
		$('gadget').hidden = !s.gadget;
		if (s.gadget) { $('gadgetName').textContent = s.gadget.name; $('gadgetLeft').textContent = s.left[s.gadget.id] ? `× ${s.left[s.gadget.id]}` : 'Empty'; }
		$('meter').hidden = !label || !playing;
		$('meter').className = kind;
		$('meterLabel').textContent = label;
		$('meterFill').style.width = `${Math.min(1, value) * 100}%`;
	}

	toast(text, bad = false) {
		const t = document.createElement('div');
		t.className = bad ? 'toast bad' : 'toast';
		t.textContent = text;
		$('toasts').replaceChildren(t);
	}

	pop(text) {
		const p = document.createElement('div');
		p.className = 'pop';
		p.textContent = text;
		p.addEventListener('animationend', () => p.remove());
		$('bag').append(p);
	}

	result(r) {
		$('result').hidden = !r;
		if (!r) return;
		$('resultTitle').textContent = !r.escaped ? 'Busted!' : r.bag ? 'Got away!' : 'Got away with nothing';
		$('stars').replaceChildren(...[1, 2, 3].map((n) => {
			const s = document.createElement('span');
			s.textContent = '★';
			s.className = n <= r.stars ? 'on' : '';
			s.style.animationDelay = `${n * 0.18}s`;
			return s;
		}));
		const row = (a, b, on = true) => {
			const d = document.createElement('div');
			d.className = on ? 'row' : 'row off';
			for (const t of [a, b]) { const s = document.createElement('span'); s.textContent = t; d.append(s); }
			return d;
		};
		$('rows').replaceChildren(
			row(`Bag: ${money(r.bag)} of ${money(r.limit)}`, money(r.pay)),
			...r.bonuses.map((b) => row(b.text, b.met ? money(b.bonus_cash) : 'Missed', b.met)),
			...(r.wrecks ? [row(`Cops wrecked: ${r.wrecked}`, money(r.wrecks))] : []),
			...(r.cut ? [row(`Crew lost: ${r.lost}`, `-${money(r.cut)}`)] : []),
			row('Total take', money(r.total)),
		);
		$('best').textContent = `Best: ${money(r.best.total)}`;
	}

	// The garage: spend what you've banked on gadgets.
	garage(defs, save, fresh) {
		$('cash').textContent = money(save.data.cash);
		$('shop').replaceChildren(...defs.map((g, i) => {
			const own = save.owns(g.id), b = document.createElement('button');
			b.className = own ? (g.id === fresh ? 'own fresh' : 'own') : save.data.cash >= g.price ? 'can' : 'cant';
			for (const [tag, text] of [['b', `${i + 1}. ${g.name}`], ['small', g.text], ['i', own ? 'Unlocked' : money(g.price)]]) { const e = document.createElement(tag); e.textContent = text; b.append(e); }
			b.addEventListener('click', () => this.onBuy?.(i));
			return b;
		}));
	}
}
