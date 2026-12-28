// Threshold is perpendicular speed in m/s. A shallow scrape shouldn't open a wall.
export const materials = {
	window: { threshold: 5, retain: .93, sound: 'glass', color: 0x9adce6 },
	shelf: { threshold: 4, retain: .91, sound: 'wood', color: 0xc59248 },
	shutter: { threshold: 7, retain: .84, sound: 'metal', color: 0x678591 },
	brick: { threshold: 10, retain: .74, sound: 'crash', color: 0xb15033 },
	crate: { threshold: 4, retain: .94, sound: 'wood', color: 0xb77c45 },
	post: { threshold: 9, retain: .78, sound: 'metal', color: 0xe79828 }
};

export function impact(item, velocity, position) {
	const m = materials[item.kind];
	const axis = item.axis;
	const speed = Math.abs(velocity[axis]);
	if ((position[axis]-item[axis])*velocity[axis] >= 0 || speed < m.threshold*.48) return null;
	const damage = Math.min(1, (item.damage || 0) + (speed/m.threshold)**2);
	return { damage, speed, broken: damage >= 1, velocity: { ...velocity, [axis]:velocity[axis]*m.retain } };
}

export function resolve(item, hit, walls) {
	item.damage = hit.damage;
	if (item.cracks) item.cracks.visible = !hit.broken;
	if (!hit.broken) return;
	item.part.visible = false;
	item.collider.setEnabled(false);
	const i = walls.indexOf(item.box);
	if (i >= 0) walls.splice(i,1);
}
export function restore(items, walls) {
	for (const item of items) {
		item.damage = 0;
		if (item.cracks) item.cracks.visible = false;
		item.part.visible = true;
		item.collider.setEnabled(true);
		if (!walls.includes(item.box)) walls.push(item.box);
	}
}

export function mechanicalDamage(car, hit) {
	if (hit.speed < 6) return;
	const zone = Math.abs(hit.at.z)>1.8 ? (hit.at.z>0?'radiator':'exhaust') : 'wheel';
	if(zone==='wheel') { car.side=Math.sign(hit.at.x)||1; car.front=hit.at.z>0; }
	car[zone] = Math.min(1,(car[zone]||0)+(hit.speed-5)/16);
	return zone;
}

export function paneFor(hit) {
	if(hit.speed<10) return null;
	if(Math.abs(hit.at.z)>1.8) return hit.at.z>0?'front':'rear';
	return hit.at.x>0?'right':'left';
}

// The minor axis is the usual surface normal, but the ends of shelves are solid too.
export function contactHit(item,car,world,velocity) {
	const p=car.group.position;
	if (item.damage===1 || item.box.distanceToPoint(p)>3.6) return null;
	let hit=null;
	world.contactPair(car.collider,item.collider,m=>{
		if(!m.numSolverContacts()) return;
		const n=m.normal?.();
		if(n && Math.abs(n.y)>Math.max(Math.abs(n.x),Math.abs(n.z))) return;
		const axis=n ? (Math.abs(n.x)>=Math.abs(n.z)?'x':'z') : item.axis;
		const candidate=impact(axis===item.axis?item:{...item,axis},velocity,p);
		if(candidate && (!hit || candidate.speed>hit.speed)) hit=candidate;
	});
	return hit;
}

// The surviving bolt acts as a pivot. Ignore extra contacts from the same crunch.
export function bumperState(last,hit) {
	if(hit.deep<.16 || last?.age<.24) return last;
	if(hit.deep>=.32 || last) return 'lost';
	return {age:0,side:hit.at.x<0?-1:1,angle:0,rate:hit.deep*3};
}

export function swingBumper(state,dt,speed) {
	state.age+=dt;
	const target=.235+Math.min(1,speed/18)*.083*Math.sin(state.age*17);
	state.rate+=((target-state.angle)*105-state.rate*5)*dt;
	state.angle+=state.rate*dt;
	return -state.side*state.angle;
}
