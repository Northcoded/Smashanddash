import * as THREE from 'three';
import { batch, hang, lintel } from './store.js';
import { cv } from './kit.js';
import { dress } from './town.js';
import { headline } from './signs.js';
import { MID } from './layout.js';
import { strike, cracks } from './breach.js';
import { restore } from './destruction.js';
import { Spans } from './spans.js';

export function makeGarage(scene,fixed,walls,broken) {
	const roof=new THREE.Group(), base=new THREE.Group(), marquee=new THREE.Group();
	scene.add(roof,base,marquee);
	const structure=batch(base), top=batch(roof), sign=batch(marquee);
	const items=[], parts=[roof], steel=0x31454b, cream=0xf2dcb0, yellow=0xf6ae34;
	function panel(kind,x,z,w,h,d) {
		const box=new THREE.Box3(new THREE.Vector3(x-w/2,0,z-d/2),new THREE.Vector3(x+w/2,h+.15,z+d/2));
		const collider=fixed(x,.15+h/2,z,w,h,d);
		walls.push(box);
		if(kind==='wall') { structure.box(x,.15+h/2,z,w,h,d,0x8cc4bd); return; }
		const part=new THREE.Group(), b=batch(part);
		scene.add(part);
		if(kind==='shutter') {
			b.box(x,1.86,z,w,3.42,d,0x60767b);
			for(let i=0;i<13;i++) b.box(x,.32+i*.26,z,w+.05,.04,d,steel);
			for(const y of [.52,.78]) b.box(x,y,z,w+.06,.11,d,yellow);
			for(let i=-2;i<=2;i++) b.box(x,2.42,z+i,w+.06,.31,.75,0x172c34);
		} else if(kind==='crate') {
			b.box(x,.73,z,w,1.16,d,0xab6332);
			for(const s of [-1,1]) b.box(x,.73,z+s*.48,w+.04,1.2,.08,cream);
		} else {
			b.box(x,1.86,z,w,3.42,d,yellow);
			for(let i=0;i<5;i++) b.box(x,.3+i*.32,z,w+.03,.14,d+.03,steel);
		}
		b.finish();
		const marks=cracks(part,x,z,w,h,d);
		parts.push(part,marks);
		items.push({kind,x,z,box,collider,part,cracks:marks,axis:'x'});
		broken?.panel(items.at(-1),b.boxes);
	}
	for(const side of [-1,1]) {
		const z=MID+side*3.59;
		panel('wall',-13.8,MID+side*7.41,21.6,4.5,.36);
		for(const x of [-24.42,-3.18]) panel('shutter',x,z,.36,3.42,6.60);
		panel('crate',-13,z+side*1.2,1.15,1.16,1.2);
		for(const x of [-24.42,-3.18]) panel('post',x,MID+side*7.14,.44,3.42,.36);
		for(const x of [-19,-10]) {
			structure.box(x,.175,z,5,.045,2.9,0x414647);
			for(const edge of [-1,1]) structure.box(x,.21,z+edge*1.35,5,.035,.086,yellow);
			top.box(x,4.96,z,2,.55,2,steel);
			for(let i=0;i<6;i++) top.box(x-.8+i*.3,5.25,z,.11,.06,1.7,0x718080);
		}
	}
	for(const x of [-24.42,-3.18]) panel('post',x,MID,.46,3.42,.43);
	structure.box(-13.8,.15,MID,21.6,.02,14.8,0x6b6560);
	top.box(-13.8,4.64,MID,21.85,.25,15.2,steel);
	for(let i=0;i<17;i++) top.box(-13.8,4.8,MID-7.2+i*.9,21.6,.11,.09,0x516467);
	sign.box(-25,3.77,MID,1.86,.18,15.14,yellow);
	sign.box(-25.24,4.51,MID,.35,1.48,14.95,steel);
	const texture=cv(1536,160,(g,w,h)=>{
		g.fillStyle='#183841'; g.fillRect(0,0,w,h);
		g.fillStyle='#ffae31'; g.fillRect(0,0,w,9); g.fillRect(0,h-9,w,9);
	});
	const face=new THREE.Mesh(new THREE.PlaneGeometry(14.9,1.45),new THREE.MeshBasicMaterial({map:texture}));
	face.rotation.y=-Math.PI/2; face.position.set(-25.43,4.5,MID); marquee.add(face);
	const big=headline([['BELL','bungee',2.8,.92,-4.0,'#ffb52e','#6a3410','face',.15],['★','bungee',1,1.0,-1.75,'#ff4a34','#5c160e','tube'],['AUTO BODY','bungee',6.3,.92,2.5,'#fff0cc','#5a4a34','face',.15]]); big.position.set(-25.44,4.5,MID); big.rotation.y=-Math.PI/2; marquee.add(big);
	const front=new THREE.Group(); front.position.set(-25.42,0,MID); front.rotation.y=-Math.PI/2; marquee.add(front); dress(front,14.95,5.25,.04,'cyan','amber');
	structure.finish(); top.finish(); sign.finish();
	const spans=new Spans('Bell Auto Body');
	spans.items=items;
	const posts=items.filter(item=>item.kind==='post');
	// A bumper can touch both doors and the centre bearing in one step.
	items.sort((a,b)=>Number(b.kind==="post")-Number(a.kind==="post"));
	for(const door of items.filter(item=>item.kind==='shutter')) {
		const {x,z}=door;
		const bearings=posts.filter(post=>post.x===x && Math.abs(post.z-z)<4);
		const beam=lintel(scene,x,4.04,z,7.12);
		hang(broken,spans.add(beam,bearings,{x,y:4.04,z},z<MID ? .16 : .36,door),beam,x,4.04,z,7.12);
	}
	spans.add(marquee,posts.filter(post=>post.x<-20),{x:-25.3,y:4,z:MID},.56,null,'sign');
	parts.push(...spans.parts);
	return {items,parts,spans,
		update(p,crew){
			const under=q=>q.x>-28 && q.x<0 && Math.abs(q.z-MID)<9;
			roof.visible=!under(p) && !crew.some(q=>q.out && under(q.pos));
		},
		smash(world,car,v,effects,chaos,actor) {
			const hit=strike(items,world,car,v,walls,effects,chaos,'Bell Auto Body',actor);
			spans.breakSupport(hit,actor);
		},
		reset(){broken?.reset(items); broken?.reset(spans.rows); restore(items,walls); spans.reset(); roof.visible=true;}
	};
}
