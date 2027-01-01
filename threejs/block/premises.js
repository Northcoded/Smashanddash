import * as THREE from 'three';
import {batch} from './store.js';
import {jobs} from './spree.js';
import {strike,cracks} from './breach.js';
import {restore} from './destruction.js';
import {dress,knobs} from './town.js';
import {Bench,Room,checkout,prize,seeded} from './fitout.js';
import {LIGHT,furnish,smashable} from './fitted.js';

export function premises(scene,fixed,near,broken,glow) {
	return jobs.slice(1).map(site=>{
		const root=new THREE.Group(),roof=new THREE.Group();
		root.position.set(site.x,0,site.z);
		// Local +Z points out towards the street.
		root.rotation.y=Math.atan2(-site.dx,-site.dz);
		scene.add(root); root.add(roof);
		const room=batch(root),shell=batch(roof);
		// The room's light, measured in the world because that's where the shader is
		const [lamps,shade,much]=LIGHT[site.id],a=site.at(-8,0),z=site.at(8,15.5);
		const light=new Room([Math.min(a.x,z.x),Math.max(a.x,z.x),Math.min(a.z,z.z),Math.max(a.z,z.z)],
			lamps.map(([u,v,power,color])=>{const p=site.at(u,v);return [p.x,3.9,p.z,power,color];}),shade,much);
		// Some of it reaches the people in there, and a little gets out of the door
		for(const [u,v,power,color] of lamps) { const p=site.at(u,v); glow?.push({x:p.x,z:p.z,r:5.5,power:power*.55,color}); }
		function block(u,v,w,d,h) {
			const {x,z}=site.at(u,v),a=site.dx?d:w,b=site.dx?w:d;
			fixed(x,.15+h/2,z,a,h,b);
			near.push(new THREE.Box3(new THREE.Vector3(x-a/2,0,z-b/2),new THREE.Vector3(x+a/2,.15+h,z+b/2)));
		}
		function solid(u,v,w,d,h,color) { block(u,v,w,d,h); room.box(u,.15+h/2,-v,w,h,d,color); }
		// Everything but the walls gives way if you hit it hard enough. draw(b) builds the piece, in the same coordinates as solid()
		const fragile=[];
		function breakable(kind,u,v,w,d,h,draw) {
			const {x,z}=site.at(u,v),a=site.dx?d:w,b=site.dx?w:d;
			const collider=fixed(x,.15+h/2,z,a,h,b),part=new THREE.Group(),bits=new Bench(part,light).at(0,0,0);
			draw(bits); bits.finish(); root.add(part);
			const box=new THREE.Box3(new THREE.Vector3(x-a/2,0,z-b/2),new THREE.Vector3(x+a/2,.15+h,z+b/2)); near.push(box);
			fragile.push({part,collider,kind,x,z,box,axis:a<b?'x':'z',cracks:cracks(part,u,-v,w,h,d)});
			// The drawing's in the building's own space. The pieces are in the world's
			broken?.panel(fragile.at(-1),bits.boxes,(x,z)=>site.at(x,-z),!!site.dx);
		}
		// The shop's own colour, washed out by twenty summers
		const wash=new THREE.Color(site.color).lerp(new THREE.Color(0xffe6d2),.5).getHex();
		const gold=0xecc47c,ink=0x1c2530;
		solid(0,15.7,16.5,.4,4.6,wash);
		for(const s of [-1,1]) {
			solid(8.15*s,8,.3,15.9,4.6,wash);
			breakable('window',s*5.4,.22,5.4,.4,3.1,b=>{
				b.both(s*5.4,.48,-.22,5.4,.66,.4,ink);
				b.both(s*5.4,.85,-.2,5.4,.09,.46,gold);
				b.both(s*5.4,3.07,-.22,5.4,.36,.4,ink);
				for(let i=0;i<4;i++) b.both(s*(2.84+i*1.707),1.9,-.2,.11,2.02,.16,gold);
				b.pane(s*5.4,1.89,-.2,5.12,1.99,.05);
				// The till's right behind it, so it goes when the window does
				if(site.id==='liquor' && s>0) checkout(b.at(5.4,.15,-1.05,Math.PI),2.6,seeded(4),{top:0xc98a4a,body:0x52301c});
			});
			if(site.id==='liquor') for(let n=0;n<4;n++) breakable('shelf',6.8*s,3.5+n*3,1,2.96,2.4,b=>smashable.liquor(b,s,3.5+n*3,n));
			else if(site.id==='jewels') for(const v of [5.5,10]) breakable('window',4*s,v,4,1,1,b=>smashable.jewels(b,s,v));
			else {
				breakable('crate',5*s,6,5,1,1.2,b=>smashable.bank(b,s,6));
				room.box(7.5*s,2,.44,.8,4,.95,0xf6ecd6); block(7.5*s,-.44,.8,.95,3.85);
			}
		}
		solid(0,14,4,1.5,3,ink);
		// Where the heavy things stand, for the shadow under them: across from the left wall, then in from the back
		const under={liquor:[-1,1].flatMap(s=>[[s>0?14.45:.85,.2,1,12.2],[s>0?11.3:1.4,.4,3.6,1.7]]),
			jewels:[-1,1].flatMap(s=>[5.5,10].map(v=>[8.15+4*s-2,15.7-v-.5,4,1])),
			bank:[[.65,9.2,5,1],[10.65,9.2,5,1],[2.05,2.2,2.2,1],[11.65,.75,3,.7]]}[site.id];
		const fit=new Bench(root,light); furnish(site.id,fit,light,block,[[6.15,.9,4,1.6],...under]); fit.finish();
		shell.box(0,4.85,-8,16.7,.4,16.4,0x4a4458);
		shell.box(0,3.97,.28,16.6,1.7,.8,site.color);
		shell.box(0,3.14,.7,16.6,.09,.12,gold);
		room.finish();shell.finish();
		dress(roof,16.6,5,.72,site.id==='liquor'?'amber':site.id==='bank'?'mint':'cyan','pink');
		const lid=(u,v,w,d,y,h)=>{const p=site.at(u,v),a=site.dx?d:w,b=site.dx?w:d;knobs.push(Object.assign(new THREE.Box3(new THREE.Vector3(p.x-a/2,y-h/2,p.z-b/2),new THREE.Vector3(p.x+a/2,y+h/2,p.z+b/2)),{on:roof}));};
		lid(0,8,16.7,16.4,4.85,.4); lid(0,-.28,16.6,.8,3.97,1.7);
		const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;
		const ctx=canvas.getContext('2d');
		ctx.fillStyle='#ffecbb';ctx.textAlign='center';ctx.font='900 104px Georgia';ctx.fillText(site.name,512,100,980);
		const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
		const sign=new THREE.Mesh(new THREE.PlaneGeometry(13,1.5),new THREE.MeshBasicMaterial({map,transparent:true}));
		sign.position.set(0,4,.71);roof.add(sign);
		const tokens=site.loot.map(item=>{
			const {u,v}=site.local(item),group=new THREE.Group(),b=batch(group);
			group.position.set(u,.21,-v);root.add(group);
			const color=item.safe?0xffb728:0x4dffae;
			if(item.safe) {b.box(0,.22,0,.82,.4,.6,color);b.finish();}
			else {const what=new THREE.Group();group.add(what);prize(site.id,what,light,site.loot.indexOf(item));}
			const ring=new THREE.Mesh(new THREE.RingGeometry(.83,.94,32),new THREE.MeshBasicMaterial({color}));
			ring.rotation.x=-Math.PI/2;group.add(ring);group.userData.ring=ring;
			return group;
		});
		const stock=[];let stocked=true;
		root.traverse(m=>{if(m.isMesh && (m.material===light.kept.bottle || m.material===light.kept.goods)) stock.push(m);});
		const replayParts=[roof,...tokens,...fragile.flatMap(item=>[item.part,item.cracks])];
		return {site,roof,tokens,fragile,replayParts,
		smash:(world,car,v,effects,chaos,actor)=>strike(fragile,world,car,v,near,effects,chaos,site.name,actor),
		reset(){broken?.reset(fragile); restore(fragile,near);},
		update(open,h,night=1,at=null){
			light.night(night);
			// Nobody can make out a bottle from two streets off
			const c=site.at(0,8),close=open||!at||Math.hypot(at.x-c.x,at.z-c.z)<48;
			if(close!==stocked) {stocked=close;for(const m of stock) m.visible=close;}
			roof.visible=!open;
			tokens.forEach((token,i)=>{
				const loot=h.loot[i];
				token.visible=open && h.site===site && !loot.taken;
				if(!token.visible) return;
				const progress=loot.safe?h.safeTime/site.hold:site.delay?(loot.work??0)/site.delay:0;
				const ring=token.userData.ring;
				ring.geometry.setDrawRange(0,6*Math.ceil(32*(1-progress)));
				ring.material.color.setHex(progress>0?0xffdd50:loot.safe?0xffb728:0x4dffae);
			});
		}};
	});
}
