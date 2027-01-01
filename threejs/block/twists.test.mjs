import test from 'node:test';
import assert from 'node:assert/strict';
import { bonus, draw, stock, TWISTS } from './twists.js';
const spots=[{x:0,z:0,amount:300},{x:1,z:0,amount:300},{x:2,z:0,amount:300},{x:3,z:0,amount:600,safe:true}], extra=[{x:4,z:0},{x:5,z:0},{x:6,z:0}];
test('never the same surprise twice running',()=>{ for(const t of TWISTS) for(let i=0;i<20;i++) assert.notEqual(draw(t.id,i/20).id,t.id); });
test('every surprise changes the take or the clock, and the big prize stays fourth',()=>{
	const plain=stock(spots,extra,null), sum=a=>a.reduce((n,s)=>n+s.amount,0); assert.equal(plain.length,4);
	for(const t of TWISTS) { const s=stock(spots,extra,t,.5); assert.ok(s[3].safe && s[3].amount===600); assert.ok(sum(s)>sum(plain) || t.time>0 || t.dark,t.id); }
	assert.equal(stock(spots,extra,TWISTS.find(t=>t.jackpot),0).filter(s=>s.hot).length,1);
});
test('a fast run of grabs pays up to double',()=>{ assert.equal(bonus(1),1); assert.equal(bonus(3),1.5); assert.equal(bonus(30),2); });
