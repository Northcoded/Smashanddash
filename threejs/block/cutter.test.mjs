import test from 'node:test';
import assert from 'node:assert/strict';
import { bill, cut, length, moments, tally } from './cutter.js';
import { Film } from './film.js';
const M=(time,score,kind='crash',actor=-1)=>({time,score,kind,actor,label:kind});
const run=[M(6,9),M(6.4,3,'bits'),M(14,22,'cop',5),M(14.1,16,'eject',1),M(22,8,'person',9),M(23,8,'person',10),M(35,11,'wall'),M(36.5,15,'blast'),M(48,6),M(60,3,'bits'),M(66,16,'eject',2)];
test('the film goes from one end of the run to the other without leaving a hole',()=>{
	const s=cut(run,0,75); assert.equal(s[0].from,0); assert.ok(Math.abs(s.at(-1).to-75)<1e-6);
	let at=0; for(const x of s) { assert.ok(x.to>x.from); if(!x.again) assert.ok(x.from<=at+.51,`${x.view} starts ${x.from}, last ended ${at}`); at=Math.max(at,x.to); }
});
test('a long run is half a minute or so, a quiet one is short',()=>{
	const secs=s=>s.reduce((n,x)=>n+length(x),0), long=secs(cut(run,0,75)), busy=secs(cut(Array.from({length:80},(_,i)=>M(2+i*1.5,6+i%17)),0,125)), calm=secs(cut([],0,40));
	assert.ok(long>20 && long<42,long); assert.ok(busy<50,busy); assert.ok(calm<6,calm);
});
test('the best bit is shown twice, and every cop and crew member who flies out is in it',()=>{
	const s=cut(run,0,75); assert.equal(s.filter(x=>x.again).length,1); assert.equal(s.find(x=>x.again).mark.kind,'cop'); assert.ok([14,66].every(t=>s.some(x=>x.mark?.time===t)));
	assert.equal(moments(run).find(g=>g.top.kind==='cop').all.length,2);
});
test('the bill',()=>{ const t=tally(run); assert.deepEqual([t.cops,t.people,t.walls,t.out],[1,2,1,2]); assert.ok(bill(t).at(-1).includes('IN DAMAGE')); assert.equal(tally(run,10).cops,0); });
test('the recording gives back what went in, forwards, backwards and after losing the dull bits',()=>{
	const w=500, f=new Film(w), kept=[]; const d=new Float32Array(w);
	for(let i=0;i<300;i++) { for(let k=0;k<20;k++) d[(i*7+k*13)%w]=Math.sin(i+k)*9; if(i%50===0) d.fill(0,100,200); f.add(d,i/24); kept.push(d.slice()); }
	const a={data:new Float32Array(w),index:-1}; for(const i of [0,10,11,60,59,299,48,47,150]) { f.load(a,i); for(let k=0;k<w;k++) assert.ok(Math.abs(a.data[k]-kept[i][k])<5e-4,`${i} ${k}`); }
	const b={data:new Float32Array(w),index:-1}; assert.ok(Math.abs(f.read(100.5/24,a,b)-.5)<.01);
	f.limit=f.bytes*.6; f.trim([0,12]); assert.ok(f.bytes<=f.limit); assert.equal(f.frames.length%48,300%48); for(let i=0;i<f.frames.length;i+=48) assert.ok(f.frames[i].whole);
	assert.ok(f.start===0 && f.end>12.4);
});
