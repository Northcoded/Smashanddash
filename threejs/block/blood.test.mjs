import test from 'node:test';
import assert from 'node:assert/strict';
import { bead, burst, clean, Luck, plan, pressure, severity } from './wounds.js';

test('a trip is a few drops, being run over is a mess',()=>{
	const trip=plan(2,0,0), knock=plan(6,0,0), smash=plan(15,0,0);
	assert.deepEqual([trip.jet,trip.bit,trip.pool],[0,false,0]);
	assert.ok(trip.drops<6 && knock.drops<60 && smash.drops>100);
	assert.equal(knock.jet,0);
	assert.ok(smash.jet>2 && smash.bit && smash.pool>.8);
	assert.equal(severity(999),1);
	assert.equal(severity(0),0);
});
test('fountains have to be earned, and even then not every time',()=>{
	let jets=0;
	for(let i=0;i<100;i++) jets+=plan(12,i/100,1).jet>0;
	assert.ok(jets>45 && jets<80,`${jets}`);
	for(let i=0;i<100;i++) assert.equal(plan(6.5,i/100,1).jet,0);
});
test('the pressure pulses, fades and stops',()=>{
	const at=[...Array(200)].map((_,i)=>pressure(i/100,2));
	assert.ok(Math.max(...at.slice(0,50))>Math.max(...at.slice(120,170))*1.3);
	assert.ok(at.every(p=>p>=0 && p<=1));
	assert.equal(pressure(2,2),0);
	let beats=0;
	for(let i=1;i<150;i++) if(at[i]>at[i-1] && at[i]>=at[i+1]) beats++;
	assert.ok(beats>=3,`${beats} beats`);
});
test('drops are mostly mist',()=>{
	const all=[...Array(1000)].map((_,i)=>bead(i/1000)).sort((a,b)=>a-b);
	assert.ok(all[500]<.01 && all[999]>.02 && all[999]<.04);
});
test('most people bounce, then one goes off like a main, and never two running',()=>{
	const l=new Luck(); let n=0, last=false, dry=0, most=0, seed=7; const r=()=>(seed=seed*16807%2147483647)/2147483647;
	for(let i=0;i<2000;i++) { const b=l.roll(10,r()); assert.ok(!(b && last)); last=b; if(b) { n++; dry=0; } else most=Math.max(most,++dry); }
	assert.ok(n/2000>.2 && n/2000<.34,`${n/2000}`); assert.ok(most<=11,`${most}`);
	assert.equal(l.roll(3,0),false); assert.equal(clean(12).drops,0); const b=burst(8,0); assert.ok(b.drops>300 && b.jet>3 && b.pool>1.5 && b.arm);
});
