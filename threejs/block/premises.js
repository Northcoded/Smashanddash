import * as THREE from 'three';
import {batch} from './store.js';
import {jobs} from './spree.js';
import {strike,cracks} from './breach.js';
import {restore} from './destruction.js';
import {dress} from './town.js';

const clear=new THREE.MeshStandardMaterial({color:0x4d767e,metalness:.3,roughness:.09,transparent:true,opacity:.34,depthWrite:false,envMapIntensity:1.6});

export function premises(scene,fixed,near,broken) {
	return jobs.slice(1).map(site=>{
		const root=new THREE.Group(),roof=new THREE.Group();
		root.position.set(site.x,0,site.z);
		// Local +Z points out towards the street.
		root.rotation.y=Math.atan2(-site.dx,-site.dz);
		scene.add(root); root.add(roof);
		const room=batch(root),shell=batch(roof);
		function solid(u,v,w,d,h,color) {
			const {x,z}=site.at(u,v),a=site.dx?d:w,b=site.dx?w:d;
			fixed(x,.15+h/2,z,a,h,b);
			near.push(new THREE.Box3(new THREE.Vector3(x-a/2,0,z-b/2),new THREE.Vector3(x+a/2,.15+h,z+b/2)));
			room.box(u,.15+h/2,-v,w,h,d,color);
		}
		// Everything but the walls gives way if you hit it hard enough. draw(b) builds the piece, in the same coordinates as solid()
		const fragile=[];
		function breakable(kind,u,v,w,d,h,draw) {
			const {x,z}=site.at(u,v),a=site.dx?d:w,b=site.dx?w:d;
			const collider=fixed(x,.15+h/2,z,a,h,b),part=new THREE.Group(),bits=batch(part),panes=[];
			draw(bits,(x,y,z,w,h,d)=>{
				const pane=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),clear);
				pane.position.set(x,y,z); part.add(pane); panes.push([x,y,z,w,h,d,0x9adce6,true]);
			});
			bits.finish(); root.add(part);
			const box=new THREE.Box3(new THREE.Vector3(x-a/2,0,z-b/2),new THREE.Vector3(x+a/2,.15+h,z+b/2)); near.push(box);
			fragile.push({part,collider,kind,x,z,box,axis:a<b?'x':'z',cracks:cracks(part,u,-v,w,h,d)});
			// The drawing's in the building's own space. The pieces are in the world's
			broken?.panel(fragile.at(-1),[...bits.boxes,...panes],(x,z)=>site.at(x,-z),!!site.dx);
		}
		// The shop's own colour, washed out by twenty summers
		const wash=new THREE.Color(site.color).lerp(new THREE.Color(0xffe6d2),.5).getHex();
		const gold=0xecc47c,ink=0x1c2530;
		const tile=site.id==='bank'?0xc9bb9f:site.id==='liquor'?0x9d7653:0x779c97;
		room.box(0,.16,-8,16.6,.04,16,tile);
		for(let i=-7;i<=7;i++) {
			room.box(i,.182,-8,.018,.003,16,ink);
			room.box(0,.182,-8+i,16,.003,.018,ink);
		}
		room.box(0,.19,-1.2,4,.01,2,site.color);
		for(const s of [-1,1]) {
			room.box(2.1*s,.19,-7,.08,.01,14,gold);
			room.box(7.9*s,.47,-8,.12,.6,15,ink);
			room.box(7.9*s,2.8,-8,.12,.08,15,gold);
			for(let i=0;i<5;i++) room.box(7.9*s,1.8,-1.5-i*3,.13,2,.12,gold);
		}
		solid(0,15.7,16.5,.4,4.6,wash);
		for(const s of [-1,1]) {
			solid(8.15*s,8,.3,15.9,4.6,wash);
			breakable('window',s*5.4,.22,5.4,.4,3.1,(b,pane)=>{
				b.box(s*5.4,.48,-.22,5.4,.66,.4,ink);
				b.box(s*5.4,.85,-.2,5.4,.09,.46,gold);
				b.box(s*5.4,3.07,-.22,5.4,.36,.4,ink);
				for(let i=0;i<4;i++) b.box(s*(2.84+i*1.707),1.9,-.2,.11,2.02,.16,gold);
				pane(s*5.4,1.89,-.2,5.12,1.99,.05);
			});
			if(site.id==='liquor') {
				for(let n=0;n<4;n++) breakable('shelf',6.8*s,3.5+n*3,1,2.96,2.4,b=>{
					b.box(6.8*s,1.35,-3.5-n*3,1,2.4,2.96,0x573627);
					for(let j=0;j<4;j++) for(let i=n*7;i<n*7+7;i++) {
						const c=[0x668649,0xc79040,0x5c1820][(i+j)%3];
						b.box(6.16*s,.52+j*.5,-2.4-i*.4,.22,.31,.21,c);
						b.box(6.16*s,.73+j*.5,-2.4-i*.4,.09,.12,.09,gold);
					}
				});
			} else if(site.id==='jewels') {
				for(const v of [5.5,10]) breakable('window',4*s,v,4,1,1,(b,pane)=>{
					b.box(4*s,.65,-v,4,1,1,ink);
					pane(4*s,1.4,-v+.47,4,.5,.05);
					pane(4*s,1.4,-v-.47,4,.5,.05);
					b.box(4*s,1.17,-v,3.9,.04,.94,0x86e6ee);
					for(let i=-1;i<=1;i++) b.box(4*s+i,1.34,-v,.27,.24,.27,gold);
				});
			} else {
				breakable('crate',5*s,6,5,1,1.2,b=>{
					b.box(5*s,.75,-6,5,1.2,1,0x6d4434);
					b.box(5*s,1.38,-6,5.1,.1,1.18,gold);
					for(let i=0;i<4;i++) {
						const x=s*(3+i*1.32);
						b.box(x,2,-6,.1,1.4,.1,gold);
						b.box(x,1.67,-6.2,.46,.4,.18,ink);
						b.box(x,1.67,-6.1,.38,.3,.03,0x7799a9);
					}
					b.box(s*5,2.68,-6,5,.12,.18,gold);
				});
				shell.box(7.5*s,2,.44,.8,4,.95,0xf6ecd6);
			}
		}
		solid(0,14,4,1.5,3,ink);
		const vault=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,.22,24),new THREE.MeshStandardMaterial({color:gold}));
		vault.rotation.x=Math.PI/2;vault.position.set(0,1.7,-13.2);root.add(vault);
		room.box(0,1.7,-13,1.4,.15,.2,ink);
		shell.box(0,4.85,-8,16.7,.4,16.4,0x4a4458);
		shell.box(0,3.97,.28,16.6,1.7,.8,site.color);
		shell.box(0,3.14,.7,16.6,.09,.12,gold);
		room.finish();shell.finish();
		dress(roof,16.6,5,.72,site.id==='liquor'?'amber':site.id==='bank'?'mint':'cyan','pink');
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
			b.box(0,.22,0,.82,.4,.6,color);b.box(0,.23,0,.12,.42,.62,ink);
			b.finish().emissive.setHex(color).multiplyScalar(.36);
			const ring=new THREE.Mesh(new THREE.RingGeometry(.83,.94,32),new THREE.MeshBasicMaterial({color}));
			ring.rotation.x=-Math.PI/2;group.add(ring);group.userData.ring=ring;
			return group;
		});
		const replayParts=[roof,...tokens,...fragile.flatMap(item=>[item.part,item.cracks])];
		return {site,roof,tokens,fragile,replayParts,
		smash:(world,car,v,effects,chaos,actor)=>strike(fragile,world,car,v,near,effects,chaos,site.name,actor),
		reset(){broken?.reset(fragile); restore(fragile,near);},
		update(open,h){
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
