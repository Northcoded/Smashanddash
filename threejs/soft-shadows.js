// Shadows that are crisp where something touches the ground and soften with distance, like real ones.
// Rewrites three's shadow lookup, so it has to be loaded before anything is drawn.
import * as THREE from 'three';

export function softenShadows() {
	const key = '		#if defined( SHADOWMAP_TYPE_PCF )\n', chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
	if (!chunk.includes(key)) { console.warn('Soft shadows: three has changed, using its own'); return; }
	THREE.ShaderChunk.shadowmap_pars_fragment = chunk
		.replace('		bool inFrustum =', `
		// How the surface tilts away from the light, so wide samples don't shade themselves
		vec3 sdx = dFdx(shadowCoord.xyz), sdy = dFdy(shadowCoord.xyz);
		float sdet = sdx.x * sdy.y - sdx.y * sdy.x;
		vec2 tilt = abs(sdet) > 1e-14 ? clamp(vec2(sdy.y * sdx.z - sdx.y * sdy.z, sdx.x * sdy.z - sdy.x * sdx.z) / sdet, -1.6, 1.6) : vec2(0.);
		bool inFrustum =`)
		.replace(key, `
		#if 1
			
			float near = 0., found = 0.;
			for (int i = 0; i < 14; i++) {
				float a = float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 14.) * .0044;
				float d = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + o));
				if (d < shadowCoord.z + dot(tilt, o) - .0013) { near += d; found += 1.; }
			}
			if (found > 13.5) shadow = 0.;
			else if (found > .5) {
				float wide = clamp((shadowCoord.z - near / found) * .115, .00028, .0040);
				shadow = 0.;
				for (int i = 0; i < 16; i++) {
					float a = float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 16.) * wide;
					vec2 at = (shadowCoord.xy + o) * shadowMapSize - .5, k = fract(at), b = (floor(at) + .5) / shadowMapSize, t1 = 1. / shadowMapSize;
					float ref = shadowCoord.z + dot(tilt, o) - wide * .03 - .0007;
					shadow += mix(mix(texture2DCompare(shadowMap, b, ref), texture2DCompare(shadowMap, b + vec2(t1.x, 0.), ref), k.x), mix(texture2DCompare(shadowMap, b + vec2(0., t1.y), ref), texture2DCompare(shadowMap, b + t1, ref), k.x), k.y);
				}
				shadow /= 16.;
			}
		#elif defined( SHADOWMAP_TYPE_PCF )\n`);
}
