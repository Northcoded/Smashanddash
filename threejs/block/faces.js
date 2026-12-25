// Your friends' faces on the people in the game. Pictures are cropped here in the browser and kept here:
// nothing is sent anywhere, and nothing goes in the project folder.
import * as THREE from 'three';

const CELL = 256, ACROSS = 4, DOWN = 2, MOST = ACROSS * DOWN, KEY = 'smashanddash.faces';
// Where the eyes and mouth have to be for the shouting to work, as fractions of the oval from its bottom left
export const EYES = [.31, .56], MOUTH = [.5, .25];

const sheet = document.createElement('canvas'); sheet.width = CELL * ACROSS; sheet.height = CELL * DOWN;
const texture = new THREE.CanvasTexture(sheet); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
export const FACES = { uFaces: { value: texture } };

// Draws one on a head. S 12 is the bit of the model the picture goes on; w which picture; loud how hard they're shouting
export const FACE_GLSL = `
	uniform sampler2D uFaces;
	vec4 faceAt(vec2 at,float w,float loud){
		vec2 uv=vec2(.5+at.x/.209,(at.y-1.583)/.265),gx=dFdx(uv)*.25,gy=dFdy(uv)*.5,o=uv*2.-1.;float edge=dot(o,o);if(edge>1.)return vec4(0.);
		vec2 q=uv;float dark=0.,teeth=0.;
		// Eyes on stalks
		for(int i=0;i<2;i++){vec2 e=vec2(i==0?${EYES[0]}:1.-${EYES[0]},${EYES[1]}),d=(uv-e)*vec2(.79,1.);float r=length(d)/.135;if(r<1.)q=e+(uv-e)*mix(1.,.46+.54*r*r,loud);}
		// The bottom of the face drops away from the top
		float x=(uv.x-${MOUTH[0]})/.23,gap=.20*loud*sqrt(max(0.,1.-x*x)),my=${MOUTH[1]};
		if(uv.y<my){if(uv.y>my-gap){dark=1.;teeth=step(my-.045*loud,uv.y)*step(abs(x),.72);}else q.y=uv.y+gap;}
		q=clamp(q,.02,.98);float c=floor(w+.5),row=floor(c/${ACROSS}.);vec2 st=(vec2(mod(c,${ACROSS}.),${DOWN - 1}.-row)+q)/vec2(${ACROSS}.,${DOWN}.);
		vec3 col=textureGrad(uFaces,st,gx,gy).rgb;col=mix(col,mix(vec3(.035,.003,.006),vec3(.82,.80,.74),teeth),dark);
		return vec4(col,smoothstep(1.,.80,edge));
	}
`;

const css = `
#faces{position:fixed;inset:0;display:none;place-items:center;background:rgba(6,8,13,.72);z-index:8;font-size:17px}
#faces.on{display:grid}
#faces .card{width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;background:#141925;padding:22px 24px;box-sizing:border-box;border-radius:6px}
#faces h2{margin:0 0 4px;font-size:30px;color:#ffc93c}#faces p{margin:0 0 14px;font-weight:400;letter-spacing:.01em;line-height:1.4;color:#cfc9bb}
#faces button,#faces label.pick{font:inherit;color:#0d1018;background:#ffc93c;border:0;border-radius:4px;padding:10px 16px;cursor:pointer;display:inline-block;min-height:44px;box-sizing:border-box}
#faces label.pick{display:inline-flex;align-items:center}#faces button.quiet{background:#2a3242;color:#f2ede2}#faces button:focus-visible,#faces input:focus-visible+span,#facesOpen:focus-visible{outline:3px solid #8fe39a;outline-offset:2px}
#faces .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:14px}
#faces .have{display:flex;flex-wrap:wrap;gap:12px;margin:4px 0 2px}#faces .have div{position:relative}#faces .have img{width:72px;height:92px;border-radius:50%;object-fit:fill;display:block}
#faces .have button{position:absolute;right:-8px;top:-6px;width:30px;height:30px;min-height:0;padding:0;border-radius:50%;background:#ff5a48;color:#fff}
#faces canvas{touch-action:none;cursor:grab;border-radius:4px;display:block;margin:0 auto;max-width:100%;max-height:44vh}#faces .slide{display:grid;grid-template-columns:70px 1fr;gap:8px 12px;align-items:center;margin-top:12px}#faces input[type=range]{width:100%;accent-color:#ffc93c;height:28px}
#faces input[type=checkbox]{width:22px;height:22px;accent-color:#ffc93c;vertical-align:-5px;margin-right:8px}
#facesOpen{position:fixed;left:24px;top:20px;font:inherit;font-size:16px;color:#f2ede2;background:rgba(10,13,20,.6);border:0;border-radius:4px;padding:9px 14px;cursor:pointer;z-index:3}`;

export class Faces {
	// change(count, everyone, tones): called whenever who's wearing what should be worked out again. pause(on): stops the game while the window is open
	constructor(change, pause) {
		this.change = change; this.pause = pause; this.list = []; this.everyone = false; this.queue = [];
		const s = document.createElement('style'); s.textContent = css; document.head.append(s);
		this.button = Object.assign(document.createElement('button'), { id: 'facesOpen', textContent: 'Add faces' }); this.button.onclick = () => { this.button.blur(); this.show(true); }; document.body.append(this.button);
		this.el = document.createElement('div'); this.el.id = 'faces'; this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', 'Faces'); document.body.append(this.el);
		// Typing and arrow keys in here are not driving
		for (const k of ['keydown', 'keyup']) this.el.addEventListener(k, (e) => { if (e.code === 'Escape') { if (k === 'keydown') this.show(false); } e.stopPropagation(); });
		this.el.addEventListener('dragover', (e) => e.preventDefault()); this.el.addEventListener('drop', (e) => { e.preventDefault(); this.take(e.dataTransfer.files); });
		try { const o = JSON.parse(localStorage.getItem(KEY) ?? '{}'); this.list = (o.list ?? []).slice(0, MOST); this.everyone = !!o.everyone; } catch { /* nothing kept */ }
		this.ready = this.paint();
	}
	get open() { return this.el.classList.contains('on'); }
	show(on) { this.el.classList.toggle('on', on); this.pause(on); if (on) { this.home(); this.el.querySelector('input,button')?.focus(); } else this.edit = null; }
	keep() { try { localStorage.setItem(KEY, JSON.stringify({ list: this.list, everyone: this.everyone })); this.full = false; } catch { this.full = true; } }

	// Puts the pictures on the sheet the game draws from
	async paint() {
		const g = sheet.getContext('2d', { willReadFrequently: true }), tones = []; g.clearRect(0, 0, sheet.width, sheet.height);
		for (const [i, f] of this.list.entries()) {
			const im = new Image(); im.src = f; try { await im.decode(); } catch { tones.push([.6, .45, .36]); continue; }
			const x = (i % ACROSS) * CELL, y = Math.floor(i / ACROSS) * CELL; g.drawImage(im, x, y, CELL, CELL);
			// Cheeks, for the colour of their neck and hands
			let r = 0, gr = 0, b = 0, n = 0; for (const u of [.25, .75]) { const d = g.getImageData(x + (u - .05) * CELL, y + .58 * CELL, .1 * CELL, .08 * CELL).data; for (let k = 0; k < d.length; k += 4) { r += d[k]; gr += d[k + 1]; b += d[k + 2]; n++; } }
			const c = new THREE.Color().setRGB(r / n / 255, gr / n / 255, b / n / 255, THREE.SRGBColorSpace); tones.push([c.r, c.g, c.b]);
		}
		texture.needsUpdate = true; this.button.textContent = this.list.length ? `Faces (${this.list.length})` : 'Add faces';
		this.change(this.list.length, this.everyone, tones);
	}

	home(note = '') {
		this.edit = null; const full = this.list.length >= MOST;
		this.el.innerHTML = `<div class="card"><h2>Faces</h2><p>Your crew wear these. Photos stay in this browser and are never uploaded.</p><div class="have"></div><div class="note"></div>
			<div class="row">${full ? '' : '<label class="pick"><input type="file" accept="image/*" multiple style="position:absolute;opacity:0;width:1px;height:1px"><span>Choose photos</span></label>'}<button class="quiet done">Back to the game</button></div>
			<div class="row"><label><input type="checkbox" ${this.everyone ? 'checked' : ''}>Put them on the whole town too</label></div></div>`;
		const have = this.el.querySelector('.have'); this.list.forEach((f, i) => { const d = document.createElement('div'), im = new Image(), b = document.createElement('button'); im.src = f; im.alt = `Face ${i + 1}`; b.textContent = '×'; b.setAttribute('aria-label', `Remove face ${i + 1}`); b.onclick = () => { this.list.splice(i, 1); this.keep(); this.paint(); this.home(); }; d.append(im, b); have.append(d); });
		const text = note || (this.full ? 'This browser has no room to remember them, so they will be gone when you close the page.' : full ? `That's all ${MOST} places taken. Remove one to add another.` : ''); if (text) { const p = document.createElement('p'); p.textContent = text; p.style.marginTop = '12px'; this.el.querySelector('.note').append(p); }
		const file = this.el.querySelector('input[type=file]'); if (file) file.onchange = () => this.take(file.files);
		this.el.querySelector('.done').onclick = () => this.show(false); this.el.querySelector('input[type=checkbox]').onchange = (e) => { this.everyone = e.target.checked; this.keep(); this.paint(); };
	}
	take(files) { this.queue = [...files].slice(0, MOST - this.list.length); this.failed = 0; this.next(); }
	async next() {
		const f = this.queue.shift(); if (!f) { this.home(this.failed ? `${this.failed === 1 ? "One file" : `${this.failed} files`} couldn't be opened as a picture. JPG and PNG always work.` : ''); return; }
		const im = new Image(), url = URL.createObjectURL(f); im.src = url;
		try { await im.decode(); } catch { this.failed++; URL.revokeObjectURL(url); return this.next(); }
		this.line(im, () => URL.revokeObjectURL(url));
	}
	// Lining a photo up with the guide
	line(im, free) {
		const W = 330, H = 380, ow = 208, oh = 264, ox = (W - ow) / 2, oy = (H - oh) / 2, fit = Math.max(ow * 1.5 / im.width, oh * 1.45 / im.height), e = this.edit = { x: 0, y: 0, zoom: 1, turn: 0 };
		this.el.innerHTML = `<div class="card"><h2>Line it up</h2><p>Drag the photo so the eyes sit in the circles and the lips are on the line.</p><canvas width="${W}" height="${H}"></canvas>
			<div class="slide"><label for="fz">Size</label><input id="fz" type="range" min="-1.2" max="2.2" step=".01" value="0"><label for="ft">Tilt</label><input id="ft" type="range" min="-45" max="45" step=".5" value="0"></div>
			<div class="row"><button class="use">Use this face</button><button class="quiet skip">Skip</button></div></div>`;
		const c = this.el.querySelector('canvas'), g = c.getContext('2d'), zoom = this.el.querySelector('#fz'), tilt = this.el.querySelector('#ft');
		const photo = (g, k = 1, x = 0, y = 0, w = 1) => { g.save(); g.scale(w, 1); g.translate((W / 2 + e.x - x) * k, (H / 2 + e.y - y) * k); g.rotate(e.turn); g.scale(fit * e.zoom * k, fit * e.zoom * k); g.drawImage(im, -im.width / 2, -im.height / 2); g.restore(); };
		const draw = () => {
			g.fillStyle = '#0a0d14'; g.fillRect(0, 0, W, H); photo(g);
			g.fillStyle = 'rgba(10,13,20,.62)'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(W / 2 + ow / 2, H / 2); g.ellipse(W / 2, H / 2, ow / 2, oh / 2, 0, 0, 7, true); g.fill('evenodd');
			g.lineWidth = 2.5; g.strokeStyle = '#ffc93c'; g.shadowColor = '#000'; g.shadowBlur = 3; g.beginPath(); g.ellipse(W / 2, H / 2, ow / 2, oh / 2, 0, 0, 7); g.stroke();
			for (const u of [EYES[0], 1 - EYES[0]]) { g.beginPath(); g.arc(ox + u * ow, oy + (1 - EYES[1]) * oh, 17, 0, 7); g.stroke(); }
			g.beginPath(); g.moveTo(ox + ow * .33, oy + (1 - MOUTH[1]) * oh); g.lineTo(ox + ow * .67, oy + (1 - MOUTH[1]) * oh); g.stroke(); g.shadowBlur = 0;
		};
		const held = new Map(); let apart = 0; const at = (q) => { const r = c.getBoundingClientRect(); return [(q.clientX - r.left) * W / r.width, (q.clientY - r.top) * H / r.height]; };
		const size = (v) => { const z = Math.exp(v), k = z / e.zoom; e.zoom = z; e.x *= k; e.y *= k; draw(); };
		c.onpointerdown = (q) => { c.setPointerCapture(q.pointerId); held.set(q.pointerId, at(q)); apart = 0; };
		c.onpointermove = (q) => { const was = held.get(q.pointerId); if (!was) return; const now = at(q); held.set(q.pointerId, now); if (held.size === 1) { e.x += now[0] - was[0]; e.y += now[1] - was[1]; draw(); } else { const [a, b] = [...held.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (apart) { zoom.value = Number(zoom.value) + Math.log(d / apart); size(Number(zoom.value)); } apart = d; } };
		c.onpointerup = c.onpointercancel = (q) => { held.delete(q.pointerId); apart = 0; };
		c.onwheel = (q) => { q.preventDefault(); zoom.value = Number(zoom.value) - Math.sign(q.deltaY) * .06; size(Number(zoom.value)); };
		zoom.oninput = () => size(Number(zoom.value)); tilt.oninput = () => { e.turn = tilt.value * Math.PI / 180; draw(); };
		this.el.querySelector('.skip').onclick = () => { free(); this.next(); };
		this.el.querySelector('.use').onclick = () => {
			const o = document.createElement('canvas'); o.width = o.height = CELL; const q = o.getContext('2d'), k = CELL / oh; q.fillStyle = '#b08a70'; q.fillRect(0, 0, CELL, CELL); q.imageSmoothingQuality = 'high'; photo(q, k, ox, oy, oh / ow);
			this.list.push(o.toDataURL('image/jpeg', .88)); free(); this.keep(); this.paint(); this.next();
		};
		draw(); zoom.focus({ preventScroll: true });
	}
}
