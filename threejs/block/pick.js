// Between jobs: three parts, the car under a lamp, and each part shown on it while you make up your mind
import * as THREE from 'three';
import { upgrades } from './upgrades.js';
import { clearing } from './show.js';
import { emit } from './events.js';
import { shared } from '../materials.js';

const CSS = `
#pick{position:fixed;inset:0;z-index:6;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:14px;padding:0 max(20px,env(safe-area-inset-right)) max(26px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left));color:#fff;background:linear-gradient(transparent 52%,#05070cd9 88%);font-family:"Arial Narrow","Liberation Sans Narrow","Helvetica Neue",Arial,sans-serif}
#pick[hidden]{display:none}#pick h2{position:absolute;left:max(3.6vw,26px);top:max(4vh,22px);margin:0;font-weight:900;font-size:clamp(26px,3.6vw,58px);line-height:1;text-shadow:0 2px 0 #000,0 0 12px #000a}#pick h2 small{display:block;font-size:.5em;line-height:1.5;font-weight:700;color:#ffe08a}
#pick .row{display:flex;gap:12px;width:min(1120px,100%)}
#pick button{flex:1 1 0;min-width:0;text-align:left;color:#fff;background:#0d1017e0;border:2px solid #ffffff2e;border-radius:3px;padding:14px 16px 13px;font:inherit;cursor:pointer;transition:transform .12s,background .12s,border-color .12s}
#pick button b{display:block;font-weight:900;font-size:clamp(19px,2.1vw,31px);line-height:1.05}#pick button span{display:block;margin-top:5px;font-weight:700;font-size:clamp(13px,1.25vw,18px);line-height:1.2;color:#ffe08a}#pick button i{display:block;margin-top:6px;font:400 clamp(12px,1.05vw,15px)/1.3 Arial,sans-serif;color:#c9ced8}
#pick button.on{border-color:#fff;background:#1a2030f2;transform:translateY(-7px)}#pick button.got{background:#fff;color:#0d1017;border-color:#fff}#pick button.got span{color:#a0321e}#pick button.got i{color:#444}
#pick p{margin:0;font:400 13px Arial,sans-serif;color:#ffffffa8}
@media (max-aspect-ratio:1/1){#pick .row{flex-direction:column;gap:9px}#pick button{flex:none;padding:12px 15px}#pick button.on{transform:translateX(6px)}#pick h2{top:calc(env(safe-area-inset-top) + 26px)}}
@media (max-height:480px){#pick button i{display:none}#pick button{padding:9px 12px}}`;

export function makePick({ camera, car, cops, parts, mods, film, hidden, traffic, moved, copLight, fitted }) {
	const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
	document.body.insertAdjacentHTML('beforeend', '<section id="pick" hidden aria-label="Pick one part"><h2></h2><div class="row"></div><p>← → to look  •  E or ENTER to bolt it on</p></section>');
	if (matchMedia('(pointer: coarse)').matches) document.body.lastElementChild.querySelector('p').textContent = 'Tap to look  •  Tap again to bolt it on';
	const el = document.body.lastElementChild, row = el.querySelector('.row'), original = camera.clone(false), hole = new THREE.Vector4(), to = new THREE.Vector3(), yaw0 = .5, q = new THREE.Quaternion();
	let S = null;
	function look(i) { if (!S || S.got || i === S.i && S.cards[i].classList.contains('on')) return; S.i = i; S.cards.forEach((c, k) => c.classList.toggle('on', k === i)); parts.show(mods.owned, S.ids[i]); }
	function take(i) { if (!S || S.got || S.t < .45) return; look(i); S.got = .0001; S.cards[i].classList.add('got'); S.cards[i].children[0].textContent = 'BOLTED ON'; mods.add(S.ids[i]); emit('part.fitted', { part: S.ids[i], position: { x: S.x, y: 1, z: S.z } }); navigator.vibrate?.(20); }
	function open(ids, heading, done) {
		const side = car.group.position.x >= 0 ? 0 : -76, x = 37 + side, z = 13, g = car.group;
		S = { ids, done, t: 0, got: 0, i: -1, x, z, back: [g.position.clone(), g.quaternion.clone()], seen: hidden.map((m) => m.visible), cops: cops.map((u) => u.car.group.visible), clear: clearing(traffic(), moved, x, z), fill: copLight[1].color.getHex(), a: null };
		g.position.set(x, .3, z); g.quaternion.setFromAxisAngle(to.set(0, 1, 0), yaw0); g.visible = true; hidden.forEach((m) => { m.visible = false; }); cops.forEach((u) => { u.car.group.visible = false; });
		original.copy(camera, false); hole.copy(shared.uHole.value); shared.uHole.value.w = 0; document.body.classList.add('watching');
		el.querySelector('h2').innerHTML = `PICK ONE<small></small>`; el.querySelector('small').textContent = heading;
		row.replaceChildren(...ids.map((id, i) => { const u = upgrades[id], b = document.createElement('button'); for (const [tag, text] of [['b', u.name], ['span', u.does], ['i', u.joke]]) { const n = document.createElement(tag); n.textContent = text; b.append(n); } b.onpointerenter = (e) => { if (e.pointerType === 'mouse') look(i); }; b.onclick = () => { if (matchMedia('(pointer: coarse)').matches && S?.i !== i) look(i); else take(i); }; return b; })); S.cards = [...row.children]; el.hidden = false; look(0);
	}
	function key(code) {
		if (!S) return; const n = S.ids.length;
		if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowUp' || code === 'KeyW') look((S.i + n - 1) % n); if (code === 'ArrowRight' || code === 'KeyD' || code === 'ArrowDown' || code === 'KeyS') look((S.i + 1) % n);
		if (code === 'KeyE' || code === 'Enter' || code === 'Space') take(S.i); const d = /^Digit([1-3])$/.exec(code); if (d && d[1] <= n) take(d[1] - 1);
	}
	function pad(p, was) { const hit = (b) => p.buttons[b]?.pressed && !was[b], x = p.axes[0] ?? 0; if (hit(14) || x < -.5 && !(S.stick < 0)) key('ArrowLeft'); if (hit(15) || x > .5 && !(S.stick > 0)) key('ArrowRight'); S.stick = Math.abs(x) > .5 ? Math.sign(x) : 0; if (hit(0)) key('Enter'); }
	function draw(dt) {
		S.t += dt; if (S.got) { S.got += dt; if (S.got > 1.05) { leave(); return; } }
		const u = upgrades[S.ids[S.i]], tall = camera.aspect < 1, [deg, h, r] = u.view, want = yaw0 + Math.PI + deg * Math.PI / 180;
		// Round to the part, the short way, and then it keeps drifting a little
		S.a ??= [want - .9, h + .5, r + 1]; const k = 1 - Math.exp(-dt * 4.2); S.a[0] += Math.atan2(Math.sin(want - S.a[0]), Math.cos(want - S.a[0])) * k; S.a[1] += (h - S.a[1]) * k; S.a[2] += (r - S.a[2]) * k;
		const a = S.a[0] + Math.sin(S.t * .35) * .10, R = S.a[2] * (tall ? 1.9 : 1.12); camera.position.set(S.x + Math.sin(a) * R, S.a[1] + .35, S.z + Math.cos(a) * R); camera.up.set(0, 1, 0);
		// The car sits above the cards
		camera.fov = tall ? 46 : 40; const off = (u.view[3] ?? 0) * (tall ? .6 : .5); camera.lookAt(S.x - Math.sin(yaw0) * off, tall ? -.95 : .22, S.z - Math.cos(yaw0) * off); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
		const l = copLight[1]; l.color.setHex(0xfff0d8); l.position.copy(camera.position).lerp(to.set(S.x, 1, S.z), .25); l.position.y += 1.6; l.intensity = 40; l.distance = 16; copLight[0].intensity = 0;
		// It drops a little on its springs when the thing goes on
		car.group.position.y = .3 - (S.got ? Math.exp(-S.got * 7) * Math.sin(S.got * 24) * .07 : 0);
		film(to.set(S.x, 1, S.z), dt);
	}
	function leave() {
		const s = S; if (!s) return; S = null; el.hidden = true; document.body.classList.remove('watching'); car.group.position.copy(s.back[0]); car.group.quaternion.copy(s.back[1]); s.clear(); hidden.forEach((m, i) => { m.visible = s.seen[i]; }); cops.forEach((u, i) => { u.car.group.visible = s.cops[i]; });
		const l = copLight[1]; l.color.setHex(s.fill); l.distance = 14; l.intensity = 0; camera.copy(original, false); camera.updateMatrixWorld(); shared.uHole.value.copy(hole); fitted(); s.done();
	}
	return { open, key, pad, draw, get active() { return !!S; } };
}
