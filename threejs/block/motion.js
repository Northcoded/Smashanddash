// Constant property accesses keep this per-person loop cheap on mobile JS engines.
export function easePose(w,q,dt) {
	const stride=Math.min(1,dt*9), k=Math.min(1,dt*7);
	w.walk+=(q.walk-w.walk)*stride;
	w.run+=(q.run-w.run)*stride;
	w.panic+=(q.panic-w.panic)*k;
	w.fist+=(q.fist-w.fist)*k;
	w.phone+=(q.phone-w.phone)*k;
	w.pocket+=(q.pocket-w.pocket)*k;
	w.carry+=(q.carry-w.carry)*k;
	w.brolly+=(q.brolly-w.brolly)*k;
	w.talk+=(q.talk-w.talk)*k;
	w.dizzy+=(q.dizzy-w.dizzy)*k;
	w.dance+=(q.dance-w.dance)*k;
	w.tada+=(q.tada-w.tada)*k;
	w.cool+=(q.cool-w.cool)*k;
	w.bow+=(q.bow-w.bow)*k;
	w.jelly+=(q.jelly-w.jelly)*k;
	w.strut+=(q.strut-w.strut)*k;
}

// Columns are independent. Rotate in place only after writing the parent bone.
export function tilt(frame,angle) {
	const c=Math.cos(angle), s=Math.sin(angle), y=frame[1], z=frame[2];
	for(let i=0;i<3;i++) {
		const a=y[i], b=z[i];
		y[i]=a*c+b*s;
		z[i]=b*c-a*s;
	}
	return frame;
}
export function yawHead(frame,angle) {
	const c=Math.cos(angle), s=Math.sin(angle), x=frame[0], z=frame[2];
	for(let i=0;i<3;i++) {
		const a=x[i], b=z[i];
		x[i]=a*c-b*s;
		z[i]=b*c+a*s;
	}
	return frame;
}

export function basis() { return [[1,0,0],[0,1,0],[0,0,1]]; }

// Rodrigues rotation from unit direction a to b. The caller owns the output.
export function swing(frame,a,b,out) {
	const x=a[1]*b[2]-a[2]*b[1], y=a[2]*b[0]-a[0]*b[2], z=a[0]*b[1]-a[1]*b[0];
	const c=a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
	if(c<-.9995) {
		for(let i=0;i<3;i++) for(let j=0;j<3;j++) out[i][j]=i ? -frame[i][j] : frame[i][j];
		return out;
	}
	const k=1/(1+c);
	for(let i=0;i<3;i++) {
		const u=frame[i], v=out[i], d=(x*u[0]+y*u[1]+z*u[2])*k;
		v[0]=u[0]*c+(y*u[2]-z*u[1])+x*d;
		v[1]=u[1]*c+(z*u[0]-x*u[2])+y*d;
		v[2]=u[2]*c+(x*u[1]-y*u[0])+z*d;
	}
	return out;
}
