// Cache static candidates in 5 m cells. Rebuild after a breach or restoration.
// Entries keep wall order so corners resolve consistently.
export class WallCells {
	constructor() { this.cells=new Map(); }
	reset() { this.cells.clear(); }
	at(walls,x,z) {
		if(this.count!==walls.length || this.source!==walls) {
			this.reset(); this.count=walls.length; this.source=walls;
		}
		const i=Math.floor(x/5), j=Math.floor(z/5), key=i*65536+j;
		let cell=this.cells.get(key);
		if(!cell) {
			cell=walls.filter(b=>b.max.x>=i*5-1 && b.min.x<=i*5+6 && b.max.z>=j*5-1 && b.min.z<=j*5+6);
			this.cells.set(key,cell);
		}
		return cell;
	}
}

// Entry face of a solid extending down to street level. Keep the incoming
// face even if the end of the step has crossed the entire panel.
export function wallFace(x,y,z,px,py,pz,b,r) {
	const l=b.min.x-r,h=b.max.x+r,f=b.min.z-r,k=b.max.z+r,top=b.max.y+r;
	if((x<l && px<l)||(x>h && px>h)||(z<f && pz<f)||(z>k && pz>k)||(y>top && py>top)) return;
	let t=-1,face=-1;
	if(px<=l && x>l) { t=(l-px)/(x-px); face=0; }
	if(px>=h && x<h) { t=(h-px)/(x-px); face=1; }
	if(pz<=f && z>f && (f-pz)/(z-pz)>t) { t=(f-pz)/(z-pz); face=2; }
	if(pz>=k && z<k && (k-pz)/(z-pz)>t) { t=(k-pz)/(z-pz); face=3; }
	if(py>=top && y<top && (top-py)/(y-py)>t) { t=(top-py)/(y-py); face=4; }
	if(face>=0) {
		const a=px+(x-px)*t,c=pz+(z-pz)*t;
		if(a<l-1e-7 || a>h+1e-7 || c<f-1e-7 || c>k+1e-7 || py+(y-py)*t>top+1e-7) return;
	} else if(x<l || x>h || z<f || z>k || y>top) return;
	const depth=Math.min(x-l,h-x,z-f,k-z,top-y);
	if(face<0) face=depth===x-l?0:depth===h-x?1:depth===z-f?2:depth===k-z?3:4;
	const d=face===0?x-l:face===1?h-x:face===2?z-f:face===3?k-z:top-y;
	if(d<=0) return;
	return {nx:face===0?-1:face===1?1:0,ny:face===4?1:0,nz:face===2?-1:face===3?1:0,d};
}

// The same for something hung in the air, which has an underside too: a sign, a ledge, the kit on a roof
export function knobFace(x,y,z,px,py,pz,b,r) {
	const at=[x,y,z],was=[px,py,pz],lo=[b.min.x-r,b.min.y-r,b.min.z-r],hi=[b.max.x+r,b.max.y+r,b.max.z+r];
	let t=-1,axis=-1,side=0;
	for(let i=0;i<3;i++) {
		if((at[i]<=lo[i] && was[i]<=lo[i]) || (at[i]>=hi[i] && was[i]>=hi[i])) return;
		if(was[i]<=lo[i]) { const k=(lo[i]-was[i])/(at[i]-was[i]); if(k>t) {t=k;axis=i;side=-1;} }
		if(was[i]>=hi[i]) { const k=(hi[i]-was[i])/(at[i]-was[i]); if(k>t) {t=k;axis=i;side=1;} }
	}
	if(axis>=0) {
		for(let i=0;i<3;i++) { const q=was[i]+(at[i]-was[i])*t; if(q<lo[i]-1e-7 || q>hi[i]+1e-7) return; }
	} else {
		// Already in it: out by the shortest way
		let least=Infinity;
		for(let i=0;i<3;i++) {
			if(at[i]-lo[i]<least) {least=at[i]-lo[i];axis=i;side=-1;}
			if(hi[i]-at[i]<least) {least=hi[i]-at[i];axis=i;side=1;}
		}
	}
	const d=side<0?at[axis]-lo[axis]:hi[axis]-at[axis];
	if(d<=0) return;
	return {nx:axis===0?side:0,ny:axis===1?side:0,nz:axis===2?side:0,d};
}

export function carSide(x,z,c,r) {
	const dx=x-c.x,dz=z-c.z;
	if(dx*dx+dz*dz>12) return;
	const a=dx*c.fx+dz*c.fz,s=dx*c.fz-dz*c.fx;
	const da=c.half+r-Math.abs(a),ds=.92+r-Math.abs(s);
	if(da<=0 || ds<=0) return;
	const sign=(da<ds?a:s)<0?-1:1;
	return da<ds ? {nx:c.fx*sign,nz:c.fz*sign,d:da} : {nx:c.fz*sign,nz:-c.fx*sign,d:ds};
}

// Match the bonnet, sloped glass, roof and boot of each body style.
export function carHeight(c,a) {
	const m=c.shape;
	if(!m) return (c.y??0)+(Math.abs(a+.15)<1.05?1.42:.98);
	const front=a>m.roof[0], i=front?0:1;
	const amount=Math.min(1,Math.max(0,(a-m.roof[i])/(m.base[i]-m.roof[i])));
	return (c.y??0)+m.H+((front?m.hood:m.deck)-m.H)*amount;
}

// The way round a stopped car. Pushing somebody along its side isn't enough: walking diagonally into
// the far door, the push and the pull cancel out and they hover there for good. Returns where to head first.
// open(x,z) says whether a corner can be stood on: another car's bumper may be in the way.
export function roundCar(from,to,c,r,open=()=>true) {
	const L=c.half+r, W=.92+r, frame=p=>[(p.x-c.x)*c.fx+(p.z-c.z)*c.fz,(p.x-c.x)*c.fz-(p.z-c.z)*c.fx];
	const cuts=(p,q)=>{
		let low=0,high=1;
		for(const [i,size] of [[0,L-.08],[1,W-.08]]) {
			const d=q[i]-p[i];
			if(Math.abs(d)<1e-9) { if(Math.abs(p[i])>=size) return false; continue; }
			const u=(-size-p[i])/d,v=(size-p[i])/d;
			low=Math.max(low,Math.min(u,v)); high=Math.min(high,Math.max(u,v));
		}
		return low<high;
	};
	const a=frame(from),b=frame(to);
	if(!cuts(a,b)) return to;
	const corners=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j])=>[i*(L+.12),j*(W+.12)]), far=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
	const shut=corners.map(k=>!open(c.x+k[0]*c.fx+k[1]*c.fz,c.z+k[0]*c.fz-k[1]*c.fx));
	let best=null,least=Infinity;
	for(let i=0;i<4;i++) {
		const k=corners[i];
		if(shut[i] || cuts(a,k)) continue;
		// Straight on from this corner, or by way of one of its neighbours
		for(const n of [null,(i+1)%4,(i+3)%4]) {
			const via=n===null ? null : corners[n];
			if(n!==null && shut[n] || cuts(via ?? k,b)) continue;
			const length=far(a,k)+(via ? far(k,via)+far(via,b) : far(k,b));
			if(length<least) { least=length; best=k; }
		}
	}
	return best ? {x:c.x+best[0]*c.fx+best[1]*c.fz,z:c.z+best[0]*c.fz-best[1]*c.fx} : to;
}
