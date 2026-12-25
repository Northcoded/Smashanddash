// Ways to draw the same picture for less. Nothing in here may change how anything looks.
import * as THREE from 'three';

// Most surfaces are out of reach of most lamps, but three works out every lamp for every pixel anyway.
// Skip a lamp once it's known to add nothing: out of range, facing away, or in full shadow.
export function skipIdleLights() {
	const C = THREE.ShaderChunk, call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
	let s = C.lights_fragment_begin;
	if (s.split(call).length !== 4) { console.warn('Light skipping: three has changed, using its own'); return; }
	const faces = '( dot( geometryNormal, directLight.direction ) > 0.0 || dot( geometryClearcoatNormal, directLight.direction ) > 0.0 )';
	s = s.split('directLight.visible && receiveShadow').join(`directLight.visible && receiveShadow && ${faces}`);
	C.lights_fragment_begin = s.split(call).join(`if ( directLight.color.r + directLight.color.g + directLight.color.b > 0.0 && ${faces} ) ${call}`);
}

// Things taller than the sun's own camera used to have their shadows sliced off at a height that moved with the car.
// Pressing them flat against the camera instead keeps the whole shadow, and keeps it still.
export function wholeShadows() {
	const L = THREE.ShaderLib.depth, end = L.vertexShader.lastIndexOf('}');
	L.vertexShader = L.vertexShader.slice(0, end) + '	if ( projectionMatrix[ 3 ][ 3 ] == 1.0 ) gl_Position.z = max( gl_Position.z, - gl_Position.w );\n}';
}

// Buildings never move, so their part of a shadow is drawn once and kept until the light moves.
// Each frame starts from that copy and only the moving things are added.
export class KeptShadows {
	// still: a group holding everything that never moves. lights: which lights to do this for
	constructor(renderer, still, lights) {
		const draw = renderer.shadowMap.render, kept = new Map(lights.map((l) => [l, { copy: null, at: '' }])), self = this;
		this.only = new Map();   // light -> objects it should leave out
		let moving = null;
		const pass = (map, light, s, c) => { light.shadow.needsUpdate = true; draw.call(map, [light], s, c); };
		renderer.shadowMap.render = function (list, s, c) {
			if (!list.length || this.autoUpdate === false && this.needsUpdate === false) return;
			const rest = [];
			for (const l of list) {
				const due = l.shadow.autoUpdate || l.shadow.needsUpdate, k = kept.get(l), skip = self.only.get(l);
				if (!due) continue;
				if (skip) {
					const off = skip().filter((o) => o.castShadow), was = still.visible;
					still.visible = false; for (const o of off) o.castShadow = false;
					pass(this, l, s, c);
					still.visible = was; for (const o of off) o.castShadow = true;
				} else if (k) {
					const p = l.getWorldPosition(new THREE.Vector3()), t = l.target.getWorldPosition(new THREE.Vector3()), at = [p.x, p.y, p.z, t.x, t.z].map((v) => v.toFixed(3)).join();
					const clear = renderer.clear;
					if (at !== k.at) {
						if (!moving) { moving = []; s.traverse((o) => { if (o.isMesh && o.castShadow) moving.push(o); }); const inside = new Set(); still.traverse((o) => inside.add(o)); moving = moving.filter((o) => !inside.has(o)); }
						const off = moving.filter((o) => o.castShadow);
						for (const o of off) o.castShadow = false;
						pass(this, l, s, c);
						for (const o of off) o.castShadow = true;
						k.copy ??= new THREE.WebGLRenderTarget(l.shadow.mapSize.x, l.shadow.mapSize.y, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
						self._copy(renderer, l.shadow.map, k.copy); k.at = at;
					} else self._copy(renderer, k.copy, l.shadow.map);
					const was = still.visible;
					still.visible = false; renderer.clear = () => {};
					pass(this, l, s, c);
					renderer.clear = clear; still.visible = was;
				} else rest.push(l);
			}
			if (rest.length) draw.call(this, rest, s, c);
		};
		this.forget = () => { for (const k of kept.values()) k.at = ''; };
	}

	_copy(renderer, from, to) {
		const gl = renderer.getContext(), P = renderer.properties, n = from.width;
		renderer.initRenderTarget(to);
		renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, P.get(from).__webglFramebuffer);
		renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, P.get(to).__webglFramebuffer);
		gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
		renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
	}
}

// How long the graphics card really spends, in total or for each stage. Not every browser allows it.
export class CardTimer {
	constructor(renderer) { this.gl = renderer.getContext(); this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.open = []; this.ms = {}; this.busy = false; }
	run(name, fn) {
		if (!this.ext || this.busy || this.open.length > 60) return fn();
		const gl = this.gl, q = gl.createQuery();
		gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.busy = true;
		try { return fn(); } finally { gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.busy = false; this.open.push([name, q]); }
	}
	read() {
		if (!this.ext) return;
		const gl = this.gl, bad = gl.getParameter(this.ext.GPU_DISJOINT_EXT);
		this.open = this.open.filter(([name, q]) => {
			if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return true;
			if (!bad) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.ms[name] = (this.ms[name] ?? v) * .9 + v * .1; }
			gl.deleteQuery(q); return false;
		});
	}
}

// The same trick for shadows: instanced things get their own shadow materials, so three never has to switch back and forth.
export function steadyShadowMaterials(scene) {
	const set = [0, 1].map(() => [new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), new THREE.MeshDistanceMaterial()]);
	scene.traverse((o) => {
		if (!o.isInstancedMesh || !o.castShadow || o.customDepthMaterial || [].concat(o.material).some((m) => m.alphaTest > 0)) return;
		[o.customDepthMaterial, o.customDistanceMaterial] = set[o.instanceColor ? 1 : 0];
	});
}
