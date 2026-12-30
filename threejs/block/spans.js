import { resolve } from './destruction.js';
import { emit } from './events.js';

// A span can lose either bearing. The first impact owns the delayed event.
// Only visibility changes during replay. The simulation owns the countdown.
export class Spans {
	constructor(building) {
		this.building=building;
		this.rows=[];
		this.parts=[];
	}
	add(part,supports,position,delay,door=null,kind='brick') {
		this.parts.push(part);
		const row={part,supports,position,delay,door,kind,state:'standing'};
		this.rows.push(row);
		return row;
	}
	breakSupport(hit,actor) {
		if(!hit) return;
		for(const row of this.rows) {
			if(row.state!=='standing' || !row.supports.includes(hit)) continue;
			row.state='pending';
			row.left=row.delay;
			row.actor=actor;
		}
	}
	step(dt,walls,chaos) {
		for(const row of this.rows) {
			if(row.state!=='pending' || (row.left-=dt)>1e-8) continue;
			row.state='down';
			row.part.visible=false;
			const {door,kind,position,actor}=row;
			const direction=position.x<-20 ? -1 : 1;
			if(door?.wall) {
				if(door.damage!==1) resolve(door,{damage:1,broken:true},walls);
				door.wall.owner.collapse(door,this.items,{x:direction,z:0});
			} else if(door && door.damage!==1) {
				resolve(door,{damage:1,broken:true},walls);
				chaos.scatter({...position,y:2.7},{x:direction*4,z:0},'shutter',0x60767b);
			}
			const sign=kind==='sign';
			if(row.wall) row.wall.owner.collapse(row,null,{x:direction,z:0});
			else for(const offset of sign ? [-5,0,5] : [-1.25,1.25]) {
				chaos.scatter({...position,z:position.z+offset},{x:direction*3,z:offset},kind,sign?0xf6ae34:0xaf5036);
			}
			emit('building.collapse',{building:this.building,actor,position:{...position},kind});
		}
	}
	reset() {
		for(const row of this.rows) {
			row.state='standing';
			row.part.visible=true;
		}
	}
}
