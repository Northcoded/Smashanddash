// Shop signs in three kinds: hand-painted boards, tired lightboxes and neon. All made-up businesses.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shared } from '../materials.js';

const SERIF = 'Georgia, "Times New Roman", serif', SANS = '"Arial Narrow", "Liberation Sans Narrow", "Helvetica Neue", Arial, sans-serif', HAND = '"Brush Script MT", "Segoe Script", Georgia, cursive';
// [name, small print, kind, ground, lettering, font]. Kind: 0 painted, 1 lightbox, 2 neon
const LIST = [
	['Sal’s Pizza', 'BY THE SLICE', 0, '#7a2119', '#e9d9b4', `italic 900 {}px ${SERIF}`], ['NOODLES', 'OPEN LATE', 1, '#d9cfb2', '#8e1f16', `900 {}px ${SANS}`],
	['ARCADE', '', 2, '#0d0f16', '#46d3ff', `700 {}px ${SANS}`], ['HOTEL', 'ROOMS BY THE WEEK', 2, '#12100f', '#ff5236', `700 {}px ${SERIF}`],
	['Diner', '', 2, '#101413', '#ff5f9a', `italic 700 {}px ${HAND}`], ['PAWN', 'WE BUY GOLD', 1, '#c79a1e', '#17140f', `900 {}px ${SANS}`],
	['Koval Hardware', 'KEYS CUT', 0, '#23392f', '#ddd3b4', `700 {}px ${SERIF}`], ['DONUTS', 'COFFEE', 1, '#dfd6c4', '#a33a52', `900 {}px ${SANS}`],
	['Taqueria', 'EL FARO', 0, '#1f4a55', '#ecc766', `italic 900 {}px ${SERIF}`], ['RECORDS', 'NEW & USED', 0, '#1b1b1f', '#d9a63a', `900 {}px ${SANS}`],
	['Harbour Savings', 'EST. 1922', 0, '#2c2a27', '#c9b27a', `700 {}px ${SERIF}`], ['LAUNDROMAT', 'WASH  DRY  FOLD', 1, '#cbd6d8', '#1f4e7a', `900 {}px ${SANS}`],
	['LIQUOR', '', 2, '#0f0f12', '#ffb52e', `700 {}px ${SANS}`], ['Tyres & Exhausts', 'WHILE YOU WAIT', 0, '#8a6a1c', '#191612', `900 {}px ${SANS}`],
	['Barber', 'WALK IN', 0, '#e0d8c6', '#8a2a22', `700 {}px ${SERIF}`], ['GROCERY', 'COLD BEER  MILK  LOTTO', 1, '#2f6b46', '#efe8d2', `900 {}px ${SANS}`],
];
export const KINDS = LIST.length;
// What each sign throws on the ground in front of it: neon its own colour, a lightbox its panel, a painted board just a warm lamp
export const signGlow = (k) => { const [, , kind, ground, letters] = LIST[k % LIST.length], c = new THREE.Color(kind === 2 ? letters : kind === 1 ? ground : '#ffb45e'); return kind === 1 ? c.lerp(new THREE.Color('#ffd9a8'), .35) : c; };
const COLS = 2, ROWS = 8, CW = 1024, CH = 256;

function draw(light) {
	const c = document.createElement('canvas');
	c.width = COLS * CW; c.height = ROWS * CH;
	const g = c.getContext('2d');
	let s = 3; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
	LIST.forEach(([name, small, kind, bg, fg, font], i) => {
		g.save(); g.translate((i % COLS) * CW, Math.floor(i / COLS) * CH);
		g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
		g.fillStyle = light && kind === 2 ? '#000' : bg; g.fillRect(0, 0, CW, CH);
		if (light && kind === 1) { const G = g.createLinearGradient(0, 0, 0, CH); G.addColorStop(0, 'rgba(0,0,0,.45)'); G.addColorStop(.5, 'rgba(0,0,0,0)'); G.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = G; g.fillRect(0, 0, CW, CH); }
		g.textAlign = 'center'; g.textBaseline = 'middle';
		const mid = small ? 104 : 132, write = (f) => { g.font = font.replace('{}', 158); f(name, CW / 2, mid, 900); };
		if (kind === 2) {
			g.lineJoin = g.lineCap = 'round';
			if (light) { g.shadowColor = fg; g.shadowBlur = 38; }
			g.strokeStyle = light ? fg : '#5a5652'; g.lineWidth = 13; write((...a) => g.strokeText(...a));
			g.shadowBlur = 0; g.globalCompositeOperation = 'destination-out';
			g.globalCompositeOperation = 'source-over'; g.strokeStyle = light ? '#fff' : '#b9b2a8'; g.lineWidth = 4; g.globalAlpha = .8; write((...a) => g.strokeText(...a)); g.globalAlpha = 1;
			g.strokeStyle = light ? fg : '#5a5652'; g.lineWidth = 6; g.strokeRect(26, 22, CW - 52, CH - 44);
		} else {
			if (kind === 0) { g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(20, 18, CW - 40, CH - 36); g.fillStyle = 'rgba(0,0,0,.4)'; g.font = font.replace('{}', 158); g.fillText(name, CW / 2 + 5, mid + 6, 900); }
			g.fillStyle = fg; write((...a) => g.fillText(...a));
		}
		if (small) { g.fillStyle = light && kind === 2 ? fg : fg; g.font = `700 42px ${SANS}`; g.letterSpacing = '10px'; g.fillText(small, CW / 2, 212, 860); g.letterSpacing = '0px'; }
		// Years of weather
		if (!light) {
			for (let k = 0; k < 70; k++) { const x = R() * CW, l = 30 + R() * 200, G = g.createLinearGradient(0, 0, 0, l); G.addColorStop(0, `rgba(30,20,12,${.1 + R() * .28})`); G.addColorStop(1, 'rgba(30,20,12,0)'); g.fillStyle = G; g.fillRect(x, 0, 2 + R() * 16, l); }
			if (kind === 0) for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(${R() < .5 ? '60,48,38' : '150,140,124'},${R() * .55})`; g.beginPath(); g.ellipse(R() * CW, R() * CH, 1 + R() * 9, 1 + R() * 5, R() * 3, 0, 7); g.fill(); }
			g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 9; g.strokeRect(0, 0, CW, CH);
		} else if (kind === 1 && i % 3 === 1) { g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(CW * .7, 0, CW * .3, CH); }   // a dead tube
		g.restore();
	});
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	return t;
}

// list: [{ pos, yaw, w, h, pick }]
export function buildSigns(scene, list, cutaway) {
	const face = new THREE.PlaneGeometry(1, 1), pick = new Float32Array(list.map((s) => s.pick % KINDS));
	face.setAttribute('pick', new THREE.InstancedBufferAttribute(pick, 1));
	const m = new THREE.MeshStandardMaterial({ map: draw(false), emissiveMap: draw(true), emissive: 0xffffff, roughness: .5 });
	m.onBeforeCompile = (h) => {
		h.uniforms.uNight = shared.uNight; h.uniforms.uTime = shared.uTime;
		h.uniforms.kinds = { value: LIST.map((l) => l[2]) };
		h.vertexShader = `attribute float pick;varying float vGlow;uniform float uNight,uTime,kinds[${KINDS}];\n` + h.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
			vec2 cell=(uv+vec2(mod(pick,2.),${ROWS - 1}.-floor(pick/2.)))*vec2(.5,${1 / ROWS});vMapUv=cell;vEmissiveMapUv=cell;
			float kind=kinds[int(pick)],id=float(gl_InstanceID);
			// Neon burns a little even by day; painted boards only catch a lamp at night
			vGlow=kind<.5?.32*uNight:kind<1.5?mix(.05,1.15,uNight):mix(.55,3.4,uNight);
			vGlow*=1.-.8*step(1.5,kind)*step(.72,fract(id*.37))*step(.6,fract(sin(floor(uTime*9.)*12.9+id)*437.5))*uNight;`);
		h.fragmentShader = 'varying float vGlow;\n' + h.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vGlow;');
	};
	m.customProgramCacheKey = () => 'shopsign';
	const box = new THREE.BoxGeometry(1.03, 1.1, .16).translate(0, 0, -.09), back = new THREE.MeshStandardMaterial({ color: 0x24221f, roughness: .7 });
	const o = new THREE.Object3D();
	for (const [geo, mat] of [[face, m], [box, back]]) {
		cutaway(mat);
		const k = new THREE.InstancedMesh(geo, mat, list.length);
		list.forEach((s, i) => { o.position.copy(s.pos); o.rotation.y = s.yaw; o.scale.set(s.w, s.h, 1); o.updateMatrix(); k.setMatrixAt(i, o.matrix); });
		k.frustumCulled = false; k.castShadow = geo === box; k.receiveShadow = true;
		scene.add(k);
	}
}
