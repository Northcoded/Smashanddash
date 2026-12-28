import test from 'node:test';
import assert from 'node:assert/strict';
import {jobs,nextJob,heatFor,checkpoint,onSpikes} from './spree.js';

test('four drops loop the route and keep maximum heat',()=>{
	assert.deepEqual([0,1,2,3,4].map(n=>nextJob(n).id),['corner_store','liquor','jewels','bank','corner_store']);
	assert.deepEqual([0,1,2,3,4].map(heatFor),[1,2,3,4,4]);
	assert.deepEqual(jobs.map(j=>j.loot.filter(l=>!l.safe).reduce((sum,l)=>sum+l.amount,0)),[900,1350,2100,3300]);
});
test('rotated shops route through the doorway both ways',()=>{
	for(const j of jobs.slice(1)) {
		for(const item of j.loot) {
			assert.ok(j.inside(item));
			assert.deepEqual(j.way(j.curb,item),j.at(0,-2));
			assert.deepEqual(j.way(item,j.curb),j.at(0,2));
			assert.deepEqual(j.way(j.at(0,2),j.curb),j.at(0,-2));
			assert.deepEqual(j.way(j.at(0,2),item),item);
		}
	}
});
test('each drop leaves the opposite lane free of spikes',()=>{
	for(const [x,z] of [[-29.95,12],[29.95,-16],[6,43.95],[-9,-43.95],[46.05,20],[-46.05,-20]]) {
		const post=checkpoint({x,z}), p={...post.strip};
		assert.ok(onSpikes(p,post));
		const cross=post.avenue?'x':'z';
		p[cross]-=7*Math.sign(p[cross]);
		assert.ok(!onSpikes(p,post));
		assert.ok(!onSpikes({x,z},post));
	}
});
