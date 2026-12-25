// Real blades on the lawns. They follow you around, and keep off roads, paths, buildings and the river.
import * as THREE from 'three';
import { shared, NOISE, TOGETHER, HAZE } from './materials.js';

const BLADES = 85000, BOX = 74;

export function buildGrass(scene) {
	const g = new THREE.InstancedBufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.55, 0, 0.32, 0.55, 0, 0, 1, 0], 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
	g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
	const seed = new Float32Array(BLADES * 4).map(() => Math.random());
	g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
	g.instanceCount = BLADES;
	const m = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, shared);
		s.vertexShader = `attribute vec4 seed;uniform float uTime;uniform float uNight;uniform vec3 uFocus;uniform vec3 uAhead;uniform vec3 uCar;uniform vec3 uGrass;
			varying vec3 vWorld;varying vec3 vBlade;${NOISE}${TOGETHER}\n` + s.vertexShader.replace('#include <begin_vertex>', `
			vec2 mid = uFocus.xz + uAhead.xz * 15.;
			vec2 at = mod(seed.xy * ${BOX}. - mid, ${BOX}.) - ${BOX / 2}. + mid;
			vec3 near = textureLod(uContact, mapUv(vec3(at.x, 0., at.y)), 0.).rgb;
			float river = abs(at.y + 147. - sin(at.x * .028) * 5. - sin(at.x * .071 + 1.) * 1.6);
			float grow = smoothstep(.40, .16, near.b) * smoothstep(.62, .3, near.r) * smoothstep(.3, .1, near.g) * step(51.4, max(abs(at.x), abs(at.y))) * smoothstep(8.6, 10.5, river);
			grow *= smoothstep(${BOX / 2}., ${BOX / 2 - 8}., max(abs(at.x - mid.x), abs(at.y - mid.y)));
			float big = n2(at * .045) * .6 + n2(at * .13) * .4, clump = n2(at * .55);
			float country = smoothstep(122., 135., max(abs(at.x), abs(at.y)));
			float tall = grow * (.13 + .2 * seed.z) * mix(.75, 1.5, clump) * mix(1., 1.45, country);
			// Pressed flat under the car
			float press = smoothstep(2.6, 1.1, distance(at, uCar.xz));
			tall *= 1. - .8 * press;
			float turn = seed.w * 6.283, h = position.y;
			vec3 transformed = vec3(at.x + cos(turn) * position.x * .075 * step(.01, grow), -.06 + h * tall, at.y + sin(turn) * position.x * .075 * step(.01, grow));
			float gust = .5 + .5 * sin(uTime * .9 + at.x * .09 + at.y * .06) + .35 * sin(uTime * 2.3 + at.x * .7 + seed.z * 5.);
			vec2 lean = vec2(sin(turn), cos(turn)) * .35 + vec2(.75, .35) * gust * .55;
			transformed.xz += lean * h * h * tall;
			vWorld = transformed;
			vBlade = uGrass * mix(.9, 1.07, smoothstep(.1, .9, big));
			vBlade = mix(vBlade, vBlade * vec3(1.25, 1.06, .8), country * smoothstep(.45, .9, n2(at * .03 + 9.)));
			vBlade *= mix(.72, 1.42, h) * mix(.86, 1.14, seed.z) * cloud(at);
			vBlade = mix(vBlade, vBlade * vec3(1.35, 1.12, .55), step(.9, seed.w) * h);`);
		s.fragmentShader = `varying vec3 vWorld;varying vec3 vBlade;uniform float uTime;uniform float uNight;${TOGETHER}\n` + s.fragmentShader
			.replace('#include <color_fragment>', `diffuseColor.rgb = vBlade;
				totalEmissiveRadiance += diffuseColor.rgb * spill(vWorld) * 2.4;
				vec3 look = normalize(vWorld - cameraPosition);
				totalEmissiveRadiance += vBlade * uSunCol * pow(max(dot(look, uSunDir) * .5 + .5, 0.), 3.) * .35 * (1. - uNight * .85);`)
			.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.;vec3 normal = normalize(vNormal);vec3 nonPerturbedNormal = normal;')
			.replace('#include <fog_fragment>', HAZE('vWorld'));
	};
	const mesh = new THREE.Mesh(g, m);
	mesh.frustumCulled = false;
	mesh.receiveShadow = true;
	mesh.layers.set(1);
	scene.add(mesh);
	return mesh;
}
