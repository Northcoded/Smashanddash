import * as THREE from 'three';
import { Reel, sample } from './reel.js';
import { snapshots } from './snapshots.js';
import { shared } from '../materials.js';

const angles = ['Director','Street','Overhead','Follow','Reaction'];
const speeds = [1,.5,.25,2];
const buttons = {11:'KeyV',1:'Escape',0:'Space',2:'KeyX',3:'KeyZ',14:'ArrowLeft',15:'ArrowRight'};
const $ = id=>document.getElementById(id);

export function replay(options) {
	const {camera,controls,events,people,hidden,render,blocked,car} = options;
	const tape = snapshots(options), reel = new Reel(tape.make), live = tape.make();
	const bar=$('timeline'), panel=$('replay');
	const eye=new THREE.Vector3(), target=eye.clone(), end=eye.clone(), front=eye.clone();
	const original=camera.clone(false), hole=new THREE.Vector4();
	const previous=new Set();
	let active=null, angle=0, speed=0, paused=false, time=0, start=0, stop=0;
	let finish, visible, automatic=true;
	function event(label,value,pos,actor) {
		if (active || !pos || car.group.position.distanceToSquared(pos)>42*42) return;
		reel.event(label,value,pos,actor);
	}
	const on=(type,fn)=>events.addEventListener(type,e=>fn(e.detail));
	on('crew.ejected',e=>event('Unexpected departure',14,e.position,people.crew[e.crewId]));
	on('crew.slipped',e=>event('Lost the grip',9,e.position,people.crew[e.crewId]));
	on('vehicle.crash',e=>event('Hard stop',Math.min(12,e.impactSpeed*.65),e.position));
	on('street.impact',e=>event('Street demolition',3,e.position));
	on('building.breached',e=>event('Shortcut',7,e.position));
	on('building.collapse',e=>event(e.kind==='sign'?'Sign off':'Falling masonry',9,e.position));
	on('street.blast',e=>event('Full tank',12,e.position));
	on('store.broken',e=>event('Express checkout',7,e.position));
	on('police.collision',e=>{
		const actor=[...people.police,...people.list].find(p=>p.out && p.mode==='limp' && p.pos.distanceToSquared(e.position)<.1);
		event(actor?.kind==='cop'?'Officer down':'Clear the sidewalk',11,e.position,actor);
	});
	function begin(after,capture=false) {
		if (active) return;
		const clip=capture ? reel.capture() : reel.clip(!!after);
		if (!clip) { after?.(); return; }
		active=clip;
		active.index=tape.actors.indexOf(clip.actor);
		finish=after;
		start=time=clip.frames[0].time;
		stop=clip.frames.at(-1).time;
		speed=angle=0;
		paused=false;
		tape.write(live);
		original.copy(camera,false);
		hole.copy(shared.uHole.value);
		visible=hidden.map(m=>m.visible);
		for (const m of hidden) m.visible=false;
		controls.clear();
		panel.hidden=false;
		document.body.classList.add('watching');
		$('moment').textContent=clip.label;
		$('replayTitle').textContent=capture?'BUSTED  /  REPLAY':after?'JOB HIGHLIGHT':'INSTANT REPLAY';
		bar.max=stop-start;
	}
	function exit() {
		if (!active) return;
		active=null;
		tape.show(live,live,0);
		camera.copy(original,false);
		camera.updateMatrixWorld();
		shared.uHole.value.copy(hole);
		hidden.forEach((m,i)=>m.visible=visible[i]);
		controls.clear();
		panel.hidden=true;
		document.body.classList.remove('watching');
		const done=finish;
		finish=null;
		done?.();
	}
	function key(code,repeat=false) {
		if (!active) {
			if (code==='KeyV' && !repeat) begin();
			else if (code==='KeyB' && !repeat) {
				automatic=!automatic;
				options.say(automatic?'JOB HIGHLIGHTS ON':'JOB HIGHLIGHTS OFF');
			} else return false;
			return true;
		}
		if (code==='ArrowLeft'||code==='ArrowRight') {
			time=THREE.MathUtils.clamp(time+(code==='ArrowLeft'?-.5:.5),start,stop);
			paused=true;
		} else if (!repeat) {
			if (code==='Escape'||code==='KeyV') exit();
			if (code==='Space') { if (time>=stop) time=start; paused=!paused; }
			if (code==='KeyX') angle=(angle+1)%angles.length;
			if (code==='KeyZ') speed=(speed+1)%speeds.length;
		}
		return true;
	}
	for (const button of panel.querySelectorAll('button')) button.onclick=()=>key(button.dataset.key);
	bar.oninput=()=>{paused=true;time=start+Number(bar.value);};
	function pads(list,allowed) {
		const down=new Set();
		for (const pad of list) if (pad && controls.seats.includes(pad.index)) {
			for (const [n,code] of Object.entries(buttons)) if (pad.buttons[n]?.pressed) {
				down.add(code);
				if (!previous.has(code) && allowed && (active || code==='KeyV')) key(code);
			}
		}
		previous.clear();
		for (const code of down) previous.add(code);
	}
	function draw(dt) {
		const delta=time-active.time;
		const rate=speeds[speed]*(speed===0 && delta>-.13 && delta<.56 ? .32 : 1);
		if (!paused) {
			if (time>=stop) { exit(); return; }
			time=Math.min(stop,time+dt*rate);
		}
		const [a,b,k]=sample(active.frames,time);
		tape.show(a,b,k);
		const beat=time-active.time;
		const shot=angle || (active.capture ? (beat<-.9 ? 2 : 1) : active.time===undefined ? 3 : beat<-.35 ? 2 : beat<.18 ? 1 : beat<1.15 ? 3 : 4);
		const close=shot===4;
		const actor=tape.subject(a,active.index,target,close);
		if (actor && tape.subject(b,active.index,end,close)) target.lerp(end,k);
		if (!actor) {
			target.copy(car.group.position);
			if (active.focus && beat>-.5) target.lerp(active.focus,THREE.MathUtils.smoothstep(beat,-.5,.1));
			target.y+=.8;
			if (close) {
				const observer=people.police.findIndex((p,i)=>tape.subject(a,4+i,end,true) && end.distanceToSquared(target)<144);
				if (observer>=0) {
					target.copy(end);
					front.set(0,0,1).applyAxisAngle(camera.up,tape.yaw(a,observer+4));
				}
			}
		}
		front.set(0,0,-1).applyQuaternion(car.group.quaternion);
		if (shot===2) eye.set(2,16,7);
		if (shot===1) {
			eye.set(8,2.2,5);
			if(active.capture) eye.applyAxisAngle(camera.up,(time-start)*.37).multiplyScalar(1.4-.38*(time-start)/(stop-start));
		}
		if (shot===3) eye.copy(front).multiplyScalar(-6).add(new THREE.Vector3(2,2.8,0));
		if (close) {
			if (actor) front.set(0,0,1).applyAxisAngle(camera.up,tape.yaw(a,active.index));
			eye.copy(front).multiplyScalar(actor?3.1:6).add(new THREE.Vector3(.7,.85,0));
		}
		eye.add(target);
		if (blocked(eye,target,eye.y,target.y,.1)) eye.set(target.x, target.y+13,target.z+1);
		camera.position.copy(eye);
		camera.fov=close?32:48;
		camera.lookAt(target);
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
		shared.uHole.value.w=0;
		render(target,dt);
		bar.value=time-start;
		$('angle').textContent=angles[angle];
		$('speed').textContent=rate+'×';
		$('play').textContent=paused?'Play':'Pause';
	}
	return {reel,key,pads,draw,exit,event,get active(){return !!active;},
		record:dt=>reel.record(dt,tape.write),
		bust:done=>automatic?begin(done,true):done(),
		drop:done=>automatic?begin(done):done()};
}
