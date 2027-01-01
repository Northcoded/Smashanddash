// The night as a ride-along telly show: captions in the corner, a helicopter with a heat camera, and a camera crew on the kerb when it all goes wrong.
// Nothing here decides anything. It watches the game and films it. What it says is in episode.js
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { shared } from '../materials.js';
import { pose, place } from './figure.js';
import { manner } from './people.js';
import { Captions, clock, corner, excuses, lines, picker, places, quotes } from './episode.js';

const CSS = `
#show,#air,#pip{position:fixed;pointer-events:none;color:#fff;z-index:5}
#show{left:max(3.6vw,26px);bottom:23vh;max-width:min(46vw,760px);opacity:0;transform:translateX(-14px);transition:opacity .22s,transform .22s;text-shadow:0 2px 0 #000,0 0 9px #000c}
#show.on{opacity:1;transform:none}#show:before{content:"";position:absolute;left:-16px;top:3px;bottom:3px;width:6px;background:linear-gradient(#ff2a2a 50%,#2f6bff 50%)}
#show b{display:block;font:900 clamp(20px,2.7vw,44px)/1.02 "Arial Narrow","Liberation Sans Narrow","Helvetica Neue",Arial,sans-serif}
#show i{display:block;font:700 clamp(13px,1.55vw,25px)/1.25 "Arial Narrow","Liberation Sans Narrow","Helvetica Neue",Arial,sans-serif;color:#ffe08a}
.watching #show{bottom:max(7vh,26px)}
#air{inset:0;font:700 clamp(12px,1.5vw,22px)/1.45 "Courier New",monospace;text-shadow:0 2px 0 #000;white-space:pre}#air[hidden],#pip[hidden],.blurred[hidden]{display:none}
#air span{position:absolute}#air span:nth-of-type(1){left:4%;top:6%}#air span:nth-of-type(2){right:4%;top:6%;text-align:right}#air span:nth-of-type(3){left:4%;bottom:16%}
#air svg{position:absolute;left:50%;top:50%;width:min(34vw,60vh);transform:translate(-50%,-50%);fill:none;stroke:#fff;stroke-width:1.1;filter:drop-shadow(0 1px 0 #000)}
#pip{right:max(1.6vw,16px);top:118px;width:clamp(200px,23vw,380px);aspect-ratio:16/9;border:2px solid #ffffffc8;box-shadow:0 8px 24px #000a;font:700 12px/1.3 "Courier New",monospace;text-shadow:0 1px 0 #000;padding:5px 8px;box-sizing:border-box}
.blurred{position:fixed;z-index:4;border-radius:46%;transform:translate(-50%,-50%);backdrop-filter:blur(11px) saturate(.8);-webkit-backdrop-filter:blur(11px) saturate(.8);pointer-events:none}
#intro{position:fixed;inset:0;z-index:7;background:#000;display:grid;place-content:center;text-align:center;pointer-events:none;transition:opacity .45s}
#intro,#fade.card{font:700 clamp(19px,2.7vw,42px)/1.45 Arial,"Helvetica Neue",sans-serif;color:#fff}#intro i{font-style:normal;color:#ffe08a}
body.touch #show{bottom:auto;top:calc(max(18px,env(safe-area-inset-top)) + 150px);max-width:78vw}body.touch.watching #show{top:auto;bottom:13vh}
@media (max-aspect-ratio:1/1){body.touch #show{top:calc(max(18px,env(safe-area-inset-top)) + 232px)}}`;

// Heat, near enough: what's lit and what's red is hot, and people are white (figure.js sees to that)
export const HEAT = 'float g=clamp(c.r*.85+c.g*.35+c.b*.1,0.,1.);c=vec3(pow(g,.62)*.94+.05)*vec3(.97,1.,.99);';

const arms = { up: (t, k) => [2.5 + Math.sin(t * 2.1 + k) * .07, .36 + Math.sin(t * 1.3 + k) * .05, .5, 0], belt: () => [.1, .35, 1.5, .6], down: () => [0, .06, .1, 0] };

// Clears everybody parked or passing out of the shot. Call what it gives you to put them back
export function clearing(cars, moved, x, z) {
	const far = []; for (const c of cars) { const p = c.body.translation(); if (Math.hypot(p.x - x, p.z - z) < 15 || Math.abs(p.x - x) < 9 && p.z > z - 8 && p.z < z + 21) { far.push([c, { x: p.x, y: p.y, z: p.z }]); c.body.setTranslation({ x: p.x, y: -60, z: p.z }, false); moved(c); } }
	return () => { for (const [c, p] of far) { c.body.setTranslation(p, false); moved(c); } };
}
export function makeShow({ camera, renderer, scene, people, car, cops, units, look, copLight, traffic, moved, hidden, film, state, job, names, drops, phone }) {
	const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
	const el = (html) => { document.body.insertAdjacentHTML('beforeend', html); return document.body.lastElementChild; };
	const low = el('<div id="show"><b></b><i></i></div>'), air = el('<div id="air" hidden><span></span><span></span><span></span><svg viewBox="-60 -42 120 84"><path d="M-50-22V-36H-34M34-36H50V-22M50 22V36H34M-34 36H-50V22M-26 0H-8M8 0H26M0-20V-8M0 8V20"/></svg></div>');
	const pip = el('<div id="pip" hidden></div>'), blur = el('<div class="blurred" hidden></div>');
	const captions = new Captions(), pick = picker(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	let played = 0, was = null, shown = null, airTime = 0;
	const time = () => clock(played, drops()), write = (now) => { if (now === shown) return; shown = now; low.classList.toggle('on', !!now); if (now) { low.children[0].textContent = now.title; low.children[1].textContent = now.line; } };
	const title = () => `${time()}  ${corner(car.group.position)}`;

	// ---- While you play
	function update(dt, robbing) {
		played += dt;
		const phase = robbing ? 'rob' : state.phase;
		if (phase !== was) {
			if (phase === 'rob') captions.ask(time() + '  ' + job().name, lines.arrive[job().id], 2);
			if (phase === 'run') captions.ask(title(), lines.run[job().id], 2, 5);
			was = phase;
		} else if (phase === 'run' && Math.random() < dt * .03) captions.ask(title(), pick('plain', lines.plain));
		write(captions.update(dt));
		airTime = Math.max(0, airTime - dt);
	}
	const on = (events) => {
		events.addEventListener('crew.ejected', (e) => captions.ask(names[people.crew.findIndex((p) => p.seat === e.detail.crewId)] ?? 'SUSPECT', pick('fly', lines.fly), 1, 3));
		events.addEventListener('police.spikes', () => captions.ask(title(), lines.spikes, 1, 3.4));
		events.addEventListener('police.deployed', (e) => { if (e.detail.level >= 4) { airTime = 9; captions.ask('AIR 3', lines.air, 3, 4.5); } });
	};

	// ---- The black cards
	const before = (site, done = drops()) => ({ title: `${clock(played, done)}\n${places[site.id]}`, line: `“${pick(site.id, quotes[site.id])}”` });
	function intro(site) {
		const c = before(site), d = el(`<div id="intro"><div></div><i></i></div>`); d.children[0].textContent = c.title; d.children[0].style.whiteSpace = 'pre'; d.children[1].textContent = c.line;
		const go = () => { d.style.opacity = 0; setTimeout(() => d.remove(), 500); removeEventListener('keydown', go); removeEventListener('pointerdown', go); };
		setTimeout(go, 2600); addEventListener('keydown', go); addEventListener('pointerdown', go);
	}

	// ---- The helicopter's camera. A small screen in the corner, a new picture every fourth frame like the real thing
	const eye = new THREE.PerspectiveCamera(20, 16 / 9, 1, 320), feed = phone ? null : new THREE.WebGLRenderTarget(384, 216, { type: THREE.HalfFloatType });
	const quad = feed && new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: feed.texture } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D t;void main(){vec3 c=texture2D(t,v).rgb*1.5;c=pow(c/(1.+c),vec3(.4545));${HEAT}gl_FragColor=vec4(smoothstep(vec3(.3),vec3(.95),c)*.95+.03,1.);}` }));
	let frame = 0;
	function feedFrame(high) {
		const live = feed && high && airTime > 0 && units?.air.visible; if (pip.hidden === !!live) { pip.hidden = !live; frame = 0; } if (!live) return;
		if (frame++ % 4 === 0) {
			pip.textContent = `AIR 3  WHITE HOT\n${time()}`; pip.style.whiteSpace = 'pre';
			const p = car.group.position, a = units.air.position; eye.position.set(a.x, a.y + 12, a.z); if (Math.hypot(a.x - p.x, a.z - p.z) < 6) eye.position.x += 12; eye.lookAt(p); eye.updateMatrixWorld();
			const auto = renderer.shadowMap.autoUpdate, old = renderer.getRenderTarget(), gone = [units.air, units.beam, units.spot], were = gone.map((o) => o.visible); gone.forEach((o) => { o.visible = false; });
			renderer.shadowMap.autoUpdate = false; shared.uHeat.value = 1; renderer.setRenderTarget(feed); renderer.clear(); renderer.render(scene, eye); shared.uHeat.value = 0;
			renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto; gone.forEach((o, i) => { o.visible = were[i]; });
		}
		const r = pip.getBoundingClientRect(), port = renderer.getViewport(new THREE.Vector4()), clear = renderer.autoClear, k = renderer.getPixelRatio(), size = renderer.getDrawingBufferSize(new THREE.Vector2()), sx = size.x / innerWidth / k, sy = size.y / innerHeight / k;
		renderer.setRenderTarget(null); renderer.autoClear = false; renderer.setViewport(r.left * sx, (innerHeight - r.bottom) * sy, r.width * sx, r.height * sy); quad.render(renderer); renderer.setViewport(port); renderer.autoClear = clear;
	}
	// The whole screen, for replays
	function heat(yes) { const v = yes ? 1 : 0;
		// Engines run hot
		if (yes) { const l = copLight[1], p = car.group.position; l.color.setHex(0xffffff); l.position.set(p.x, p.y + 3.4, p.z); l.intensity = 70; l.distance = 9; } else if (shared.uHeat.value) { copLight[1].color.setHex(0x2a55ff); copLight[1].distance = 14; copLight[1].intensity = 0; }
		if (shared.uHeat.value === v) return;
		shared.uHeat.value = v; look.grade.uniforms.heat.value = v; air.hidden = !yes; if (yes) [`AIR 3\nWHITE HOT`, `${time()}\nTRACKING`, 'SUSPECT VEHICLE: RED. PROBABLY'].forEach((t, i) => { air.children[i].textContent = t; }); }

	// ---- The kerb. Everyone stands where they're told, a man with a camera on his shoulder films it, and it ends with a black card
	const pad = new THREE.Mesh(new THREE.BoxGeometry(.13, .19, .015), new THREE.MeshStandardMaterial({ color: 0xe9e2c8, roughness: .9 })), pen = new THREE.Mesh(new THREE.BoxGeometry(.012, .16, .012), new THREE.MeshStandardMaterial({ color: 0x15171c })); pad.visible = false; scene.add(pad); scene.add(pen); pen.visible = false;
	let kerb = null; const original = camera.clone(false), v = new THREE.Vector3(), q = new THREE.Quaternion(), hole = new THREE.Vector4();
	function busted(done) {
		if (kerb) return;
		const side = car.group.position.x >= 0 ? 0 : -76, cast = people.crew, star = pick('star', [0, 1, 2, 3].filter((i) => i < cast.length)), others = [0, 1, 2, 3].filter((i) => i !== star);
		const where = [car, ...cops.map((u) => u.car)], spots = [[40.9, 13.4, .35], [36.0, 10.3, 2.5], [32.6, 17.2, .9]], X = (x) => x + side;
		kerb = { t: 0, done, side, star, pal: others[0], sat: others[1], runs: others[2], lit: cops[0], back: where.map((c) => [c.group.position.clone(), c.group.quaternion.clone(), c.group.visible]), seen: hidden.map((m) => m.visible), fill: copLight[1].color.getHex() };
		// Anybody parked in the shot has to move. They get their space back
		kerb.clear = clearing(traffic(), moved, X(37), 13);
		where.forEach((c, i) => { const [x, z, yaw] = spots[i]; c.group.position.set(X(x), .3, z); c.group.quaternion.setFromAxisAngle(v.set(0, 1, 0), yaw); c.group.visible = true; });
		hidden.forEach((m) => { m.visible = false; }); original.copy(camera, false); hole.copy(shared.uHole.value); shared.uHole.value.w = 0; document.body.classList.add('watching'); captions.clear();
		write({ title: names[star], line: pick('excuse', [...excuses[job().id], ...excuses[job().id], ...excuses.any]) });
	}
	// Everybody starts from how they really stand, breathing and shifting their weight, and does their bit on top
	const mixed = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ease = (t, a, b) => THREE.MathUtils.smoothstep(t, a, b);
	const stand = (p, x, z, yaw, habits, set) => { p.t = kerb.t + (p.seat ?? p.badge ?? 5) * 7.3 + 3; p.phase = 0; p.weight = Math.sin(kerb.t * .55 + x) > 0 ? 1 : -1; const b = manner(p, habits), extra = { headNod: p.nod ?? 0, headYaw: p.look ?? 0 }, turn = { yaw: 0 }; b.sway = (b.sway ?? 0) + Math.sin(kerb.t * .8 + x * 3) * .028; b.roll = (b.roll ?? 0) + Math.sin(kerb.t * .8 + x * 3) * .030; b.twist = Math.sin(kerb.t * .6 + x) * .10; p.f.yell = 0; set?.(b, extra, p, turn); place(pose(b), p.f.p, x + kerb.side, .04, z, yaw + turn.yaw, p.f.size); people.figures.show(p.f, { size: p.f.size, ...extra }); };
	const talk = (t) => Math.max(0, Math.sin(t * 13) * .5 + Math.sin(t * 7.3) * .5) * (Math.sin(t * 1.7) > -.55 ? .55 : 0);
	function kerbFrame(dt) {
		const k = kerb, t = k.t += dt, C = people.crew, P = people.police, F = people.figures, side = k.side;
		if (t > 6.4) { leave(); return; }
		F.begin();
		const HEAD = [2.55, .95, 1.05, 1.75], SHRUG = [.28, .42, 1.95, -.55];
		const beat = (a) => [.45 + a * .35, .22, 1.15 + a * .75, -.15];
		// The one with the story: leans in, throws his hands about, points at his mate, then a great big shrug
		stand(C[k.star], 38.0, 15.6, -.10, { talk: .9 * (1 - ease(t, 4.2, 4.5)) }, (b, e, p, turn) => { const point = ease(t, 2.3, 2.5) * (1 - ease(t, 3.5, 3.8)), shrug = ease(t, 4.2, 4.5); b.arms[1] = mixed(b.arms[1], [1.45, 1.05 + Math.sin(t * 17) * .05, .1, 0], point); b.arms = b.arms.map((a, i) => mixed(mixed(a, beat(Math.max(0, Math.sin(t * 5.3 + i * 2.1))), i && point > .1 ? 0 : .85 * (1 - shrug)), SHRUG, shrug)); b.lean += .14 * Math.max(0, Math.sin(t * 1.9)) + .05; b.roll += shrug * .07; turn.yaw = Math.sin(t * 1.3) * .16 - point * .25; e.headYaw = -turn.yaw * .7 - point * .55; e.headNod = Math.sin(t * 6.1) * .09 - shrug * .18; p.f.yell = talk(t) + shrug * .1; });
		// His mate: on his knees, hands on his head, looking for the camera, then caught looking
		stand(C[k.pal], 36.75, 16.1, .28, {}, (b, e) => { b.legs = [[-.04, .10, 1.50], [.10, .13, 1.56]]; b.hip = .50; b.arms = [HEAD.slice(), HEAD.slice()]; b.lean = .06 + .05 * Math.sin(t * 1.1); b.arms[0][0] += Math.sin(t * 1.7) * .08; const peek = ease(t, 1.5, 1.8) * (1 - ease(t, 3.0, 3.2)); e.headYaw = -.35 + peek * .9 + Math.sin(t * .9) * .12; e.headNod = .22 - peek * .34; });
		// One sat in the road with his head in his hands. He looks up, sees the camera, and goes back to it
		stand(C[k.sat], 35.25, 14.9, .55, {}, (b, e) => { const up = ease(t, 3.1, 3.5) * (1 - ease(t, 4.7, 5.0)); b.legs = [[2.20, .20, 1.56], [2.12, .16, 1.42]]; b.hip = .13; b.lean = .62 - up * .42 + Math.sin(t * 1.3) * .03; b.arms = [[1.35, .12, 1.15, .55], [1.35, .12, 1.15, .55]].map((a) => mixed(a, [.9, .2, .5, .2], up)); e.headNod = .55 - up * .75; e.headYaw = up * -.35; });
		// There's always one. And the one chasing him isn't built for it
		const go = 6.1 * (t - .9), step = t * 14, running = (s, puff) => (b) => { b.legs = [[.95 * Math.sin(step + s), .03, .5 + .95 * Math.max(0, Math.cos(step + s))], [-.95 * Math.sin(step + s), .03, .5 + .95 * Math.max(0, -Math.cos(step + s))]]; b.arms = puff ? [[-.6 * Math.sin(step + s), .35, 1.5, .1], [.6 * Math.sin(step + s), .35, 1.5, .1]] : [[2.5 + Math.sin(step) * .4, .5, .4, 0], [2.5 - Math.sin(step) * .4, .5, .4, 0]]; b.lean = puff ? .30 : .12; b.roll = Math.sin(step + s) * (puff ? .10 : .05); b.twist = Math.sin(step + s) * .22; };
		if (go < 27) { stand(C[k.runs], 28.0 + go, 5.6, Math.PI / 2, {}, (b, e, p) => { running(0)(b); p.f.yell = .8; e.headYaw = go > 9 ? .9 : 0; }); if (P[3]) stand(P[3], 25.4 + go * .86, 5.9, Math.PI / 2, {}, running(1.7, 1)); }
		// Taking it all down in a notebook. Stops, looks at him, shakes his head, carries on
		if (P[0]) stand(P[0], 39.55, 15.9, -1.0, {}, (b, e) => { const stop = ease(t, 2.5, 2.8) * (1 - ease(t, 4.6, 4.9)); b.arms = [[.72, .10, 1.45, .62], [.66, .10, 1.55, .80 + Math.sin(t * 19) * .10 * (1 - stop)]]; e.headNod = .42 - stop * .42; e.headYaw = stop * (.25 + Math.sin(t * 7) * .22); b.lean += .04; }); if (P[0]) { const p = P[0].f.p, at = (n) => [p[n * 3], p[n * 3 + 1], p[n * 3 + 2]], [L, R] = [at(6), at(7)]; pad.visible = pen.visible = true; pad.position.set(L[0] - .03, L[1] + .05, L[2] + .03); pad.rotation.set(-.9, -1.0, 0, 'YXZ'); pen.position.set(R[0] - .02, R[1] + .07, R[2] + .02); pen.rotation.set(.5, 0, .5); }
		// Thumbs in his belt, rocking on his heels, checking nobody else is filming
		if (P[1]) stand(P[1], 35.0, 12.9, .75, {}, (b, e, p, turn) => { const wave = ease(t, 3.6, 3.9) * (1 - ease(t, 5.1, 5.4)); b.arms = [[.12, .42, 1.45, .75], mixed([.12, .42, 1.45, .75], [1.25, .45, .35 + Math.sin(t * 9) * .25, 0], wave)]; b.lean = -.05 + Math.sin(t * 1.9) * .045; turn.yaw = Math.sin(t * .7) * .22 + wave * -.5; e.headYaw = Math.sin(t * 1.1) * .45 * (1 - wave) + wave * .3; p.f.yell = wave * .35; });
		F.end();
		// On somebody's shoulder, walking in a little
		const w = still ? 0 : 1, sway = (a, f) => (Math.sin(t * f + a) + .6 * Math.sin(t * f * 2.3 + a * 3)) * w, near = THREE.MathUtils.smoothstep(t, .2, 5.5);
		camera.position.set(37.15 + side + sway(0, 1.3) * .035, 1.7 + sway(2, 1.9) * .025, 20.7 - near * .9); camera.up.set(0, 1, 0); camera.lookAt(37.5 + side + sway(1, .9) * .05, 1.16 + near * .12 + sway(4, 1.2) * .03, 15); camera.rotateZ(.035 * Math.sin(t * .8) * w); camera.fov = 38 - near * 5; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
		// The light on top of the camera, and the one on top of the car
		const fill = copLight[1]; fill.color.setHex(0xfff1da); fill.position.copy(camera.position); fill.position.y += .35; fill.intensity = 30 * Math.min(1.1, camera.position.z - 15.2) ** .8; fill.distance = 15;
		for (const u of cops) u.car.siren(dt, 1);
		const red = cops[0]?.car.bar[0].on; copLight[0].color.setHex(red ? 0xff2222 : 0x2a55ff); copLight[0].position.set(36 + side, 2.4, 10.3); copLight[0].intensity = 46; copLight[0].shadow.needsUpdate = true;
		// One of them signed the form to have his face hidden
		const h = C[k.pal].f.p; v.set(h[0], h[1] + .02, h[2]); const d = v.distanceTo(camera.position); v.project(camera); blur.hidden = v.z > 1; const size = .36 / d / Math.tan(camera.fov * Math.PI / 360) * innerHeight / 2 * camera.zoom; blur.style.cssText = `left:${(v.x + 1) / 2 * innerWidth}px;top:${(1 - v.y) / 2 * innerHeight}px;width:${size}px;height:${size * 1.25}px`;
		film(v.set(37.5 + side, 1, 15), dt);
	}
	function leave() {
		const k = kerb; if (!k) return; kerb = null; blur.hidden = true; pad.visible = pen.visible = false; write(null); document.body.classList.remove('watching');
		[car, ...cops.map((u) => u.car)].forEach((c, i) => { c.group.position.copy(k.back[i][0]); c.group.quaternion.copy(k.back[i][1]); c.group.visible = k.back[i][2]; });
		k.clear();
		hidden.forEach((m, i) => { m.visible = k.seen[i]; }); copLight[1].color.setHex(k.fill); copLight[1].distance = 14;
		camera.copy(original, false); camera.updateMatrixWorld(); shared.uHole.value.copy(hole); k.done();
	}
	return { clock: time, update, on, before, intro, heat, busted, captions, corner: feedFrame, draw: kerbFrame, get active() { return !!kerb; },
		// Any key moves on, once it's had a moment
		skip() { if (kerb && kerb.t > .6) leave(); return !!kerb; }, reset() { was = null; captions.clear(); write(null); airTime = 0; pip.hidden = true; }, quiet() { write(null); pip.hidden = true; } };
}
