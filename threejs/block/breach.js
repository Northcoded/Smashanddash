import * as THREE from 'three';
import { emit, point } from './events.js';
import { contactHit, materials, resolve } from './destruction.js';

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

// Only query actual solver contacts. Mark visibility, collision and walking bounds together.
export function strike(items,world,car,velocity,walls,effects,chaos,building,actor) {
	if (Math.hypot(velocity.x,velocity.z)<1.9) return;
	const pos=car.group.position;
	for (const item of items) {
		const hit=contactHit(item,car,world,velocity);
		if(!hit) continue;
		resolve(item,hit,walls);
		const at=item.box.clampPoint(pos,new THREE.Vector3()).setY(1.1);
		const v=new THREE.Vector3(velocity.x*.32,1,velocity.z*.32);
		const m=materials[item.kind];
		effects.bits(at,v,hit.broken?17:5,m.color);
		const detail={building,actor,kind:item.kind,position:point(at),speed:hit.speed,material:m.sound};
		if (!hit.broken) { emit('building.cracked',detail); return; }
		car.body.setLinvel(hit.velocity,true);
		chaos.scatter(at,velocity,item.kind,m.color);
		if(item.kind==='shelf') for(const color of [0xe73521,0xffba22,0x118765]) effects.bits(at,v,6,color);
		emit(building==='Quick Stop' && ['window','shelf'].includes(item.kind)?'store.broken':'building.breached',detail);
		return item;
	}
}
