// IDs match the four police slots and the radio bank. Partners trade the wheel after a drop.
export const patrol = [
	{ name:'Dale', pace:6.2, lead:.21, brake:13, trip:4.6, lunge:8.5 },
	{ name:'Kit', pace:5.8, lead:1.14, brake:11, trip:6, lunge:0 },
	{ name:'Len', pace:5.3, lead:.04, brake:15, trip:5.3, lunge:10 },
	{ name:'Walt', pace:4.1, lead:1.85, brake:8, trip:14, lunge:0 }
];
export const driverFor = (unit, drops) => unit*2 + ((unit+drops)%2);
export function plan(id, distance, speed, side, ahead) {
	const lead = patrol[id].lead;
	if (id===0 && speed>7 && distance<16) {
		// Aim outside the rear quarter, then close in when alongside.
		return { tactic:'pinch', forward:-1.4, lateral:Math.sign(side || 1)*(distance<5 ? .4 : 2.25) };
	}
	if (id===1) return { tactic:'cut', forward:Math.min(19,speed*lead), lateral:distance>9 ? -2.5:0 };
	if (id===3 && speed>6 && ahead>3 && Math.abs(side)<6)
		return { tactic:'block', forward:ahead, lateral:0 };
	return { tactic:id===3?'intercept':id===2?'ram':'tail', forward:Math.min(32,speed*lead), lateral:0 };
}
export function pursuitSpeed(id, distance) {
	return id===3 && distance>12 ? 3.25 : patrol[id].pace;
}

// A borrowed car stays in the fleet, using its original dynamic body and collision shape.
export function steerLoan(body, aim, dt) {
	const pos=body.translation(), r=body.rotation(), v=body.linvel();
	const yaw=2*Math.atan2(r.y,r.w), x=aim.x-pos.x, z=aim.z-pos.z;
	const turn=Math.atan2(x,z)-yaw;
	const angle=Math.atan2(Math.sin(turn),Math.cos(turn));
	const speed=Math.min(16,Math.hypot(x,z)*1.8)*Math.max(.1,Math.cos(angle));
	const k=Math.min(1,dt*2);
	body.setAngvel({x:0,y:Math.max(-2,Math.min(2,angle*3)),z:0},true);
	body.setLinvel({x:v.x+(Math.sin(yaw)*speed-v.x)*k,y:v.y,z:v.z+(Math.cos(yaw)*speed-v.z)*k},true);
}

export function findLoan(officer, parked, visible) {
	let closest=null, best=17;
	for (const c of parked) {
		if (c.borrower!=null || !c.body.isSleeping()) continue;
		const pos=c.body.translation(), d=officer.pos.distanceTo(pos);
		if (d<best && visible(officer.pos,pos)) { closest=c; best=d; }
	}
	return closest;
}

export function releaseLoan(unit) {
	if (unit.loan) delete unit.loan.borrower;
	unit.loan=null;
	unit.search=null;
}

// Split up after a real collision. If one cruiser was blocking, leave it
// broadside for a beat while its partner backs out of the lane.
export function splitPatrol(a,b) {
	const blocker=a.blockTime>0?a:b.blockTime>0?b:null;
	for(const unit of [a,b]) {
		unit.blockTime=unit.back=unit.stuck=unit.jam=0;
		unit.regroup={age:0,hold:unit===blocker ? .78 : unit===b && !blocker ? .38 : 0,
			left:unit===a,reverse:unit!==blocker};
	}
	return blocker;
}

export function regroupCommand(unit,dt) {
	const r=unit.regroup;
	if(!r) return;
	r.age+=dt;
	if(r.age<r.hold) return {handbrake:true};
	const elapsed=r.age-r.hold;
	if(elapsed>=1.08) {unit.regroup=null; return;}
	const down=r.reverse && elapsed<.64;
	const left=down?r.left:!r.left;
	return {up:!down,down,left,right:!left,handbrake:false};
}

// Len commits to a straight shot through a fragile entrance when the target
// is directly behind it. Only the normal solver contact can break the panel.
export function rushEntrance(p,you,f,speed,panels) {
	if(speed<7 || Math.abs(f.x)<.87 || (you.x-p.x)*f.x<=0) return false;
	for(const panel of panels) {
		if(panel.damage===1 || !['window','shutter'].includes(panel.kind)) continue;
		const dx=panel.x-p.x;
		if(dx*f.x<=0 || Math.abs(dx)>12 || (you.x-panel.x)*f.x<=0 || Math.abs(you.x-panel.x)>8) continue;
		const crossing=p.z+dx*f.z/f.x;
		if(Math.abs(crossing-panel.z)<1.65 && Math.abs(you.z-panel.z)<2.5) return true;
	}
	return false;
}
