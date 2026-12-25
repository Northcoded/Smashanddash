// Shared materials for the town. Kit models are repainted here so everything matches.
import * as THREE from 'three';

// Uniforms every town material shares. look.js updates them.
export const shared = {
	uNight: { value: 0 },                      // 0 day, 1 night
	uFocus: { value: new THREE.Vector3() },     // what the camera is looking after
	uAhead: { value: new THREE.Vector3(0, 0, 1) }, // the way the camera faces, along the ground
};

const PAINT = [
	[/leafsGreen/, 0x5fb548], [/leafsDark/, 0x2f9258], [/grass|crop|corn/i, 0x86b944], [/woodInner|_defaultMat/, 0xe6bd4f], [/wood/, 0x8a5a3c],
];

const cache = new Map();
export function townMaterial(src, { windows = false, seeThrough = false } = {}) {
	const key = `${src.uuid}|${windows}|${seeThrough}`;
	if (cache.has(key)) return cache.get(key);
	const color = src.color.clone();
	for (const [re, c] of PAINT) if (re.test(src.name)) { color.setHex(c); break; }
	const m = new THREE.MeshStandardMaterial({ color, map: src.map ?? null, roughness: 0.85, metalness: 0 });
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, shared);
		s.vertexShader = `varying vec3 vWorld;uniform vec3 uFocus;uniform vec3 uAhead;
			${seeThrough ? 'attribute float tall;' : ''}\n` + s.vertexShader.replace('#include <project_vertex>', `
			vec4 wp = vec4(transformed, 1.);
			#ifdef USE_INSTANCING
				wp = instanceMatrix * wp;
			#endif
			wp = modelMatrix * wp;
			${seeThrough ? `
			// Pop-up city: anything between the camera and the action squashes down out of the way.
			float past = dot((modelMatrix * instanceMatrix[3]).xyz - uFocus, uAhead);
			wp.y *= mix(min(1., 2.2 / tall), 1., smoothstep(-7., 7., past));` : ''}
			vWorld = wp.xyz;
			vec4 mvPosition = viewMatrix * wp;
			gl_Position = projectionMatrix * mvPosition;`);
		s.fragmentShader = 'uniform float uNight;varying vec3 vWorld;\n' + s.fragmentShader;
		if (windows) {
			// Blue glass in the kit texture turns into warm lit windows at night, some brighter than others.
			s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `
				float glass = smoothstep(.12, .3, diffuseColor.b - diffuseColor.r) * uNight;
				float lit = .5 + .5 * sin(vWorld.x * .55 + vWorld.y * .8) * sin(vWorld.z * .6 - vWorld.y * .45);
				totalEmissiveRadiance += glass * vec3(1.35, .72, .27) * mix(.18, 1., lit);
				diffuseColor.rgb *= 1. - .8 * glass;`);
		}
	};
	m.customProgramCacheKey = () => `town${windows}${seeThrough}`;
	cache.set(key, m);
	return m;
}
