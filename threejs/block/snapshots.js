import * as THREE from 'three';
import { spares } from './damage.js';

// Only render state crosses this boundary. Never seek a physics body or fire
// gameplay events while scrubbing. One contiguous allocation per frame.
export function snapshots({extra=[],units,clock={now:0},dynamic,people,cars,props,fleet,store,scene,streaks,marks}) {
	const actors = [...people.crew,...people.police,...people.list];
	const meshes = [...new Set(props.list.map(p=>p.mesh))];
	const nodes = units?[units.air,units.rotor,units.beam,units.spot,units.van,units.strip,...extra]:[...extra], seats = [], parts = new Map();
	for (const c of cars) {
		const data=c.body80.userData;
		nodes.push(c.group,c.lean,...c.wheels,...spares(c),...Object.values(data.panes));
		for (const part of [...data.doors,...data.bumpers.values(),...Object.values(data.panels??{})]) {
			nodes.push(part);
			parts.set(part,c.body80);
		}
		data.cabin.seats.forEach((s,i)=>seats.push({s,i,data}));
	}
	const fixtures = store?.replayParts ?? [];
	const F = people.figures;
	const base = nodes.length*9 + seats.length*4;
	const actorWidth = 55;
	const width = dynamic.reduce((n,m)=>n+1+m.instanceMatrix.array.length+m.instanceMatrix.count*3,0) + base + actors.length*actorWidth + fleet.list.length*16 +
		meshes.reduce((n,m)=>n+m.instanceMatrix.array.length,0) + fixtures.length + 3 + cars.length*2 + (units?1:0);
	const make = ()=>({ data:new Float32Array(width),time:0 });
	function write(frame) {
		const a=frame.data;
		let k=0;
		for (const node of nodes) {
			node.position.toArray(a,k);
			node.quaternion.toArray(a,k+3);
			a[k+7]=+node.visible;
			a[k+8]=+(node.parent===scene);
			k+=9;
		}
		for (const {s} of seats) {
			a[k++]=s.x; a[k++]=s.y; a[k++]=s.z; a[k++]=+s.occupied;
		}
		for (const p of actors) {
			a[k]=+p.out;
			if (p.out) {
				a.set(p.f.p,k+1);
				a[k+46]=p.look; a[k+47]=p.nod; a[k+48]=p.toes[0]; a[k+49]=p.toes[1];
				a[k+50]=F.data[p.f.at+3]; a[k+51]=p.f.yell??0; a[k+52]=p.yaw; a[k+53]=Math.floor(F.data[p.f.at+15]); a[k+54]=p.f.lost??0;
			}
			k+=actorWidth;
		}
		for (const c of fleet.list) { c.matrix.toArray(a,k); k+=16; }
		for (const m of meshes) { a.set(m.instanceMatrix.array,k); k+=m.instanceMatrix.array.length; }
		for (const m of dynamic) {
			a[k++]=m.count;
			if (m.count) {
				// Keep fixed offsets for seeking, but skip unused particle slots.
				a.set(m.instanceMatrix.array.subarray(0,m.count*16),k);
				if (m.instanceColor) a.set(m.instanceColor.array.subarray(0,m.count*3),k+m.instanceMatrix.array.length);
			}
			k+=m.instanceMatrix.count*19;
		}
		if(units) a[k++]=units.beam.scale.y;
		for (const m of fixtures) a[k++]=+m.visible;
		a[k++]=marks.n; a[k++]=streaks.n; a[k++]=clock.now;
		for (const c of cars) { const g=c.body80.userData.gore; a[k++]=g?.x??0; a[k++]=g?.y??0; }
	}
	const q=new THREE.Quaternion(), v=new THREE.Vector3(), seat={}, joints=new Float64Array(45);
	function show(frame,next,t) {
		const a=frame.data,b=next.data;
		let k=0;
		for (const node of nodes) {
			const mix=a[k+8]===b[k+8]?t:0;
			node.position.fromArray(a,k).lerp(v.fromArray(b,k),mix);
			node.quaternion.fromArray(a,k+3).slerp(q.fromArray(b,k+3),mix);
			node.visible=!!a[k+7];
			const parent=parts.get(node);
			if (parent && node.parent===scene && !a[k+8]) {
				parent.localToWorld(node.position);
				node.quaternion.premultiply(parent.getWorldQuaternion(q));
			}
			k+=9;
		}
		for (const {data,i} of seats) {
			seat.x=a[k++]; seat.y=a[k++]; seat.z=a[k++]; seat.occupied=!!a[k++];
			data.poseSeat(i,seat);
		}
		F.begin();
		for (const p of actors) {
			if (a[k]) {
				const mix=b[k]?t:0;
				for (let j=0;j<45;j++) joints[j]=a[k+1+j]+(b[k+1+j]-a[k+1+j])*mix;
				const f=p.f;
				F.data[f.at+3]=a[k+50]; F.data[f.at+15]=F.data[f.at+15]%1+a[k+53];   // blood only once there is some
				F.show({at:f.at,g:f.g,made:f.made,row:f.row,p:joints,lost:a[k+54],yell:a[k+51]+(b[k+51]-a[k+51])*mix},
					{size:p.size,headYaw:a[k+46]+(b[k+46]-a[k+46])*mix,headNod:a[k+47]+(b[k+47]-a[k+47])*mix,toeL:a[k+48],toeR:a[k+49]});
			}
			k+=actorWidth;
		}
		F.end();
		for (const c of fleet.list) { c.matrix.fromArray(a,k); k+=16; }
		for (const m of meshes) {
			const attr=m.instanceMatrix;
			attr.array.set(a.subarray(k,k+attr.array.length));
			attr.needsUpdate=true;
			k+=attr.array.length;
		}
		for (const m of dynamic) {
			m.count=a[k++];
			if (m.count) for (const attr of [m.instanceMatrix,m.instanceColor]) if (attr) {
				const j=attr===m.instanceMatrix?k:k+m.instanceMatrix.array.length;
				attr.array.set(a.subarray(j,j+m.count*attr.itemSize));
				attr.needsUpdate=true;
			}
			k+=m.instanceMatrix.count*19;
		}
		if(units) { units.beam.scale.y=a[k]+(b[k]-a[k])*t; k++; }
		for (const m of fixtures) m.visible=!!a[k++];
		marks.geo.setDrawRange(0,Math.min(a[k++],marks.capacity)*6);
		streaks.rewind(a[k++]);
		// Explosions only need telling what time it is
		clock.now=a[k]+(b[k]-a[k])*t; k++;
		for (const c of cars) { c.body80.userData.gore?.set(a[k],a[k+1]); k+=2; }
	}
	function subject(frame,index,out,head=false) {
		if (index<0) return false;
		const offset=base+index*actorWidth;
		if (!frame.data[offset]) return false;
		out.fromArray(frame.data,offset+(head?1:25));
		return true;
	}
	// Where one of the recorded objects was
	const place=(frame,node,out)=>out.fromArray(frame.data,nodes.indexOf(node)*9);
	// Where the traffic was
	const traffic=frame=>fleet.list.map((c,i)=>{ const k=base+actors.length*actorWidth+i*16; return {x:frame.data[k+12],z:frame.data[k+14]}; });
	return {width,make,write,place,traffic,show,subject,actors,yaw:(a,index)=>a.data[base+index*actorWidth+52]};
}
