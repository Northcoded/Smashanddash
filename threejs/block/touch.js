// Thumbs. Left one steers, or walks when you're on foot: put it down anywhere on that side. Right one has the pedals.
// It only ever fills in the same fields the keyboard does, so nothing else needs to know.
import { prompts } from './phone.js';

const REACH = 56;
export function stick(x, y, walking) {
	if (!walking) { const k = Math.min(1, Math.max(0, (Math.abs(x) - 5) / (REACH - 9))); return { steer: k ? -Math.sign(x) * k ** 1.45 : 0 }; }
	const far = Math.hypot(x, y) > 13, a = Math.abs(x), b = Math.abs(y); return { up: far && y < 0 && b > a * .45, down: far && y > 0 && b > a * .45, left: far && x < 0 && a > b * .45, right: far && x > 0 && a > b * .45 };
}

const CSS = `
canvas{touch-action:none}#pause{touch-action:pan-y;overscroll-behavior:contain}
html,body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;overscroll-behavior:none}
#touch{position:fixed;inset:0;z-index:1;touch-action:none;--l:max(14px,env(safe-area-inset-left));--r:max(14px,env(safe-area-inset-right));--b:max(16px,env(safe-area-inset-bottom));font:italic 900 15px/1 'Arial Black',Impact,sans-serif;color:#fff}
.watching #touch,#touch.off{display:none}
#touch>*{position:absolute}
#touch .base{width:124px;height:124px;border-radius:50%;left:calc(var(--l) + 14px);bottom:calc(var(--b) + 14px);background:#100a2680;border:2px solid #ffffff38;box-sizing:border-box;pointer-events:none;transition:opacity .2s}
#touch .base.idle{opacity:.6}
#touch .base::before,#touch .base::after{content:'';position:absolute;top:50%;translate:0 -50%;border:8px solid transparent}
#touch .base::before{left:4px;border-right-color:#ffffff9c}#touch .base::after{right:4px;border-left-color:#ffffff9c}
#touch .knob{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px;border-radius:50%;background:linear-gradient(160deg,#ff5c97,#ffb257);box-shadow:0 4px 16px #0008}
#touch .key{display:grid;place-items:center;text-align:center;box-sizing:border-box;border-radius:50%;background:#100a269e;border:2px solid #ffffff4d;transition:scale .08s,background .08s;pointer-events:none}
#touch .key.on{scale:.93;background:#ff4f8ce0;border-color:#fff}
#touch .gas{width:104px;height:104px;right:var(--r);bottom:var(--b);font-size:21px;border-color:#6dff9dcc}
#touch .gas.on{background:#1fae63e6}
#touch .brake{width:76px;height:76px;right:calc(var(--r) + 116px);bottom:var(--b);font-size:14px}
#touch .slide{width:76px;height:76px;right:calc(var(--r) + 84px);bottom:calc(var(--b) + 88px);font-size:14px;border-color:#63dcffcc}
#touch .act,#touch .send{border-radius:4px;transform:skewX(-9deg);min-width:112px;max-width:46vw;min-height:50px;padding:10px 16px;font-size:16px;right:var(--r);background:linear-gradient(90deg,#ff4f8c,#ffb257);color:#1b1038;border:0;box-shadow:0 5px 20px #0008}
#touch .act{bottom:calc(var(--b) + 186px)}#touch .send{bottom:calc(var(--b) + 246px);background:#2a1b52f2;color:#fff}
#touch .nitro,#touch .oil{width:68px;height:68px;font-size:12px;line-height:1.1;white-space:pre}#touch .nitro{right:calc(var(--r) + 170px);bottom:calc(var(--b) + 92px);border-color:#4fa8ffd9}#touch .oil{right:calc(var(--r) + 204px);bottom:var(--b);border-color:#ffc23cd9}#touch .empty{opacity:.35}#touch.foot .nitro,#touch.foot .oil{display:none}
#touch.foot .gas,#touch.foot .brake,#touch.foot .slide{display:none}
#touch.foot .act{width:104px;height:104px;min-width:0;padding:6px;border-radius:50%;transform:none;bottom:var(--b);font-size:17px}#touch.foot .send{bottom:calc(var(--b) + 118px)}
#touch [hidden]{display:none!important}
body.touch #crew{bottom:auto!important;left:max(16px,env(safe-area-inset-left))!important;top:64px;font-size:11px!important;max-width:46vw}
body.touch #pauseOpen{width:46px;height:46px;left:max(14px,env(safe-area-inset-left));top:max(12px,env(safe-area-inset-top))}
body.touch #hud>#cash,body.touch #hud>#bag,body.touch #hud>#spree{right:max(18px,env(safe-area-inset-right))}
body.touch #clip{bottom:auto;top:16vh}
body.touch #pause button span,body.touch #pause summary span{display:none}
body.touch #replay button{padding:11px 13px}
body.touch .radioline{bottom:auto!important;top:112px;font-size:13px!important}
@media (max-aspect-ratio:1/1){
 body.touch #hud>#cash{top:max(18px,env(safe-area-inset-top));font-size:28px}
 body.touch #hud>#bag{top:calc(max(18px,env(safe-area-inset-top)) + 32px);font-size:13px}
 body.touch #hud>#goal{top:calc(max(18px,env(safe-area-inset-top)) + 58px);max-width:84vw;font-size:15px}
 body.touch #hud>#way{top:calc(max(18px,env(safe-area-inset-top)) + 106px)}
 body.touch #hud>#spree{top:calc(max(18px,env(safe-area-inset-top)) + 8px);right:auto;left:72px;font-size:9px;padding:5px 8px;max-width:44vw;white-space:normal;line-height:1.25}
 body.touch #crew{top:calc(max(18px,env(safe-area-inset-top)) + 178px);max-width:80vw}
 body.touch .radioline{top:calc(max(18px,env(safe-area-inset-top)) + 178px)}
 #touch{--b:max(34px,env(safe-area-inset-bottom))}#touch .nitro{right:calc(var(--r) + 2px);bottom:calc(var(--b) + 114px)}#touch .oil{right:calc(var(--r) + 76px);bottom:calc(var(--b) + 172px)}#touch.geared:not(.foot) .act{bottom:calc(var(--b) + 252px)}#touch.geared:not(.foot) .send{bottom:calc(var(--b) + 312px)}
}
@media (max-height:480px){
 #touch .act{bottom:calc(var(--b) + 176px)}#touch .send{right:calc(var(--r) + 168px);bottom:calc(var(--b) + 176px)}
 body.touch #hud>#toast{font-size:21px;top:30%}body.touch #hud>#spree{font-size:9px;padding:4px 8px;top:54px}body.touch #hud>#bag{top:42px;font-size:12px}body.touch #hud:has(#bag:not([hidden])) #spree{top:62px}
}`;

export class Touch {
	constructor(keys) {
		this.keys = keys; this.held = new Map(); this.walking = false; this.thumb = null;
		const style = document.createElement('style'); style.textContent = CSS; document.head.append(style); document.body.classList.add('touch');
		const el = this.el = document.createElement('div'); el.id = 'touch';
		el.innerHTML = '<div class="base idle"><div class="knob"></div></div><div class="key slide">SLIDE</div><div class="key brake">BRAKE</div><div class="key gas">GAS</div><div class="key send" hidden></div><div class="key act" hidden></div><div class="key nitro" hidden></div><div class="key oil" hidden></div>';
		document.body.append(el);
		const $ = (c) => el.querySelector('.' + c); this.base = $('base'); this.knob = $('knob'); this.act = $('act'); this.send = $('send'); this.extra = { nitro: $('nitro'), oil: $('oil') }; this.pedals = { up: $('gas'), down: $('brake'), handbrake: $('slide') };
		el.addEventListener('pointerdown', (e) => this.down(e)); el.addEventListener('pointermove', (e) => this.move(e));
		for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, (e) => this.up(e));
		for (const t of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault());
	}
	over(node, e, slack) { if (node.hidden) return false; const r = node.getBoundingClientRect(); if (!r.width) return false; return e.clientX > r.left - slack && e.clientX < r.right + slack && e.clientY > r.top - slack && e.clientY < r.bottom + slack; }
	down(e) {
		e.preventDefault(); try { this.el.setPointerCapture(e.pointerId); } catch { /* already gone */ }
		for (const [node, key] of [[this.act, 'action'], [this.send, 'send'], [this.extra.nitro, 'nitro'], [this.extra.oil, 'oil']]) if (this.over(node, e, 8)) { this.keys[key] = true; node.classList.add('on'); this.held.set(e.pointerId, { button: node }); navigator.vibrate?.(12); return; }
		if (!this.thumb && e.clientX < innerWidth * .46) {
			this.thumb = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.held.set(e.pointerId, { thumb: true });
			Object.assign(this.base.style, { left: e.clientX - 62 + 'px', top: e.clientY - 62 + 'px', bottom: 'auto' }); this.base.classList.remove('idle'); this.steer(e); return;
		}
		this.held.set(e.pointerId, { pedal: true, x: e.clientX, y: e.clientY }); this.press();
	}
	move(e) {
		const h = this.held.get(e.pointerId); if (!h) return;
		if (h.thumb) this.steer(e); else if (h.pedal) { h.x = e.clientX; h.y = e.clientY; this.press(); }
	}
	up(e) {
		const h = this.held.get(e.pointerId); if (!h) return; this.held.delete(e.pointerId);
		if (h.button) h.button.classList.remove('on'); if (h.thumb) this.rest(); if (h.pedal) this.press();
	}
	steer(e) {
		const t = this.thumb; let x = e.clientX - t.x, y = e.clientY - t.y; const d = Math.hypot(x, y);
		// Past the edge the ring follows, so turning back always answers at once
		if (d > REACH) { const k = 1 - REACH / d; t.x += x * k; if (this.walking) t.y += y * k; x = e.clientX - t.x; y = e.clientY - t.y; this.base.style.left = t.x - 62 + 'px'; if (this.walking) this.base.style.top = t.y - 62 + 'px'; }
		this.at = [x, y]; const s = Math.min(1, REACH / (Math.hypot(x, y) || 1)); this.knob.style.translate = `${x * s}px ${this.walking ? y * s : 0}px`; this.apply();
	}
	apply() {
		const k = this.keys; if (!this.thumb) return; const s = stick(...this.at, this.walking);
		if (this.walking) { delete k.steer; Object.assign(k, s); } else k.steer = s.steer;
	}
	rest() {
		this.thumb = null; this.at = undefined; this.knob.style.translate = ''; this.base.classList.add('idle'); this.base.removeAttribute('style'); delete this.keys.steer;
		if (this.walking) this.keys.up = this.keys.down = this.keys.left = this.keys.right = false;
	}
	press() {
		// A thumb laid across two pedals works both, which is how you hold a slide
		if (this.walking) return;
		for (const [key, node] of Object.entries(this.pedals)) { let on = false; for (const h of this.held.values()) if (h.pedal) { const r = node.getBoundingClientRect(); if (Math.hypot(h.x - r.left - r.width / 2, h.y - r.top - r.height / 2) < r.width / 2 + 13) on = true; }
			if (on !== node.classList.contains('on')) { node.classList.toggle('on', on); if (on && key === 'handbrake') navigator.vibrate?.(8); } this.keys[key] = on; }
	}
	clear() { this.held.clear(); for (const n of this.el.querySelectorAll('.on')) n.classList.remove('on'); if (this.thumb) this.rest(); delete this.keys.steer; }
	// Once a frame. Gives back the sign's text with the button names taken out of it
	update(text, { foot, busy, place, gear = [] }) {
		for (const [id, n] of Object.entries(this.extra)) { const g = gear.find((q) => q[0] === id), t = g ? `${id.toUpperCase()}\n${g[1]}` : ''; if (n.textContent !== t) { n.textContent = t; n.hidden = !g; n.classList.toggle('empty', !!g && !g[1]); } }
		this.el.classList.toggle('geared', gear.length > 0);
		if (this.busy !== busy) { this.busy = busy; this.el.classList.toggle('off', busy); if (busy) this.clear(); }
		if (this.walking !== foot) { this.clear(); for (const k of ['up', 'down', 'left', 'right', 'handbrake']) this.keys[k] = false; this.walking = foot; this.el.classList.toggle('foot', foot); }
		const p = prompts(text), name = (n, s) => { if (n.textContent !== s) n.textContent = s; if (n.hidden !== !s) n.hidden = !s; };
		name(this.act, p.act || (foot ? 'GRAB' : '')); name(this.send, p.send);
		return p.rest || (p.act || p.send ? place : text);
	}
}
