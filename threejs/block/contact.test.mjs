import test from 'node:test';
import assert from 'node:assert/strict';
import {WallCells,wallFace,carSide,carHeight,roundCar} from './contact.js';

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

test('people find their way round a stopped car from any side', () => {
	for (const yaw of [0, .7, Math.PI/2, 2.6, Math.PI]) {
		const c = {x:3,z:-2,fx:Math.sin(yaw),fz:Math.cos(yaw),half:2.3};
		for (let i=0;i<24;i++) for (let j=0;j<24;j++) {
			const at = k => ({x:c.x+Math.cos(k*Math.PI/12)*5,z:c.z+Math.sin(k*Math.PI/12)*5});
			const p = at(i), goal = at(j);
			let steps = 0;
			for (;steps<400 && Math.hypot(goal.x-p.x,goal.z-p.z)>.15;steps++) {
				const to = roundCar(p,goal,c,.3), d = Math.hypot(to.x-p.x,to.z-p.z), s = Math.min(.12,d);
				p.x += (to.x-p.x)/d*s; p.z += (to.z-p.z)/d*s;
				const hit = carSide(p.x,p.z,c,.3);
				if (hit) { p.x += hit.nx*hit.d; p.z += hit.nz*hit.d; }
			}
			assert.ok(steps<220, `yaw ${yaw} from ${i} to ${j} took ${steps}`);
		}
	}
});

// Something hung in the air has an underside, and you can pass beneath it
{
	const { knobFace } = await import('./contact.js');
	const sign = { min: { x: 0, y: 3, z: 0 }, max: { x: 1, y: 4, z: 4 } };
	const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(m + ' ' + JSON.stringify(a)); };
	eq(knobFace(.5, 1, 2, -2, 1, 2, sign, .1), undefined, 'walks under');
	eq(knobFace(.2, 3.5, 2, -1, 3.5, 2, sign, .1)?.nx, -1, 'hits the side');
	eq(knobFace(.5, 3.9, 2, .5, 5, 2, sign, .1)?.ny, 1, 'lands on top');
	eq(knobFace(.5, 3.1, 2, .5, 2, 2, sign, .1)?.ny, -1, 'bangs a head');
	eq(knobFace(.5, 3.05, 2, .5, 3.05, 2, sign, .1)?.ny, -1, 'already inside');
}
