import test from 'node:test';
import assert from 'node:assert/strict';
import {WallCells,wallFace,carSide,carHeight} from './contact.js';

const wall={min:{x:0,z:0},max:{x:.08,z:1,y:3}};
test('fast crossings resolve on the incoming side even from resting contact',()=>{
	for(const start of [-1,-.1]) {
		const hit=wallFace(.6,1,.5,start,1,.5,wall,.1);
		assert.equal(hit.nx,-1);
		assert.ok(Math.abs(.6-hit.d+.1)<1e-8);
	}
	assert.equal(wallFace(-1,1,.5,1,1,.5,wall,.1).nx,1);
	assert.equal(wallFace(0,1,2,0,1,-1,wall,.1).nz,-1);
	assert.equal(wallFace(0,1,-1,0,1,2,wall,.1).nz,1);
});
test('land on top, miss above and pass a corner without snagging',()=>{
	assert.equal(wallFace(0,2,.5,0,4,.5,wall,.1).ny,1);
	assert.equal(wallFace(1,4,.5,-1,4,.5,wall,.1),undefined);
	assert.equal(wallFace(1,1,1,-1,1,-2,wall,.1),undefined);
});
test('wall candidates follow a breach and a reset',()=>{
	const cells=new WallCells(), walls=[wall];
	assert.deepEqual(cells.at(walls,-.1,.1),[wall]);
	walls.pop();
	assert.deepEqual(cells.at(walls,-.1,.1),[]);
	walls.push(wall);
	assert.deepEqual(cells.at(walls,-.1,.1),[wall]);
	assert.deepEqual(cells.at(walls,11,11),[]);
});
test('rotated cars push out along the nearest panel',()=>{
	const c={x:10,z:5,fx:.6,fz:.8,half:2.5};
	const hit=carSide(10.8,4.4,c,.3);
	assert.equal(hit.nx,.8);
	assert.equal(hit.nz,-.6);
	assert.ok(Math.abs(hit.d-.22)<1e-8);
	assert.equal(carSide(11.56,7.08,c,.3).nx,.6);
	assert.equal(carSide(12,3,c,.3),undefined);
});
test('vehicle profile follows glass and deck at the actual ride height',()=>{
	const c={y:.1,shape:{H:1.46,base:[.85,-2.36],roof:[.12,-2.12],hood:.92,deck:.97}};
	assert.equal(carHeight(c,0),1.56);
	assert.equal(carHeight(c,-2),1.56);
	assert.equal(carHeight(c,1),1.02);
	assert.ok(Math.abs(carHeight(c,-2.4)-1.07)<1e-8);
	assert.ok(Math.abs(carHeight(c,.485)-1.29)<1e-8);
});
