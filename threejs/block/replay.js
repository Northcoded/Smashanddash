import * as THREE from 'three';
import { Reel, sample } from './reel.js';
import { snapshots } from './snapshots.js';
import { shared } from '../materials.js';
import { Film } from './film.js';
import { bill, cut as assemble, rate as pacing, tally } from './cutter.js';
import { emit } from './events.js';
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
	// ---- The whole run, for the film at the end
	const story=new Film(tape.width), marks=[], dents=[], A=tape.make(), B=tape.make(), C=tape.make(), crewOf=i=>options.names?.[i] ?? 'SOMEBODY';
	let show=null, done=0, trimmed=0;
	const mark=(kind,label,score,pos,{actor=-1,car=0}={})=>{ if(!active && pos && story.frames.length) marks.push({time:reel.time,kind,label,score,actor,car,focus:{x:pos.x,y:pos.y??1,z:pos.z}}); };
	options.cars.forEach((c,i)=>{ const data=c.body80.userData, dent=data.dent, fix=data.repair; data.dent=(at,dir,deep)=>{ dents.push({time:reel.time,i,at:{...at},dir:{...dir},deep}); dent(at,dir,deep); }; data.repair=()=>{ for(let k=dents.length;k--;) if(dents[k].i===i) dents.splice(k,1); fix(); }; data.plain=dent; });
	const wipe=reel.reset.bind(reel); reel.reset=()=>{ wipe(); story.reset(); marks.length=0; trimmed=0; for(const d of dents) d.time=-1; };
	// The bodywork as it was at some moment. Forwards it just adds the next dent
	function metal(time) {
		if(done && dents[done-1].time>time) { for(const c of options.cars) c.body80.userData.smooth(); done=0; }
		for(;done<dents.length && dents[done].time<=time;done++) { const d=dents[done]; options.cars[d.i].body80.userData.plain(d.at,d.dir,d.deep); }
	}
	function event(label,value,pos,actor) {
		if (active || !pos || car.group.position.distanceToSquared(pos)>42*42) return;
		reel.event(label,value,pos,actor);
		if(actor && !people.crew.includes(actor)) { const i=tape.actors.indexOf(actor); if(i>=4+people.police.length) mark('person',{'Strike!':'STRIKE!','Hood ornament':'HOOD ORNAMENT',Trampoline:'TRAMPOLINE'}[label] ?? 'CLEAR THE SIDEWALK',value+2,pos,{actor:i}); }
	}
	const on=(type,fn)=>events.addEventListener(type,e=>fn(e.detail));
	on('crew.ejected',e=>event('Unexpected departure',14,e.position,people.crew[e.crewId]));
	on('crew.ejected',e=>mark('eject',`${crewOf(e.crewId)} HAS LEFT THE VEHICLE`,17,e.position,{actor:e.crewId}));
	on('person.burst',e=>mark('gore',['OH NO. OH NO','HE HAD A LOT IN HIM','JUST A SCRATCH'][marks.length%3],23,e.position,{actor:tape.actors.indexOf(e.who)}));
	on('crew.slipped',e=>mark('slip',`${crewOf(e.crewId)} LOST HIS GRIP`,12,e.position,{actor:e.crewId}));
	on('police.ejected',e=>mark('cop',['OFFICER DOWN','OFFICER UP. THEN DOWN','BADGE AND ALL'][e.officerId%3],24,e.position,{actor:4+e.officerId,car:Math.max(0,options.cars.findIndex((c,i)=>i && c.group.position.distanceToSquared(e.position)<16))}));
	on('vehicle.crash',e=>{ if(e.impactSpeed>8) mark('crash',e.impactSpeed>15?'THAT’LL BUFF OUT':'HARD STOP',Math.min(13,e.impactSpeed*.7),e.position); });
	on('street.impact',e=>mark('bits','CITY PROPERTY',3,e.position));
	on('building.breached',e=>mark('wall','NEW DOOR',12,e.position));
	on('building.collapse',e=>mark('wall',e.kind==='sign'?'SIGN OFF':'FALLING MASONRY',11,e.position));
	on('street.blast',e=>mark('blast','FULL TANK',18,e.position));
	on('store.broken',e=>mark('shop','EXPRESS CHECKOUT',9,e.position));
	on('police.slipped',e=>mark('crash','CHIP FAT',13,e.position));
	on('loot.grabbed',e=>{ if(e.amount>=1000) mark('loot',`$${e.amount.toLocaleString('en-US')}, THANK YOU`,10,e.position,{actor:e.crewId}); });
	on('hustle.add',e=>{ if(e.kind==='miss') mark('miss','NEARLY',5,e.position ?? car.group.position); });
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
	// Getting ready to film, and putting everything back afterwards
	function take() {
		tape.write(live); original.copy(camera,false); hole.copy(shared.uHole.value);
		visible=hidden.map(m=>m.visible); for(const m of hidden) m.visible=false;
		controls.clear(); document.body.classList.add('watching'); people.figures.plain=true;
	}
	// The premiere
	function roll(after,caption) {
		const shots=story.frames.length>60 ? assemble(marks,story.start,story.end) : [];
		if(shots.length<2) { after?.(); return; }
		active={story:true}; finish=after; shown=held=0; was=undefined; take(); done=dents.length; A.index=B.index=C.index=-1;
		document.body.classList.add('filming'); show={shots,i:-1,caption,hold:0,cost:0,passed:-1}; time=shots[0].from; $('reel').hidden=false; $('reelBill').textContent=''; $('clip').hidden=true; panel.hidden=true;
	}
	const carAt=(f,i,out)=>tape.place(f,options.cars[i].group,out);
	function slate(s) {
		const title=$('reelTitle'), text=s.view==='open' ? options.place?.() ?? '' : s.last ? show.caption ?? '' : s.label ?? ''; $('reelFast').hidden=!s.fast;
		if(title.textContent!==text) { title.textContent=text; title.classList.remove('pop'); void title.offsetWidth; title.classList.add('pop'); }
		if(s.last) $('reelBill').innerHTML=bill(tally(marks)).map(t=>`<div>${t}</div>`).join('');
		if(s.fast) emit('film.skip',{seconds:(s.to-s.from)/s.rate});
	}
	// Where the camera goes for this one, worked out once as it starts
	// Nobody films an explosion from inside it
	const scorching=(p,t=time)=>marks.some(m=>m.kind==='blast' && t>m.time-.9 && t<m.time+3.2 && Math.hypot(p.x-m.focus.x,p.z-m.focus.z)<13.5);
	function setUp(s) {
		from=null; lost=0; was=undefined; slate(s); const m=s.mark, at=m?.time ?? (s.view==='open' ? s.from+.9 : s.to);
		path.length=0; const a=story.find(Math.max(s.from-.4,at-2.2)), b=story.find(at+.25); for(let i=a;i<=b;i+=4) path.push(carAt(story.load(C,i),m?.car ?? 0,new THREE.Vector3()));
		if(s.view!=='wait' && s.view!=='open') return; const spot=path.at(-1).clone(); if(m && spot.distanceTo(m.focus)<20) spot.lerp(m.focus,.5); spot.y=.8;
		const cars=[]; for(const t of [at-.7,at]) cars.push(...tape.traffic(story.load(C,story.find(t)))); const mine=path.at(-1); if(s.again) path.reverse();   // and from the other side the second time
		post=new THREE.Vector3().copy(stand(path,spot,(p,q)=>!scorching(p,at) && options.sight(new THREE.Vector3(p.x,p.y,p.z),new THREE.Vector3(q.x,(q.y??0)+.8,q.z)),cars.filter(c=>Math.hypot(c.x-mine.x,c.z-mine.z)>3.2)));
	}
	function premiere(dt) {
		shown+=dt; let s=show.shots[show.i];
		if(!s || time>=s.to-1e-4) {
			if(s?.last) { show.hold+=dt; if(show.hold>2.6) { exit(); return; } }
			else { s=show.shots[++show.i]; if(!s) { exit(); return; } time=s.from; setUp(s); }
		}
		const before=time; time=Math.min(s.to,time+dt*pacing(s,time));
		// Hear it again as it goes past
		if(!s.fast) for(const m of marks) if(m.time>before && m.time<=time) emit('film.hit',{kind:m.kind,slow:!!s.slow || s.again});
		const k=story.read(time,A,B); tape.show(A,B,k); metal(time);
		const beat=s.mark ? time-s.mark.time : 0, mine=carAt(A,0,gone).clone().lerp(carAt(B,0,end),k), actor=s.mark?.actor ?? -1, out=actor>=0 && tape.subject(A,actor,target) && (tape.subject(B,actor,end) ? !!target.lerp(end,k) : true), body=out ? target.clone() : null; const near=body?.clone(); if(near) near.y=Math.min(near.y,3.2);   // shots from a car keep the street in them, however high he goes
		
		const ride=s.mark?.car ? carAt(A,s.mark.car,end).clone() : mine, view=s.view==='cop' && !cruiser(mine) ? 'side' : s.view;
		front.set(0,0,-1).applyQuaternion(car.group.quaternion); let fov=46, soft=8; const cutting=was!==view+show.i; was=view+show.i; const aloft=view==='air';
		options.heat?.(aloft);
		if(aloft) { target.copy(mine).setY(.5); const a=1.1+time*.03; eye.set(Math.sin(a)*15,46,Math.cos(a)*15).add(target); fov=27; soft=30; }
		else if(view==='wait' || view==='open') { target.copy(ride).setY(1.1); if(body) target.lerp(body,.2); if(s.mark && !out && beat>0 && target.distanceTo(s.mark.focus)<16) target.lerp(aim.set(s.mark.focus.x,1.3,s.mark.focus.z),.35*Math.min(1,beat*3)); eye.copy(post); fov=lens(eye.distanceTo(target),view==='open' ? 11 : 8.5); }
		else if(view==='side') { const r=new THREE.Vector3(front.z,0,-front.x), sgn=(show.i%2 ? 1 : -1); eye.copy(mine).addScaledVector(r,3.7*sgn).addScaledVector(front,-2.6).setY(1.25); target.copy(mine).addScaledVector(front,4.5).setY(1); if(near && beat>0) target.lerp(near,Math.min(.75,beat*2)); fov=62; soft=16; if(scorching(eye)) eye.copy(mine).addScaledVector(front,-15).setY(6); else if(!options.sight(eye,mine.clone().setY(1))) eye.copy(mine).addScaledVector(front,-6.5).setY(3); }
		else if(view==='cop') { const q=cruiser(mine); eye.copy(q.p).addScaledVector(q.f,2.2).setY(1.75); target.copy(mine).setY(1); if(near && beat>0) target.lerp(near,.5); fov=52; soft=14; }
		else {
			const low=view==='low', r=low ? 5.9 : view==='round' ? 7.4 : 6.4, h=low ? .35 : 1.5; target.copy(ride).setY(.95); if(body) target.lerp(body,low ? Math.min(.9,Math.max(0,beat)*2.4) : 1); else if(s.mark && !low && target.distanceTo(s.mark.focus)<18) target.lerp(aim.set(s.mark.focus.x,1,s.mark.focus.z),.45);
			const cars=tape.traffic(A).filter(c=>Math.hypot(c.x-target.x,c.z-target.z)>2.6), look=p=>!scorching(p) && options.sight(p,gone.copy(target).setY(target.y+.35).lerp(p,.12),cars), at=(v,o)=>o.set(target.x+Math.sin(v.a)*(v.r??r),Math.max(.9,(low ? target.y*.72 : target.y)+h+v.up),target.z+Math.cos(v.a)*(v.r??r));
			if(view==='round' && from) from.a+=dt*.22;
			lost=from && !look(at(from,eye)) ? lost+dt : 0;
			if(!from || lost>.16) { const want=from ? from.a : low ? Math.atan2(front.x,front.z)+(show.i%2 ? .75 : -.75) : Math.atan2(camera.position.x-target.x,camera.position.z-target.z); from=vantage(target,want,r,h,p=>look(end.set(p.x,Math.max(.9,p.y),p.z))); lost=0; }
			at(from,eye); fov=low ? 50 : 44;
		}
		aim.copy(show.aim ?? target); if(cutting) aim.copy(target); else aim.lerp(target,1-Math.exp(-dt*soft)); show.aim=(show.aim ?? new THREE.Vector3()).copy(aim);
		if(cutting || view==='wait' || view==='open') camera.position.copy(eye); else camera.position.lerp(eye,1-Math.exp(-dt*soft));
		if(s.last) fov-=Math.min(5,show.hold*2.4);
		camera.fov=cutting ? fov : camera.fov+(fov-camera.fov)*(1-Math.exp(-dt*6)); camera.lookAt(aim); if(!aloft && !steady) camera.rotateZ((Math.sin(shown*1.3)+.5*Math.sin(shown*3.1))*.010+(s.mark && !s.fast && beat>0 && beat<.35 ? Math.sin(shown*70)*.012*(1-beat/.35) : 0));
		camera.updateProjectionMatrix(); camera.updateMatrixWorld(); shared.uHole.value.w=0; render(aim,dt);
		const owed=tally(marks,Math.max(time,show.passed)).cost; show.passed=Math.max(show.passed,time); show.cost+=Math.ceil((owed-show.cost)*Math.min(1,dt*7)); $('reelCost').textContent='$'+Math.min(owed,show.cost).toLocaleString('en-US');
	}
	// The nearest police car behind you, if there's one on your tail to film from
	function cruiser(mine) { let best=null; for(let i=1;i<options.cars.length;i++) { const p=carAt(A,i,new THREE.Vector3()), d=p.distanceTo(mine); if(d>5.5 && d<24 && (!best || d<best.d)) best={d,p,f:new THREE.Vector3(0,0,-1).applyQuaternion(options.cars[i].group.quaternion)}; } return best && best.f.dot(end.copy(mine).sub(best.p).normalize())>.6 && options.sight(best.p.clone().setY(2),mine.clone().setY(1.2)) ? best : null; }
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
		options.heat?.(false); if(show) { show=null; metal(Infinity); $('reel').hidden=true; }
		active=null;
		tape.show(live,live,0);
		camera.copy(original,false);
		camera.updateMatrixWorld();
		shared.uHole.value.copy(hole);
		hidden.forEach((m,i)=>m.visible=visible[i]);
		controls.clear();
		panel.hidden=true;
		$('clip').hidden=true;
		document.body.classList.remove('watching','filming'); people.figures.plain=false;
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
		if (show) { if(!repeat && shown>.35) exit(); return true; }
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
		if(show) { premiere(dt); return; }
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
			const r=shot==='low'?6.2:6.6, h=shot==='low'?.5:1.5, cars=tape.traffic(a), look=p=>options.sight(p,gone.copy(target).setY(target.y+.35).lerp(p,.12),cars), at=(v,out)=>out.set(target.x+Math.sin(v.a)*(v.r??r),Math.max(1,target.y+h+v.up),target.z+Math.cos(v.a)*(v.r??r));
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
		story, marks, film:()=>show,
		record:dt=>reel.record(dt,f=>{ tape.write(f); story.add(f.data,reel.time); if(reel.time-trimmed>4) { trimmed=reel.time; story.trim(marks.map(m=>m.time)); } }),
		bust:(done,caption)=>automatic?begin(done,true,caption):done(),
		drop:(done,caption)=>automatic?roll(done,caption):done()};
}
