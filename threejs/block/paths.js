// Closed segment against expanded walking bounds. Reject distant boxes before division.
export function obstructed(boxes,a,b,y,yb,grow) {
	const dx=b.x-a.x, dy=yb-y, dz=b.z-a.z;
	const x0=Math.min(a.x,b.x), x1=Math.max(a.x,b.x);
	const z0=Math.min(a.z,b.z), z1=Math.max(a.z,b.z);
	for (const {min,max} of boxes) {
		const l=min.x-grow, r=max.x+grow, f=min.z-grow, h=max.z+grow;
		if (l<=r && (x1<l || x0>r) || f<=h && (z1<f || z0>h)) continue;
		let low=0, high=1;
		if (Math.abs(dx)<1e-6) {
			if (a.x<l || a.x>r) continue;
		} else {
			const u=(l-a.x)/dx, v=(r-a.x)/dx;
			low=Math.max(low,Math.min(u,v)); high=Math.min(high,Math.max(u,v));
			if (low>high) continue;
		}
		if (Math.abs(dz)<1e-6) {
			if (a.z<f || a.z>h) continue;
		} else {
			const u=(f-a.z)/dz, v=(h-a.z)/dz;
			low=Math.max(low,Math.min(u,v)); high=Math.min(high,Math.max(u,v));
			if (low>high) continue;
		}
		if (Math.abs(dy)<1e-6) {
			if (y>=min.y && y<=max.y) return true;
		} else {
			const u=(min.y-y)/dy, v=(max.y-y)/dy;
			if (Math.max(low,Math.min(u,v))<=Math.min(high,Math.max(u,v))) return true;
		}
	}
	return false;
}

export function queued(t,positions,fx,fz) {
	for(const o of positions) {
		const rx=o.x-t.x, rz=o.z-t.z, ahead=rx*fx+rz*fz;
		if(ahead>0 && ahead<11 && Math.abs(rx*fz-rz*fx)<2.2) return true;
	}
	return false;
}
