import * as THREE from 'three';
import { Reel, sample } from './reel.js';
import { snapshots } from './snapshots.js';
import { shared } from '../materials.js';
import { AGAIN, CUT, cut as edit, HOLD, lens, pace, round, shotAt, stand, START, vantage } from './director.js';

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
	const previous=new Set(), steady=matchMedia('(prefers-reduced-motion: reduce)').matches;
	let active=null, angle=0, speed=0, paused=false, time=0, start=0, stop=0;
	let finish, visible, automatic=true, quiet=false, shown=0, post, was, held=0;
	const aim=new THREE.Vector3(), path=[], gone=new THREE.Vector3(), seen=new THREE.Vector3();
	let part=0, froze=0, still=0, from=null, lost=0;
	function event(label,value,pos,actor) {
		if (active || !pos || car.group.position.distanceToSquared(pos)>42*42) return;
		reel.event(label,value,pos,actor);
	}
	const on=(type,fn)=>events.addEventListener(type,e=>fn(e.detail));
	on('crew.ejected',e=>event('Unexpected departure',14,e.position,people.crew[e.crewId]));
	// A copper through his own windscreen beats everything
	on('police.ejected',e=>event('Officer down',21,e.position,people.police[e.officerId]));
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
	// after: what happens when it's over. Highlights play by themselves with nothing on screen but a line of text, and any key moves on
	function begin(after,capture=false,caption='') {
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
		quiet=!!after;
		shown=held=0;
		was=undefined;
		tape.write(live);
		part=froze=still=lost=0; from=null;
		if(quiet && !capture && clip.time!==undefined) start=time=Math.max(start,clip.time+START);
		// Everywhere the car goes on the way in, to find a spot that sees it all
		path.length=0;
		const moment=clip.time ?? stop;
		clip.frames.forEach((f,i)=>{ if(i%5===0 && f.time>moment-2.6 && f.time<moment+.3) path.push(tape.place(f,car.group,new THREE.Vector3())); });
		if(!path.length) path.push(car.group.position.clone());
		const scene=path.at(-1).clone();
		if(clip.focus && !capture) scene.lerp(clip.focus,.5);
		scene.y=.8;
		post=new THREE.Vector3().copy(stand(path,scene,(a,b)=>options.sight(new THREE.Vector3(a.x,a.y,a.z),new THREE.Vector3(b.x,(b.y??0)+.8,b.z)),clip.frames.filter(f=>Math.abs(f.time-moment)<2.4).filter((f,i)=>i%16===0).flatMap(tape.traffic)));
		original.copy(camera,false);
		hole.copy(shared.uHole.value);
		visible=hidden.map(m=>m.visible);
		for (const m of hidden) m.visible=false;
		controls.clear();
		panel.hidden=quiet;
		$('clip').hidden=!quiet;
		$('clipTitle').textContent=caption || clip.label;
		document.body.classList.add('watching');
		$('moment').textContent=clip.label;
		$('replayTitle').textContent=capture?'BUSTED  /  REPLAY':after?'JOB HIGHLIGHT':'INSTANT REPLAY';
		bar.max=stop-start;
	}
	function exit() {
		if (!active) return;
		options.heat?.(false);
		active=null;
		tape.show(live,live,0);
		camera.copy(original,false);
		camera.updateMatrixWorld();
		shared.uHole.value.copy(hole);
		hidden.forEach((m,i)=>m.visible=visible[i]);
		controls.clear();
		panel.hidden=true;
		$('clip').hidden=true;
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
		if (quiet) {
			// Keys still held from driving don't count, and neither does one let go of a moment too late
			if (repeat || shown<.35) return true;
			if (code!=='KeyV') { exit(); return true; }
			quiet=false;
			panel.hidden=false;
			$('clip').hidden=true;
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
		// Left to itself at the end of a job, it's cut like telly. Take the controls and it's an ordinary recording
		const tv=quiet && !active.capture && active.time!==undefined, plan=tv && edit(part,delta);
		const rate=tv ? plan.rate : speeds[speed]*(speed===0 && active.time!==undefined ? active.capture ? 1-.6*THREE.MathUtils.smoothstep(delta,-.2,.2) : pace(delta) : 1);
		shown+=dt;
		if (!paused) {
			if (tv && part<2 && delta>=CUT) { part++; from=null; if(part===1) time=Math.max(start,active.time+AGAIN); }
			if (time>=stop || tv && part===2 && still>.45) { if(tv && froze<HOLD) froze+=dt; else { exit(); return; } }
			else time=Math.min(stop,time+dt*rate);
		}
		const [a,b,k]=sample(active.frames,time);
		tape.show(a,b,k);
		const beat=time-active.time;
		const shot=tv ? plan.shot : angle || (active.time===undefined || beat<-3.4 || beat>5 ? 3 : shotAt(active.capture ? -1 : beat));
		const filmed=!angle && !active.capture && active.time!==undefined && beat<-1.65 && beat>=-3.4;
		const aloft=filmed || shot===2 || shot==='air', close=shot===4;
		options.heat?.(aloft);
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
		if (filmed || shot==='air') target.copy(car.group.position).setY(.8);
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
		// The first look is at the car. Whoever's in the air gets theirs next
		if (tv && shot==='wait') { end.copy(car.group.position).setY(1.1); target.lerpVectors(end,target,.18); }
		if (shot==='wait') eye.copy(post).sub(target);
		if (shot==='round') eye.copy(round(post,target,beat)).sub(target);
		// Down by the kerb for the second look, then flying along beside whoever's in the air. It keeps its place until something gets in the way
		if (shot==='low' || shot==='track') {
			if(shot==='low') { const body=actor ? Math.min(1,Math.max(0,beat)*2.2) : 0; end.copy(car.group.position).setY(.9); target.lerpVectors(end,target,actor ? body : .3); }
			const r=shot==='low'?6.2:6.6, h=shot==='low'?.5:1.5, cars=tape.traffic(a), look=p=>options.sight(p,gone.copy(target).setY(target.y+.35).lerp(p,.12),cars), at=(v,out)=>out.set(target.x+Math.sin(v.a)*r,Math.max(1,target.y+h+v.up),target.z+Math.cos(v.a)*r);
			lost=from && !look(at(from,eye)) ? lost+dt : 0;
			if(!from || lost>.16) { const want=from ? from.a : shot==='low' ? Math.atan2(post.x-target.x,post.z-target.z)+1.1 : Math.atan2(camera.position.x-target.x,camera.position.z-target.z); from=vantage(target,want,r,h,p=>look(end.set(p.x,Math.max(1,p.y),p.z))); lost=0; was=undefined; }
			at(from,eye).sub(target);
			if(shot==='track') { still=target.distanceTo(seen)<.012 && beat>1.4 ? still+dt : 0; seen.copy(target); }
		}
		// The helicopter, going round slowly with a long lens
		if (aloft) { const a=1.1+time*.09; eye.set(Math.sin(a)*13,34,Math.cos(a)*13); }
		eye.add(target);
		// A camera has weight. It follows what it's filming instead of being nailed to it, except across a cut
		const now=aloft?'air':shot, cut=was!==now || paused || Math.abs(time-held)>.25;
		was=now; held=time;
		aim.lerp(target,cut ? 1 : 1-Math.exp(-dt*(shot==='wait'?9:7)));
		target.copy(aim);
		if (!cut && (aloft || shot!=='wait')) eye.lerpVectors(camera.position,eye,1-Math.exp(-dt*6));
		if (!aloft && !tv && shot!=='wait' && blocked(eye,target,eye.y,target.y,.1)) eye.set(target.x, target.y+13,target.z+1);
		camera.position.copy(eye);
		camera.fov=aloft ? 24 : shot==='wait' ? THREE.MathUtils.lerp(cut?lens(eye.distanceTo(target)):camera.fov, lens(eye.distanceTo(target)), 1-Math.exp(-dt*4)) : close?32:shot==='round'?46:shot==='low'?44:shot==='track'?42-5*Math.min(1,froze):48;
		camera.lookAt(target);
		// Somebody's holding it
		if (!aloft && !steady) camera.rotateZ((Math.sin(shown*1.3)+.5*Math.sin(shown*3.1))*.009);
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
		shared.uHole.value.w=0;
		render(target,dt);
		bar.value=time-start;
		$('angle').textContent=angles[angle];
		$('speed').textContent=rate.toFixed(2).replace(/\.?0+$/,'')+'×';
		$('play').textContent=paused?'Play':'Pause';
	}
	return {reel,key,pads,draw,exit,event,get active(){return !!active;},
		record:dt=>reel.record(dt,tape.write),
		bust:(done,caption)=>automatic?begin(done,true,caption):done(),
		drop:(done,caption)=>automatic?begin(done,false,caption):done()};
}
