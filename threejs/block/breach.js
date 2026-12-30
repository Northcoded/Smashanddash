import * as THREE from 'three';
import { emit, point } from './events.js';
import { contactHit, impact, materials, resolve } from './destruction.js';

export function cracks(part,x,z,width,height,depth) {
	const marks=new THREE.Group();
	const mat=new THREE.MeshBasicMaterial({color:0x301e18});
	const alongX=width<depth;
	for(const side of [-1,1]) for(let i=0;i<6;i++) {
		const line=new THREE.Mesh(new THREE.BoxGeometry(.038,.39,.038),mat);
		const shift=i%2 ? .08 : 0;
		line.scale.y=Math.min(1,height/2.5);
		line.position.set(x+(alongX?side*(width/2+.035):shift),(.47+i*.32)*line.scale.y,z+(alongX?shift:side*(depth/2+.035)));
		line.rotation[alongX?'x':'z']=(i%2?1:-1)*.44;
		marks.add(line);
	}
	marks.visible=false;
	part.add(marks);
	return marks;
}

// Where the front of the thing meets the panel, not the nearest bit of wall to the middle of it
function aim(at,pos,v,wall,box) {
	const n=wall.x?'x':'z', u=wall.along, k=(at[n]-pos[n])/(v[n]||1e-6);
	if(k>0 && k<.5) at[u]=Math.min(box.max[u],Math.max(box.min[u],pos[u]+v[u]*k));
	at.y=.95;
}
// The first knock leaves its cracks where it landed
function mark(item,at,wall) {
	if(!item.cracks) return;
	item.cracks.position[wall.along]=THREE.MathUtils.clamp(at[wall.along]-item[wall.along],-wall.L/2+.3,wall.L/2-.3);
}

// Rubble caught between the bumper and the wall can take the whole hit without the car ever touching the wall. It still counts
const nose=new THREE.Vector3();
function pinned(item,car,v) {
	const now=car.body.linvel(), speed=Math.hypot(v.x,v.z);
	if(item.damage===1 || Math.hypot(v.x-now.x,v.z-now.z)<4) return null;
	nose.copy(car.group.position).addScaledVector(nose.clone().set(v.x/speed,0,v.z/speed),2.5).setY(1);
	return item.box.distanceToPoint(nose)<.8 ? impact(item,v,car.group.position) : null;
}

// Only query actual solver contacts. Mark visibility, collision and walking bounds together.
export function strike(items,world,car,velocity,walls,effects,chaos,building,actor) {
	if (Math.hypot(velocity.x,velocity.z)<1.9) return;
	const pos=car.group.position;
	for (const item of items) {
		const hit=contactHit(item,car,world,velocity)??pinned(item,car,velocity);
		if(!hit) continue;
		resolve(item,hit,walls);
		const at=item.box.clampPoint(pos,new THREE.Vector3()).setY(1.1), root=item.from??item, wall=root.wall;
		if(wall) aim(at,pos,velocity,wall,item.box);
		const v=new THREE.Vector3(velocity.x*.32,1,velocity.z*.32);
		const m=materials[item.kind];
		effects.bits(at,v,hit.broken?17:5,m.color);
		const detail={building,actor,kind:item.kind,position:point(at),speed:hit.speed,material:m.sound};
		if (!hit.broken) { if(wall) mark(item,at,wall); emit('building.cracked',detail); return; }
		// Clipping the edge of the hole you've just made shouldn't cost you a second time
		car.body.setLinvel(wall?.hot>0 && wall.by===car ? velocity : hit.velocity,true);
		if(wall) { wall.by=car; wall.owner.breach(root,items,at,velocity,car); chaos.jolt(at,velocity); }
		else chaos.scatter(at,velocity,item.kind,m.color);
		if(item.kind==='shelf') for(const color of [0xe73521,0xffba22,0x118765]) effects.bits(at,v,6,color);
		emit(building==='Quick Stop' && ['window','shelf'].includes(item.kind)?'store.broken':'building.breached',detail);
		return root;
	}
}
