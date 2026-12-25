// What makes the town feel lived in: shop signs and billboards, string lights, people on the pavements,
// a river, things drifting in the air, and rain on a night job.
import * as THREE from 'three';
import { shared, NOISE } from './materials.js';
import { isRoad, inRiver, riverZ, RIVER_HALF, TILE } from './map.js';

// ---- Signs. All made-up businesses, drawn onto one shared picture.
const SIGNS = [
	['PIZZA', '#2a9d8f', '#fff1c9'], ['NOODLES', '#ffb703', '#7a1f1f'], ['ARCADE', '#7b2ff7', '#7dfcff'], ['HOTEL', '#0b3d91', '#ffd23f'],
	['DINER', '#ff5d8f', '#ffffff'], ['PAWN', '#1b4332', '#ffd23f'], ['BOWL', '#00a6a6', '#fff6d6'], ['DONUTS', '#ff8fab', '#5b2333'],
	['TACOS', '#fb5607', '#fff6d6'], ['RECORDS', '#222233', '#ff4fd8'], ['BANK', '#2b2d42', '#c9f2c7'], ['LAUNDRY', '#3a86ff', '#ffffff'],
	['FIZZ!', '#ff006e', '#ffffff'], ['BIG BOB’S TYRES', '#ffd60a', '#1d1d1d'], ['MOON BURGER', '#3c096c', '#ffb3c6'], ['SLEEPY’S BEDS', '#023e8a', '#ade8f4'],
];
function signAtlas() {
	const c = document.createElement('canvas');
	c.width = c.height = 1024;
	const g = c.getContext('2d');
	SIGNS.forEach(([text, bg, fg], i) => {
		const x = (i % 4) * 256, y = Math.floor(i / 4) * 256;
		g.fillStyle = bg; g.fillRect(x, y, 256, 256);
		// Rays behind the lettering, then a bulb border
		g.save(); g.beginPath(); g.rect(x, y, 256, 256); g.clip(); g.globalAlpha = 0.13; g.fillStyle = fg;
		for (let k = 0; k < 12; k++) { g.beginPath(); g.moveTo(x + 128, y + 128); g.arc(x + 128, y + 128, 260, k * 0.524, k * 0.524 + 0.26); g.fill(); }
		g.restore();
		g.fillStyle = fg;
		for (let k = 0; k < 9; k++) for (const [u, v] of [[k / 8, 0], [k / 8, 1], [0, k / 8], [1, k / 8]]) { g.beginPath(); g.arc(x + 14 + u * 228, y + 14 + v * 228, 6, 0, 7); g.fill(); }
		const words = text.split(' ');
		g.textAlign = 'center'; g.textBaseline = 'middle';
		words.forEach((w, k) => { g.font = `900 ${Math.min(86, 330 / w.length)}px Fredoka, Arial Black, sans-serif`; g.fillText(w, x + 128, y + 132 + (k - (words.length - 1) / 2) * 76, 200); });
	});
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	return t;
}

// list: [{ pos, yaw, w, h, pick, base, tall }]. They squash down along with the building they're on.
export function buildSigns(scene, list) {
	const face = new THREE.PlaneGeometry(1, 1), back = new THREE.BoxGeometry(1.08, 1.08, 0.12).translate(0, 0, -0.09);
	const attrs = (geo) => {
		geo.setAttribute('pick', new THREE.InstancedBufferAttribute(new Float32Array(list.map((s) => s.pick)), 1));
		geo.setAttribute('base', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((s) => [s.base.x, s.base.z])), 2));
		geo.setAttribute('tall', new THREE.InstancedBufferAttribute(new Float32Array(list.map((s) => s.tall)), 1));
		return geo;
	};
	const make = (geo, mat) => {
		mat.onBeforeCompile = (s) => {
			Object.assign(s.uniforms, shared);
			s.vertexShader = 'uniform vec3 uFocus;uniform vec3 uAhead;uniform float uTime;uniform float uNight;attribute float pick;attribute float tall;attribute vec2 base;varying float vGlow;\n' + s.vertexShader
				.replace('#include <uv_vertex>', `#include <uv_vertex>
					#ifdef USE_MAP
						vMapUv = (uv + vec2(mod(pick, 4.), 3. - floor(pick / 4.))) * .25;
					#endif
					// A few have dodgy wiring
					float buzz = step(13., mod(pick * 7. + base.x, 17.)) * step(.55, fract(sin(floor(uTime * 9.) * 12.9 + base.y) * 437.5));
					vGlow = mix(.95, 2.1, uNight) * (1. - .75 * buzz * uNight);`)
				.replace('#include <project_vertex>', `
					vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.);
					wp.y *= mix(min(1., 2.2 / tall), 1., smoothstep(-7., 7., dot(vec3(base.x, 0., base.y) - uFocus, uAhead)));
					vec4 mvPosition = viewMatrix * wp;
					gl_Position = projectionMatrix * mvPosition;`);
			s.fragmentShader = 'varying float vGlow;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_MAP\ndiffuseColor.rgb *= vGlow;\n#endif');
		};
		const m = new THREE.InstancedMesh(attrs(geo), mat, list.length), o = new THREE.Object3D();
		list.forEach((s, i) => { o.position.copy(s.pos); o.rotation.y = s.yaw; o.scale.set(s.w, s.h, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
		m.frustumCulled = false;
		scene.add(m);
		return m;
	};
	const meshes = [make(face, new THREE.MeshBasicMaterial({ map: signAtlas() })), make(back, new THREE.MeshStandardMaterial({ color: 0x2a2c3c, roughness: 0.6 }))];
	const saved = list.map((_, i) => { const m = new THREE.Matrix4(); meshes[0].getMatrixAt(i, m); return m; });
	return (i, on) => { for (const m of meshes) { m.setMatrixAt(i, on ? saved[i] : new THREE.Matrix4().makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; } };
}

// ---- Strings of coloured bulbs across the main streets
export function buildStringLights(scene) {
	const at = [], line = [];
	for (let k = -13; k <= 13; k += 2) {
		if (Math.abs(k) < 2) continue;
		for (const ns of [true, false]) {
			const place = (u, y) => (ns ? new THREE.Vector3(u, y, k * TILE + 3) : new THREE.Vector3(k * TILE + 3, y, u));
			let last = null;
			for (let i = 0; i <= 12; i++) {
				const u = -4.6 + i * 0.767, p = place(u, 6.6 - Math.cos((u / 4.6) * 1.57) * 1);
				if (last) line.push(last, p);
				last = p;
				if (i > 0 && i < 12) at.push(p.clone().setY(p.y - 0.12));
			}
		}
	}
	const wires = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(line), new THREE.LineBasicMaterial({ color: 0x22232e }));
	const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial(), at.length);
	const m = new THREE.Matrix4(), colors = [0xff5d5d, 0xffd23f, 0x5dff9b, 0x5dc8ff, 0xff7be5].map((c) => new THREE.Color(c));
	at.forEach((p, i) => { bulbs.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)); bulbs.setColorAt(i, colors[i % 5]); });
	bulbs.frustumCulled = false;
	scene.add(wires, bulbs);
	return (night) => bulbs.material.color.setScalar(0.85 + 1.9 * night);
}

// ---- The river
export function buildRiver(scene) {
	const geo = new THREE.PlaneGeometry(900, (RIVER_HALF + 5) * 2, 180, 4).rotateX(-Math.PI / 2), P = geo.attributes.position;
	for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + riverZ(P.getX(i)));
	const mat = new THREE.MeshStandardMaterial({ color: 0x2b93b8, roughness: 0.16, metalness: 0.1, transparent: true, envMapIntensity: 1.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
	mat.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, shared);
		s.vertexShader = 'varying vec3 vW;varying float vAcross;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;vAcross = uv.y * 2. - 1.;');
		s.fragmentShader = `varying vec3 vW;varying float vAcross;uniform float uTime;uniform float uNight;${NOISE}\n` + s.fragmentShader
			.replace('#include <map_fragment>', `
				vec2 p = vW.xz;
				if (min(abs(p.x), abs(abs(p.x) - 204.)) < 3.02) discard;   // the road decks
				float d = (1. - abs(vAcross)) * ${(RIVER_HALF + 5).toFixed(1)} - 4.2 + (n2(p * .35) - .5) * 2.4;   // metres in from the bank
				vec2 flow = vec2(uTime * 1.5, 0.);
				float ripple = n2(p * vec2(.55, 1.3) - flow) * .6 + n2(p * vec2(1.4, 2.9) - flow * 1.7) * .4;
				vec3 deep = vec3(.03, .19, .30), shallow = vec3(.12, .48, .50);
				vec3 c = mix(shallow, deep, smoothstep(.0, 4.5, d));
				c += vec3(.16, .26, .27) * smoothstep(.64, .8, ripple) * .45;
				float foam = smoothstep(.55, .1, abs(d - .35 - .25 * sin(uTime * 1.3 + p.x * .5))) * smoothstep(.35, .6, n2(p * 1.7 - flow * .5));
				c = mix(c, vec3(.92, .97, .95), foam * .85);
				// Muddy bank, then water
				vec3 mud = vec3(.23, .17, .10) * (.8 + .4 * n2(p * 2.));
				float water = smoothstep(-.12, .12, d);
				diffuseColor.rgb = mix(mud, c, water) * mix(1., .55, uNight) * cloud(p);
				diffuseColor.a = smoothstep(-2.6, -1.4, d);`)
			.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(1., .3, water);')
			.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
				vec2 q = vW.xz - flow;
				vec3 bump = vec3(n2(q * 1.1 + .3) - n2(q * 1.1 - .3), 0., n2(q.yx * 1.3 + .3) - n2(q.yx * 1.3 - .3)) * .16 * water;
				normal = normalize(normal + (viewMatrix * vec4(bump, 0.)).xyz);`);
	};
	const m = new THREE.Mesh(geo, mat);
	m.position.y = -0.045;
	m.receiveShadow = true;
	m.renderOrder = -1;
	scene.add(m);
}

// White steel arches where the roads cross the river, a landmark you can see from a long way off.
export function buildBridges(scene) {
	const steel = new THREE.MeshStandardMaterial({ color: 0xf1ede2, roughness: 0.45 }), glow = new THREE.MeshBasicMaterial();
	const g = new THREE.Group(), half = RIVER_HALF + 6;
	const bar = (a, b, r) => {
		const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), steel);
		m.position.copy(a).lerp(b, 0.5);
		m.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, b.clone().sub(a).normalize());
		m.castShadow = true;
		g.add(m);
	};
	for (const x0 of [0, -204, 204]) {
		const z0 = riverZ(x0), top = (u) => 5.6 * (1 - u * u);
		for (const s of [-1, 1]) {
			const pts = Array.from({ length: 25 }, (_, i) => { const u = i / 12 - 1; return new THREE.Vector3(x0 + s * 3.75, top(u), z0 + u * half); });
			const arch = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.24, 8), steel);
			arch.castShadow = true;
			g.add(arch);
			for (let i = 4; i <= 20; i += 2) bar(pts[i], pts[i].clone().setY(0), 0.06);
			for (let i = 3; i <= 21; i += 3) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), glow); l.position.copy(pts[i]).y += 0.32; g.add(l); }
		}
	}
	scene.add(g);
	return (night) => glow.color.set(0xffe2a0).multiplyScalar(0.8 + 1.6 * night);
}

// ---- People on the pavements. They always leap clear in time.
const PEOPLE = 90;
export class Townsfolk {
	constructor(scene) {
		const coats = [0xe76f51, 0x2a9d8f, 0xe9c46a, 0x457b9d, 0xb56576, 0x8ab17d, 0xf4f1de, 0x6d597a], skins = [0xf1c9a5, 0xd9a066, 0x8d5b3f, 0xf6d7b8, 0x5e3b29], hair = [0x2b1d14, 0x6b4226, 0xd9b25f, 0x1a1a22, 0x9b3d2e, 0xcfcfd6];
		const part = (geo, colors) => {
			const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), PEOPLE);
			for (let i = 0; i < PEOPLE; i++) m.setColorAt(i, new THREE.Color(colors[(i * 7 + (i >> 2)) % colors.length]));
			m.castShadow = true;
			m.frustumCulled = false;
			scene.add(m);
			return m;
		};
		this.parts = [
			[part(new THREE.CapsuleGeometry(0.27, 0.5, 4, 10).translate(0, 0.95, 0), coats)],
			[part(new THREE.SphereGeometry(0.25, 12, 10).translate(0, 1.62, 0), skins)],
			[part(new THREE.SphereGeometry(0.27, 12, 8, 0, 7, 0, 1.5).translate(0, 1.67, -0.03), hair)],
			[part(new THREE.CapsuleGeometry(0.1, 0.4, 3, 6).translate(0, -0.25, 0), [0x33415c, 0x3d3a4b, 0x5c4033]), -0.13, 1],
			[part(new THREE.CapsuleGeometry(0.1, 0.4, 3, 6).translate(0, -0.25, 0), [0x33415c, 0x3d3a4b, 0x5c4033]), 0.13, -1],
			[part(new THREE.CapsuleGeometry(0.08, 0.42, 3, 6).translate(0, -0.22, 0), coats), -0.36, -1, true],
			[part(new THREE.CapsuleGeometry(0.08, 0.42, 3, 6).translate(0, -0.22, 0), coats), 0.36, 1, true],
		];
		const cells = [];
		for (let i = -13; i <= 13; i++) for (let j = -19; j <= 13; j++) if (isRoad(i, j) && isRoad(i, j) !== null) {
			const ns = isRoad(i, j + 1) && isRoad(i, j - 1), ew = isRoad(i + 1, j) && isRoad(i - 1, j);
			if (ns !== ew) cells.push([i, j, ns]);
		}
		let seed = 11;
		const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		this.list = Array.from({ length: PEOPLE }, () => {
			const [i, j, ns] = cells[Math.floor(rnd() * cells.length)], side = rnd() < 0.5 ? -1 : 1, along = (rnd() - 0.5) * TILE;
			const home = ns ? new THREE.Vector3(i * TILE + side * 3.35, 0, j * TILE + along) : new THREE.Vector3(i * TILE + along, 0, j * TILE + side * 3.35);
			return { home, pos: home.clone(), dir: ns ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0), out: ns ? new THREE.Vector3(side, 0, 0) : new THREE.Vector3(0, 0, side), phase: rnd() * 9, pace: 0.7 + rnd() * 0.7, scare: 0, y: 0, vy: 0, yaw: rnd() * 6, size: 0.86 + rnd() * 0.2 };
		});
	}

	update(dt, time, cars, focus) {
		const o = new THREE.Object3D(), hip = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
		this.list.forEach((p, i) => {
			let walk = 0;
			if (p.pos.distanceToSquared(focus) < 90 * 90) {
				for (const c of cars) {
					const cp = c.group.position, v = c.body.linvel(), dx = p.pos.x - cp.x, dz = p.pos.z - cp.z, d = Math.hypot(dx, dz);
					if (d < 11 && Math.hypot(v.x, v.z) > 5 && dx * v.x + dz * v.z > -2 * d) {
						if (p.scare <= 0) p.vy = 4.5;
						p.scare = 1.6;
						// Dive away from the car's path, whichever side they're on.
						const n = new THREE.Vector3(-v.z, 0, v.x).normalize();
						if (n.x * dx + n.z * dz < 0) n.negate();
						p.run = n;
					}
				}
				p.scare -= dt;
				const to = p.scare > 0 ? p.run : p.home.clone().addScaledVector(p.dir, Math.sin(time * 0.12 * p.pace + p.phase) * 9).sub(p.pos).setY(0);
				const len = to.length();
				if (len > 0.1) {
					walk = p.scare > 0 ? 2.4 : Math.min(1, len);
					p.pos.addScaledVector(to, (p.scare > 0 ? 6.5 : Math.min(1.2 * p.pace, len)) * dt / (p.scare > 0 ? 1 : len));
					const want = Math.atan2(to.x, to.z);
					p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * 9);
				}
				p.vy -= 14 * dt;
				p.y = Math.max(0, p.y + p.vy * dt);
				if (!p.y) p.vy = Math.max(0, p.vy);
			}
			p.step = (p.step ?? 0) + dt * 7 * walk;
			const swing = Math.sin(p.step) * Math.min(0.9, walk * 0.7);
			for (const [mesh, x = 0, side = 0, arm = false] of this.parts) {
				o.scale.setScalar(p.size);
				q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.yaw);
				if (side) {
					hip.set(x, arm ? 1.28 : 0.62, 0).multiplyScalar(p.size).applyQuaternion(q);
					// Arms go up in the air when they're running for it.
					q.multiply(new THREE.Quaternion().setFromEuler(e.set(arm && p.scare > 0 ? Math.PI * 0.93 + swing * 0.4 : swing * side, 0, 0)));
				} else hip.set(0, 0, 0);
				o.position.copy(p.pos).add(hip);
				o.position.y += p.y + Math.abs(Math.cos(p.step)) * 0.05 * walk;
				o.quaternion.copy(q);
				o.updateMatrix();
				mesh.setMatrixAt(i, o.matrix);
			}
		});
		for (const [mesh] of this.parts) mesh.instanceMatrix.needsUpdate = true;
	}
}

// ---- Things in the air: golden dust by day, fireflies after dark, and rain
export class Air {
	constructor(scene) {
		const N = 420, seed = new Float32Array(N * 3).map(() => Math.random());
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
		this.u = { uTime: shared.uTime, uNight: shared.uNight, at: { value: new THREE.Vector3() }, px: { value: 1 }, rain: { value: 0 } };
		this.motes = new THREE.Points(geo, new THREE.ShaderMaterial({
			uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
			vertexShader: `uniform float uTime,uNight,px;uniform vec3 at;varying float a;void main(){
				vec3 box=vec3(60.,14.,60.),drift=vec3(uTime*.7+sin(uTime*.5+position.x*40.)*1.4,sin(uTime*.8+position.z*30.)*.8,uTime*.35);
				vec3 p=mod(position*box+drift-at,box)-box*.5+at;p.y=.4+mod(position.y*13.+sin(uTime*.6+position.x*50.),13.);
				float blink=pow(max(0.,sin(uTime*(1.+position.x*2.)+position.y*60.)),3.);
				a=mix(.38,blink,uNight)*smoothstep(30.,20.,length(p.xz-at.xz));
				vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*mix(105.,150.,uNight)*(.5+position.z)/-m.z;}`,
			fragmentShader: 'uniform float uNight;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.86,.55),vec3(.75,1.,.35),uNight)*pow(max(0.,1.-d),2.2)*a,1.);}',
		}));
		// Each drop is a short line that wraps round a box moving with the camera.
		const D = 2600, drop = new Float32Array(D * 6), end = new Float32Array(D * 2);
		for (let i = 0; i < D; i++) { const r = [Math.random(), Math.random(), Math.random()]; drop.set([...r, ...r], i * 6); end.set([0, 1], i * 2); }
		const rg = new THREE.BufferGeometry();
		rg.setAttribute('position', new THREE.BufferAttribute(drop, 3));
		rg.setAttribute('end', new THREE.BufferAttribute(end, 1));
		this.rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
			uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
			vertexShader: `uniform float uTime;uniform vec3 at;attribute float end;varying float a;void main(){
				vec3 box=vec3(64.,30.,64.);vec3 p=mod(position*box+vec3(uTime*5.,-uTime*(38.+position.x*12.),0.)-at,box)-box*.5+at;
				p.y=mod(position.y*30.-uTime*(38.+position.x*12.),30.);p+=vec3(.14,-1.,0.)*end*1.15;a=mix(.05,.34,end);
				gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
			fragmentShader: 'uniform float rain;varying float a;void main(){gl_FragColor=vec4(vec3(.62,.76,1.)*a*rain,1.);}',
		}));
		// Rings where the drops land
		const R = 520, ring = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), rs = new THREE.InstancedBufferGeometry();
		rs.index = ring.index; rs.attributes.position = ring.attributes.position; rs.attributes.uv = ring.attributes.uv;
		rs.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(R * 3).map(() => Math.random()), 3));
		rs.instanceCount = R;
		this.splash = new THREE.Mesh(rs, new THREE.ShaderMaterial({
			uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
			vertexShader: `uniform float uTime;uniform vec3 at;attribute vec3 seed;varying vec2 v;varying float t;void main(){v=uv*2.-1.;float k=uTime*2.2+seed.z*7.;t=fract(k);
				vec2 h=fract(seed.xy+floor(k)*vec2(.37,.71)),box=vec2(56.,56.);vec2 c=mod(h*box-at.xz,box)-box*.5+at.xz;
				gl_Position=projectionMatrix*viewMatrix*vec4(vec3(c.x,.11,c.y)+position*(.15+t*.75),1.);}`,
			fragmentShader: 'uniform float rain;varying vec2 v;varying float t;void main(){float d=length(v);gl_FragColor=vec4(vec3(.55,.68,.9)*smoothstep(.2,.0,abs(d-.8))*(1.-t)*.42*rain,1.);}',
		}));
		for (const o of [this.motes, this.rain, this.splash]) { o.frustumCulled = false; o.layers.set(1); o.renderOrder = 6; scene.add(o); }
	}

	update(focus, height, raining) {
		this.u.at.value.copy(focus);
		this.u.px.value = height / 720;
		this.u.rain.value += ((raining ? 1 : 0) - this.u.rain.value) * 0.05;
		this.rain.visible = this.splash.visible = this.u.rain.value > 0.02;
		this.motes.visible = !raining;
	}
}

export { inRiver };
