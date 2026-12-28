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

// Drive through the west workshop from the alley. Run only on an idle test page.
export function checkBreach(game = window.game) {
	const { garage, events, car, world }=game;
	if (!garage || game.fading) throw Error('Load Quick Stop and wait for the fade.');
	game.restart();
	const count=world.bodies.len(), hits=[];
	const record=event=>hits.push(event.detail.kind);
	events.addEventListener('building.breached',record);
	try {
		car.place(-.1,-2.85,Math.PI/2);
		car.body.setLinvel({x:-25,y:0,z:0},true);
		for(let i=0;i<140;i++) game.step(1/60);
		if(hits.filter(k=>k==='shutter').length!==2 || car.group.position.x>-24)
			throw Error('Bay blocked after '+hits.join(', '));
		if(world.bodies.len()-count>48) throw Error('Debris overflow');
	} finally {
		events.removeEventListener('building.breached',record);
		game.restart();
	}
	if(garage.items.some(p=>p.damage || !p.part.visible || !p.collider.isEnabled()) || world.bodies.len()!==count)
		throw Error('Restart failed to restore workshop');
	return hits;
}
