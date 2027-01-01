// Ties the town together. Two pictures of the whole map seen from above, read by the ground, roads and walls:
//   contact: red is shade gathered around things, green is paths and drives, blue is worn earth
//   glow: coloured light spilling from lamps, signs and shop windows
import * as THREE from 'three';
import { shared } from './materials.js';

const SIZE = 2048, SPAN = 480;            // pixels, metres
const K = SIZE / SPAN, px = (m) => (m + SPAN / 2) * K;

function canvas() {
	const c = document.createElement('canvas');
	c.width = c.height = SIZE;
	const g = c.getContext('2d');
	g.fillStyle = '#000';
	g.fillRect(0, 0, SIZE, SIZE);
	return [c, g];
}
function texture(c, space) {
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = space;
	t.anisotropy = 4;
	return t;
}

export function bakeContact({ boxes, trunks, paths, drives, roads }) {
	const [c, g] = canvas();
	g.globalCompositeOperation = 'lighter';
	// Draw a layer sharp, then blur it once. (Blurring shape by shape takes minutes.)
	const layer = (blur, color, draw) => {
		const t = document.createElement('canvas');
		t.width = t.height = SIZE;
		const h = t.getContext('2d');
		h.fillStyle = h.strokeStyle = color;
		draw(h);
		g.filter = blur ? `blur(${blur}px)` : 'none';
		g.drawImage(t, 0, 0);
		g.filter = 'none';
	};
	const rects = (h, grow) => { for (const b of boxes) h.fillRect(px(b.min.x - grow), px(b.min.z - grow), (b.max.x - b.min.x + grow * 2) * K, (b.max.z - b.min.z + grow * 2) * K); };
	// Shade: a wide soft pool, then a tight dark line where walls meet the ground
	layer(7, 'rgb(130,0,0)', (h) => rects(h, 0.7));
	layer(1.6, 'rgb(125,0,0)', (h) => rects(h, 0.12));
	for (const [x, z, r, a] of trunks) {
		const G = g.createRadialGradient(px(x), px(z), 0, px(x), px(z), r * K);
		G.addColorStop(0, `rgba(230,0,120,${a})`); G.addColorStop(1, 'rgba(0,0,0,0)');
		g.fillStyle = G;
		g.fillRect(px(x - r), px(z - r), r * 2 * K, r * 2 * K);
	}
	// Worn earth along every kerb and round every building
	layer(3.5, 'rgb(0,0,150)', (h) => { for (const [x, z, w, d] of roads) { const a = Math.max(w, 6) + 1, b = Math.max(d, 6) + 1; h.fillRect(px(x - a / 2), px(z - b / 2), a * K, b * K); } });
	layer(3.5, 'rgb(0,0,110)', (h) => rects(h, 0.6));
	// Garden paths and drives
	layer(0.5, 'rgb(0,255,0)', (h) => {
		for (const [list, w] of [[paths, 1.25], [drives, 3]]) {
			h.lineWidth = w * K;
			for (const [x0, z0, x1, z1] of list) { h.beginPath(); h.moveTo(px(x0), px(z0)); h.lineTo(px(x1), px(z1)); h.stroke(); }
		}
	});
	shared.uContact.value = texture(c, THREE.NoColorSpace);
}

// lights: [{ x, z, r, color, power, on }]. Call paint() again after switching any off.
const WARM = new THREE.Color(0xffc07a);
export function bakeGlow(lights) {
	const [c, g] = canvas(), t = texture(c, THREE.SRGBColorSpace);
	shared.uGlow.value = t;
	return function paint() {
		g.globalCompositeOperation = 'source-over';
		g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE);
		g.globalCompositeOperation = 'lighter';
		for (const l of lights) {
			if (l.on === false) continue;
			const G = g.createRadialGradient(px(l.x), px(l.z), 0, px(l.x), px(l.z), l.r * K), col = new THREE.Color(l.color).lerp(WARM, .42);   // light on concrete is never as strong a colour as the tube it came from
			for (const u of [0, 0.15, 0.35, 0.6, 0.8, 1]) G.addColorStop(u, `rgba(${[col.r, col.g, col.b].map((v) => Math.round(Math.sqrt(v) * 255)).join()},${((1 - u) ** 1.6 * l.power).toFixed(3)})`);
			g.fillStyle = G;
			g.fillRect(px(l.x - l.r), px(l.z - l.r), l.r * 2 * K, l.r * 2 * K);
		}
		t.needsUpdate = true;
	};
}

// Low hills all round, so the world has an edge instead of a flat line.
export function buildHills(scene, riverZ) {
	const geo = new THREE.PlaneGeometry(1, 1, 150, 9), P = geo.attributes.position, hill = (a) => 0.5 + 0.25 * Math.sin(a * 5 + 1) + 0.16 * Math.sin(a * 11 + 2) + 0.09 * Math.sin(a * 23);
	for (let i = 0; i < P.count; i++) {
		const a = (P.getX(i) + 0.5) * Math.PI * 2, v = P.getY(i) + 0.5, r = 285 + v * 230, x = Math.cos(a) * r, z = Math.sin(a) * r;
		const valley = THREE.MathUtils.smoothstep(Math.abs(z - riverZ(x)), 14, 80);
		P.setXYZ(i, x, Math.sin(Math.min(1, v * 1.5) * Math.PI / 2) * (hill(a) * 46 + Math.sin(a * 40 + v * 9) * 1.6) * valley - 0.5, z);
	}
	geo.computeVertexNormals();
	const mat = new THREE.MeshStandardMaterial({ color: 0x5f8a48, roughness: 1, flatShading: true, side: THREE.DoubleSide });
	const m = new THREE.Mesh(geo, mat);
	m.receiveShadow = false;
	scene.add(m);
	return mat;
}
