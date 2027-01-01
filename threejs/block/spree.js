import {CURB,spots,shopWay} from './layout.js';

// Local coordinates are across the frontage and metres into the building.
function site(id,name,x,z,dx,dz,amount,bonus,seconds,delay,hold,color,task) {
	const at=(u,v)=>({x:x+dx*v-dz*u,z:z+dz*v+dx*u});
	const local=p=>({u:(p.z-z)*dx-(p.x-x)*dz,v:(p.x-x)*dx+(p.z-z)*dz});
	const inside=p=>{const {u,v}=local(p);return v>0 && v<16 && Math.abs(u)<8.4;};
	function way(from,to) {
		if(inside(from)===inside(to)) return inside(to)?to:null;
		const {u,v}=local(from), sign=inside(from)?1:-1;
		return at(0,sign*(Math.abs(u)>1.2 || Math.abs(v)>3 ? 2 : -2));
	}
	const loot=[[-4,4],[4,4],[0,8],[0,12]].map(([u,v],i)=>({
		...at(u,v),safe:i===3,amount:i===3?bonus:amount
	}));
	return {id,name,x,z,dx,dz,extra:[[-1.4,2.3],[1.4,2.3],[0,5.6]].map(([u,v])=>at(u,v)),curb:at(0,-6),at,local,inside,way,loot,seconds,delay,hold,color,task};
}
export const jobs=[
	{id:'corner_store',name:'QUICK STOP',extra:[[22.6,-1.4],[22.6,1.4],[19.6,0]].map(([x,z])=>({x,z:CURB.z+z})),curb:CURB,loot:spots,way:shopWay,seconds:16,delay:0,hold:2,task:'GET CASH'},
	site('liquor','LAST CALL',.5,65.4,0,1,450,850,13,0,2,0x862644,'HAUL CRATES'),
	site('jewels','LUSTRE JEWELS',-51.4,3.5,-1,0,700,1400,10,.65,2.5,0x126766,'BREAK CASES'),
	site('bank','UNION BANK',.5,-65.4,0,-1,1100,2500,8,1.6,4,0x223955,'DRILL DEPOSITS')
];
export const nextJob=drops=>jobs[drops%jobs.length];
export const heatFor=drops=>Math.min(4,drops+1);

// A half-road closure on the approach to the drop, with an open lane.
export function checkpoint(drop) {
	const avenue=Math.abs(Math.abs(drop.x)-38)<9;
	const side=Math.sign(avenue?drop.x:drop.z);
	const along=avenue?drop.z:drop.x;
	const lead=along>=0?-24:24;
	const center=(avenue?38:52)*side;
	const position=(lane,offset)=>avenue?
		{x:center+lane*side,z:along+offset}:{x:along+offset,z:center+lane*side};
	return {avenue,strip:position(3.5,lead),van:position(4,lead*.58)};
}
export function onSpikes(p,post) {
	const dx=Math.abs(p.x-post.strip.x),dz=Math.abs(p.z-post.strip.z);
	return (post.avenue?dx:dz)<4.1 && (post.avenue?dz:dx)<1.45;
}
