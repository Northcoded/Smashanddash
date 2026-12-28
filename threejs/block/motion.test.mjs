import test from 'node:test';
import assert from 'node:assert/strict';
import {basis, tilt, yawHead, swing, easePose} from './motion.js';

test('all motion weights reach the same targets at different frame rates',()=>{
	const channels='walk run panic fist phone pocket carry brolly talk dizzy dance tada cool bow jelly strut'.split(' ');
	const target=Object.fromEntries(channels.map((k,i)=>[k,(i+1)/16]));
	for(const dt of [1/144,1/60,1/30,.2]) {
		const w=Object.fromEntries(channels.map(k=>[k,0]));
		const ref={...w};
		for(let i=0;i<25;i++) {
			for(const k of channels) ref[k]+=(target[k]-ref[k])*Math.min(1,dt*(k==='walk'||k==='run'?9:7));
			easePose(w,target,dt);
			assert.deepEqual(w,ref);
		}
	}
});

test('in-place head and toe rotations match independent columns',()=>{
	const f=basis();
	for(const a of [-1,.2,0,2.8]) {
		const c=Math.cos(a),s=Math.sin(a);
		let [x,y,z]=structuredClone(f);
		assert.deepEqual(yawHead(f,a),[x.map((n,i)=>n*c-z[i]*s),y,z.map((n,i)=>n*c+x[i]*s)]);
		[x,y,z]=structuredClone(f);
		assert.deepEqual(tilt(f,a),[x,y.map((n,i)=>n*c+z[i]*s),z.map((n,i)=>n*c-y[i]*s)]);
	}
});

test('limbs reuse scratch without overwriting parents, including a complete reversal',()=>{
	const frame=basis(),out=basis(),down=[0,-1,0];
	for(const angle of [1,Math.PI,-1.5,0,.1]) {
		const dir=[Math.sin(angle),-Math.cos(angle),0];
		assert.equal(swing(frame,down,dir,out),out);
		for(let i=0;i<3;i++) assert.ok(Math.abs(-out[1][i]-dir[i])<1e-10);
		assert.deepEqual(frame,basis());
	}
});
