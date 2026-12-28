// Run (await import('./contact-check.js')).checkContacts() in Quick Stop.
import { Doll } from './doll.js';
import { REST } from './figure.js';
import { kinds } from './cars80.js';

export function checkContacts() {
	const car={x:0,z:0,fx:0,fz:1,y:0,half:kinds.wagon.L/2,vx:0,vz:0,spin:0,shape:kinds.wagon};
	const panel={min:{x:0,z:-10,y:0},max:{x:.08,z:10,y:8}};
	const results={};
	for(const scenario of ['wall','side','roof','rear']) {
		const wall=scenario==='wall', lateral=wall || scenario==='side';
		const world={floor:()=>0,walls:wall?[panel]:[],cars:wall?[]:[car],poles:[],awnings:[],slip:.5};
		const points=Float64Array.from(REST.flatMap(([x,y,z])=>[
			x+(lateral?-2:0),y+(lateral?.05:2),z+(scenario==='rear'?-1.7:0)
		]));
		const doll=new Doll(points,1,lateral?{x:25,y:0,z:3}:{x:0,y:-8,z:0});
		doll.t=1;
		let supported=0,peak=0;
		for(let frame=0;frame<300;frame++) {
			doll.update(1/60,world);
			if(doll.support) supported++;
			peak=Math.max(peak,doll.thud);
			if(!points.every(Number.isFinite)) throw Error('Invalid pose in '+scenario);
			for(let i=0;i<points.length;i+=3) {
				if(wall && points[i]>0) throw Error('Passed through panel');
				if(scenario==='side' && points[i]>0 && points[i+1]<.9) throw Error('Passed through wagon');
			}
		}
		if(!lateral && !supported) throw Error('Missed wagon in '+scenario);
		if(peak<4 || !doll.roadContact || doll.speed>.8) throw Error('Failed to land in '+scenario);
		results[scenario]={peak,supported};
	}
	return results;
}
