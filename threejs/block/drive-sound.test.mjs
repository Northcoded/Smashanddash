import assert from 'node:assert/strict';
import { DriveSound, drivetrain } from './drive-sound.js';

assert.equal(drivetrain(0, 0, 0, true, false, 0).slip, 0);
assert.equal(drivetrain(20, 8, 1, false, false, 0).slip, 1);
assert.equal(drivetrain(0, 0, 1, false, true, 0).slip, 1);
assert.ok(drivetrain(11.1,0,1,false,false,0).rpm < drivetrain(11,0,1,false,false,0).rpm);
assert.equal(drivetrain(10,0,0,false,false,1).gear, 1);
const param = () => ({ setTargetAtTime(x) { assert.ok(Number.isFinite(x)); this.value = x; } });
const connect = next => next;
const ctx = {
	state:'running', currentTime:1,
	createBuffer(_, length) {
		const data = new Float32Array(length);
		return {getChannelData:()=>data};
	},
	createGain:()=>({gain:param(), connect}),
	createStereoPanner:()=>({pan:param(), connect}),
	createBufferSource:()=>({connect, playbackRate:param(),start(){},stop(){ this.stopped=true; }})
};
const ear = {x:0,z:0,distanceTo:p=>Math.hypot(p.x,p.z),clone:()=>({copy:p=>p})};
const voices = {ctx,ear,live:[],mode:'on',side:p=>p.x/8,_spot:()=>({})};
const events = new EventTarget();
const mixer = new DriveSound(voices, events);
const car = {group:{position:ear},forward:()=>({x:0,z:1}),body:{linvel:()=>({x:6,z:19})}};
const other = {v:9,body:{translation:()=>({x:2,z:4}),linvel:()=>({x:0,z:-9})}};
mixer.update(car,{up:true},ear,false,false,[other]);
assert.equal(mixer.sources.size,7);
assert.equal(mixer.hits.size,1);
for(let i=0;i<5;i++) events.dispatchEvent(new CustomEvent('vehicle.crash',{detail:{position:ear,impactSpeed:18}}));
assert.equal(mixer.hits.size,2);
for(const b of mixer.buffers.values()) {
	const data=b.getChannelData(0);
	assert.ok(data.every(Number.isFinite) && data.some(x=>Math.abs(x)>.01));
}
const nodes = [...mixer.sources.values()].map(l=>l.node).concat([...mixer.hits]);
voices.mode='off';
mixer.update(car,{},null,false,false);
assert.ok(nodes.every(n=>n.stopped));
assert.equal(mixer.sources.size,0);
mixer.dispose();
