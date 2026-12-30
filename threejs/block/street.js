import * as THREE from 'three';
import { RAPIER } from '../physics.js';
import { GROUP, interactionGroups } from '../groups.js';
import { Ignitions, shove, material, reaction } from './chaos.js';
import { emit, point } from './events.js';

export function stalls(box, ball, cylinder) {
	const steel = 0x879396, oak = 0xa96a36, legs = [-1,1], parts = [];
	for (const s of legs) {
		for (const h of [.38,.58,.78]) parts.push(box(.032,.04,1,s*.31,h,0,steel), box(.64,.04,.032,0,h,s*.5,steel));
		for (const t of legs) parts.push(box(.04,.75,.04,s*.3,.47,t*.47,steel),ball(.083,s*.3,.085,t*.4,0x252426));
	}
	return {
		pump: [[box(.87,.18,.88,0,.09,0,steel),box(.66,1.14,.69,0,.74,0,0xb72719),
			box(.8,.73,.78,0,1.62,0,0xffefcd),box(.86,.12,.84,0,2.03,0,0xcf3521),
			...legs.flatMap(s=>[box(.04,.34,.58,s*.4,1.71,0,0x162329),
				box(.05,.06,.36,s*.41,1.74,0,0x87ebaf),box(.07,1.18,.08,s*.41,.88,.31,0x201f1e),
				box(.08,.12,.31,s*.42,1.36,.21,0xe49826)])], [.44,1.05,.44],62],
		cart: [[...parts,box(.62,.05,1,0,.35,0,steel),box(.68,.07,.07,0,.86,-.49,0xdc3825)], [.34,.44,.53], 16],
		market: [[box(.9,.17,1.9,0,.78,0,oak),
			...legs.flatMap(s=>[box(.8,.73,.1,0,.36,s*.76,oak),box(.07,2.12,.07,-.36,1.06,s*.85,oak)]),
			...Array.from({length:9},(_,i)=>box(1.16,.13,.24,0,2.14,(i-4)*.24,i%2 ? 0xffefbb : 0xc83220)),
			...Array.from({length:21},(_,i)=>ball(.137,(i%3-1)*.28,.95,(Math.floor(i/3)-3)*.265,i%3 ? 0xf39715 : 0x9ec432))], [.46,1.1,.96], 38],
		patio: [[cylinder(.62,.6,.09,.82,0xffe3b3),cylinder(.06,.06,2.14,1.07,steel),cylinder(.1,1,.42,2.12,0x21867c),cylinder(.34,.4,.1,.05,steel)], [.54,1.14,.54],24],
		scaffold: [[...legs.flatMap(s=>[box(1.03,.11,2.2,0,2+s*1.45,0,oak),
			...legs.map(t=>box(.075,3.65,.075,t*.46,1.83,s*.98,steel)),
			...Array.from({length:5},(_,i)=>box(1,.05,.05,0,.98+i*.49,s*.98,steel))])], [.5,1.83,1.1], 65]
	};
}

// Set back from the kerb furniture. Keep the entrance and collection lane clear.
export function setDress(props) {
	// Forecourt on the south end of Quick Stop, clear of its entrance.
	for(const z of [-3.8,-6.6]) props.add("pump",26.45,z);
	for (const s of [-1,1]) {
		const x = s*26.45;
		for (const [kind,z] of [['cart',12],['market',14],['hydrant',15.65],['bin',16.5],['scaffold',18.2],['scaffold',20.55],['pump',22.8],['pump',25.6],['cart',27.35],['patio',-12],['patio',-14.3],['cart',-16.3]]) {
			props.add(kind,x,z);
		}
	}
}

const MAX = 48;
const close = (a,b,r) => (a.x-b.x)**2 + (a.z-b.z)**2 < r*r;
const eligible = p => p.mode === 'up' && !p.hop && !p.cuffed;
function knockDown(p, vx, vy, vz) {
	const v = {x:vx,y:vy,z:vz};
	p.hurt = Math.min(13,Math.hypot(vx,vy,vz)*1.1);
	if (p.r) { p.stand(); p.spill(v); }
	p.flop(v,4,'seat');
}

export function street(scene,world,people,effects,props,car,cops) {
	const ignition=new Ignitions(), flashes=[];
	const detonate=p=>{
		const at=new THREE.Vector3().copy(p.body.translation());
		p.hidden=true;
		p.body.setEnabled(false);
		p.mesh.setMatrixAt(p.i,tmp.matrix.makeScale(0,0,0));
		p.mesh.instanceMatrix.needsUpdate=true;
		flashes.push({at,age:0});
		effects.crashSparks(at);
		effects.bits(at,new THREE.Vector3(0,5,0),28,0xff861e);
		scatter(at,{x:3,z:2},'post',0xb72719);
		for(const q of props.list) {
			if(q.hidden || q===p || !close(at,q.center,6)) continue;
			if(q.kind==='pump') { ignition.arm(q,.32); continue; }
			const kick=shove(at,q.center,6,q.kind==='cart'?19:12);
			if(kick) q.body.setLinvel(kick,true);
		}
		for(const c of [car,...cops.filter(u=>u.on).map(u=>u.car)]) {
			const kick=shove(at,c.group.position,7,6);
			if(!kick) continue;
			const v=c.body.linvel();
			c.body.setLinvel({x:v.x+kick.x,y:v.y+kick.y,z:v.z+kick.z},true);
		}
		for(const person of people.everyone) if(eligible(person)) {
			const kick=shove(at,person.pos,6,13);
			if(kick) knockDown(person,kick.x,kick.y+2,kick.z);
		}
		people.notice(at);
		emit('street.blast',{position:point(at),kind:'pump'});
	};
	const jets = [], loose = [], tmp = new THREE.Object3D();
	function batch(geo, mat, count) {
		const mesh = new THREE.InstancedMesh(geo,mat,count);
		mesh.count = 0;
		mesh.frustumCulled = false;
		scene.add(mesh);
		return mesh;
	}
	const fire=batch(new THREE.IcosahedronGeometry(1,1),new THREE.MeshBasicMaterial({toneMapped:false}),4*9);
	const colors=[0xfff5bb,0xff981b,0xe7410b,0x513e38,0x382f31].map(c=>new THREE.Color(c));
	function burn(dt) {
		fire.count=0;
		for(let i=flashes.length-1;i>=0;i--) {
			const f=flashes[i], t=(f.age+=dt)/.94;
			if(t>=1) {flashes.splice(i,1);continue;}
			for(let j=0;j<9;j++) {
				const a=j*2.4, r=Math.sqrt(t)*(j%3)*.88;
				tmp.position.copy(f.at);
				tmp.position.x+=Math.cos(a)*r;
				tmp.position.z+=Math.sin(a)*r;
				tmp.position.y+=t*(2+j*.57);
				tmp.scale.setScalar((.85+.14*(j%3))*Math.min(1,.35+t*8)*(1-t*t));
				tmp.updateMatrix();
				fire.setColorAt(fire.count,colors[Math.min(4,Math.floor(t*6+j%3*.34))]);
				fire.setMatrixAt(fire.count++,tmp.matrix);
			}
		}
		if(fire.count) fire.instanceMatrix.needsUpdate=fire.instanceColor.needsUpdate=true;
	}
	const pieces = batch(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial(),MAX);
	const rubble = batch(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.74}),MAX);
	function scatter(at,v,kind,color) {
		const [width,height,depth,mass]=({
			window:[.035,.24,.32,.32], shutter:[.12,.22,1.35,5], brick:[.33,.23,.57,6],
			post:[.24,.65,.24,7], sign:[.44,.22,1.34,8], shelf:[.32,.18,.21,.8], crate:[.12,.32,.7,2]
		})[kind];
		for(let i=0;i<(kind==='brick'?9:5);i++) {
			if(loose.length===MAX) drop(0);
			const s=i%3-1, row=Math.floor(i/3);
			const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
				.setTranslation(at.x,at.y+row*(height+.03),at.z+s*(depth+.04))
				.setLinvel(v.x*.47+row-1,1.4+row,v.z*.47+s*2)
				.setAngvel({x:3+s,y:row-3,z:2*s}).setLinearDamping(.38).setAngularDamping(.8));
			world.createCollider(RAPIER.ColliderDesc.cuboid(width/2,height/2,depth/2)
				.setMass(mass).setRestitution(.23).setCollisionGroups(interactionGroups(GROUP.DEBRIS,GROUP.WORLD|GROUP.DEBRIS|GROUP.CAR)),body);
			loose.push({body,time:14,struck:mass<1,scale:new THREE.Vector3(width,height,depth),color:new THREE.Color(color).multiplyScalar(.78+i%3*.12)});
		}
		jolt(at,v);
	}
	// Everything near a wall jumps when it goes
	function jolt(at,v) {
		for(const q of props.list) if(!q.hidden && !q.spent && close(q.center,at,2.6))
			q.body.setLinvel({x:v.x*.48,y:3,z:v.z*.48},true);
		people.notice(at);
	}
	// A piece of building landing on someone. True if it got them
	function flatten(t,v,r=.45) {
		const person=people.everyone.find(p=>eligible(p) && close(p.pos,t,r));
		if(!person) return false;
		knockDown(person,v.x*.55,2.7,v.z*.55);
		return true;
	}
	const spray = batch(new THREE.OctahedronGeometry(1),new THREE.MeshBasicMaterial({color:0xbcecff, transparent:true,opacity:.72,depthWrite:false}),4*56);
	function drop(i) {
		world.removeRigidBody(loose[i].body);
		loose.splice(i,1);
	}
	function burst(at,v,fruit) {
		for (let i=0;i<10;i++) {
			if (loose.length === MAX) drop(0);
			const a = i*2.4, x = Math.sin(a), z = Math.cos(a), r = fruit ? .13 : .18;
			const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
				.setTranslation(at.x+x*.5,at.y+.4+i*.06,at.z+z*.5)
				.setLinvel(v.x*.38+x*3,2+i%4,v.z*.38+z*3).setLinearDamping(.38).setAngularDamping(.65));
			world.createCollider(RAPIER.ColliderDesc.ball(r).setMass(fruit ? .4 : 1.8).setRestitution(.46)
				.setCollisionGroups(interactionGroups(GROUP.DEBRIS,GROUP.WORLD|GROUP.DEBRIS|GROUP.CAR)),body);
			loose.push({body,r,fruit,time:12,color:new THREE.Color(fruit ? (i%3 ? 0xff9315 : 0xb9d737) : (i%2 ? 0x24252a : 0xb19c73))});
		}
	}
	function impact(p) {
		const v = p.body.linvel(), speed = Math.hypot(v.x,v.z,v.y);
		const why = reaction(p,speed);
		if (!why) return;
		if(why==='ignite') {
			if(ignition.arm(p,.18)) effects.crashSparks(new THREE.Vector3().copy(p.center));
			return;
		}
		p.spent = true;
		if(why==='roll' && speed>3) {
			const gain=Math.min(1.45,17/speed);
			if(gain>1) p.body.setLinvel({x:v.x*gain,y:v.y,z:v.z*gain},true);
		}
		const at = new THREE.Vector3().copy(p.body.translation());
		if (why === 'jet') {
			if (jets.length === 4) jets.shift();
			jets.push({x:p.x,y:p.y,z:p.z,age:0});
		}
		if (why === 'fruit' || why === 'trash') burst(at,v,why==='fruit');
		if (why === 'collapse' || why === 'fruit' || why === 'glass') {
			p.hidden = true;
			p.body.setEnabled(false);
			p.mesh.setMatrixAt(p.i,tmp.matrix.makeScale(0,0,0));
			p.mesh.instanceMatrix.needsUpdate = true;
			effects.bits(at,new THREE.Vector3(v.x*.4,3,v.z*.4),20,why==='glass'?0xbceaff:0xb58248);
			if(p.kind==='scaffold') {
				scatter(at,v,'shutter',0x78888d);
				scatter(at.clone().setY(at.y+1.2),v,'crate',0xaa6b36);
			}
			// Pass the shove to the next support once. The next physics step
			// decides whether that neighbour gives way.
			for (const q of props.list) if (q!==p && !q.hidden && !q.spent && close(at,q.body.translation(),2.7)) {
				const t = q.body.translation(), k = Math.min(6,Math.max(3.6,speed*.65));
				const d = Math.hypot(t.x-at.x,t.z-at.z)||1;
				q.body.setLinvel({x:(t.x-at.x)*k/d,y:2,z:(t.z-at.z)*k/d},true);
			}
		}
		people.notice(at);
		emit('street.impact',{kind:p.kind,material:material(p.kind),reaction:why,position:point(at),speed});
	}
	function update(dt) {
		ignition.step(dt,detonate);
		if(flashes.length || fire.count) burn(dt);
		if (!jets.length && !loose.length) return;
		const live = people.everyone;
		spray.count = 0;
		for (let j=jets.length-1;j>=0;j--) {
			const jet = jets[j];
			jet.age += dt;
			if (jet.age > 6) { jets.splice(j,1); continue; }
			const power = Math.min(1,jet.age*6,6-jet.age);
			for (let i=0;i<56;i++) {
				const f = (i/56+jet.age*.82)%1, a = i*2.4;
				tmp.position.set(jet.x+Math.sin(a)*f*f*1.5,jet.y+f*(1-f)*16*power,jet.z+Math.cos(a)*f*f*1.5);
				tmp.scale.set(.105,.12+Math.abs(f-.5)*.48,.105).multiplyScalar(power);
				tmp.updateMatrix();
				spray.setMatrixAt(spray.count++,tmp.matrix);
			}
			if (power < .5) continue;
			for (const p of live) if (eligible(p) && close(jet,p.pos,1)) knockDown(p,3,10,-2);
			// Props already synced their centres this step. Avoid a WASM
			// translation call per object per active hydrant.
			for (const group of [props.list,loose]) for (const q of group) {
				if (q.hidden) continue;
				const t = q.center ?? q.body.translation();
				if (t.y < 1.5 && close(t,jet,1.1)) q.body.setLinvel({x:3*(t.x-jet.x)+1,y:10,z:3*(t.z-jet.z)-1},true);
			}
		}
		if (spray.count) spray.instanceMatrix.needsUpdate = true;
		rubble.count = pieces.count = 0;
		for (let i=loose.length-1;i>=0;i--) {
			const q = loose[i], t = q.body.translation();
			if ((q.time -= dt) <= 0) { drop(i); continue; }
			if (q.time<1 && !q.fading) {
				q.fading=true;
				q.body.collider(0).setEnabled(false);
				q.body.setEnabled(false);
			}
			if (!q.fading && q.fruit && t.y < .45) {
				const p = live.find(p=>eligible(p) && p.vel.lengthSq()>3 && close(p.pos,t,.44));
				if (p) { knockDown(p,p.vel.x,3.4,p.vel.z); drop(i); continue; }
			}
			tmp.position.copy(t);
			if(q.scale) {
				if(!q.struck && t.y<1.65 && q.time>13) {
					const v=q.body.linvel();
					if(v.x*v.x+v.z*v.z+Math.min(0,v.y)**2>24) {
						const person=live.find(p=>eligible(p) && close(p.pos,t,.38+q.scale.x*.5));
						if(person) { q.struck=true; knockDown(person,v.x*.55,2.7,v.z*.55); }
					}
				}
				tmp.quaternion.copy(q.body.rotation());
				tmp.scale.copy(q.scale).multiplyScalar(Math.min(1,q.time));
				tmp.updateMatrix();
				rubble.setColorAt(rubble.count,q.color);
				rubble.setMatrixAt(rubble.count++,tmp.matrix);
				tmp.quaternion.identity();
				continue;
			}
			tmp.scale.setScalar(q.r*Math.min(1,q.time));
			tmp.updateMatrix();
			pieces.setColorAt(pieces.count,q.color);
			pieces.setMatrixAt(pieces.count++,tmp.matrix);
		}
		if(rubble.count) rubble.instanceMatrix.needsUpdate=rubble.instanceColor.needsUpdate=true;
		if (pieces.count) pieces.instanceMatrix.needsUpdate = pieces.instanceColor.needsUpdate = true;
	}
	function reset() {
		ignition.reset();
		flashes.length=fire.count=0;
		while (loose.length) drop(loose.length-1);
		jets.length = rubble.count = pieces.count = spray.count = 0;
	}
	return {impact,update,reset,scatter,jolt,flatten,replayMeshes:[pieces,spray,rubble,fire]};
}
