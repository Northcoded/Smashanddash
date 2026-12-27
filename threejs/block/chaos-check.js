// Run from the browser console on an idle Quick Stop page. Resets the run.
export function checkChaos(game = window.game) {
	const { car, events, props, world } = game;
	const market = props.list.find(p => p.x > 0 && p.kind === 'market');
	if (!market || game.fading) throw Error('Load Quick Stop and wait for the fade to finish.');
	const hits = [];
	const record = e => hits.push(e.detail.kind);
	const advance = n => { for (let i = 0; i < n; i++) game.step(1/60); };
	game.restart();
	const initial = world.bodies.len();
	events.addEventListener('street.impact', record);
	try {
		car.place(26.45,7,Math.PI);
		car.body.setLinvel({x:0,y:0,z:21},true);
		advance(65);
		for (const kind of ['cart','market','hydrant','bin','scaffold']) {
			if (!hits.includes(kind)) throw Error('Missing reaction from ' + kind);
		}
		if (!market.hidden || hits.filter(k=>k==='market').length!==1) throw Error('Market failed to break once');
		if (!game.people.everyone.every(p=>p.f.p.every(Number.isFinite))) throw Error('Invalid pose');
		advance(100);
	} finally {
		events.removeEventListener('street.impact',record);
		game.restart();
	}
	if (market.hidden || world.bodies.len()!==initial) throw Error('Restart left debris or missing props');
	return { hits, bodiesAfterReset:initial };
}
