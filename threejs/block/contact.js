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
