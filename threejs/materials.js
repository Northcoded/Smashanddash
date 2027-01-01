// Shared materials for the town. Kit models are repainted here so everything matches.
import * as THREE from 'three';

// Uniforms every town material shares. look.js updates them.
export const shared = {
	uNight: { value: 0 },                      // 0 day, 1 night
	uTime: { value: 0 },
	uHeat: { value: 0 },                       // 1 when it's the helicopter's heat camera looking
	uContact: { value: new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) },   // see ground.js
	uGlow: { value: new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) },
	uSkyTop: { value: new THREE.Color() }, uSkyMid: { value: new THREE.Color() }, uSkyLow: { value: new THREE.Color() },
	uGrass: { value: new THREE.Color() },
	uCar: { value: new THREE.Vector3() },
	uSunDir: { value: new THREE.Vector3(0, 1, 0) },
	uSunCol: { value: new THREE.Color() },
	uFocus: { value: new THREE.Vector3() },     // what the camera is looking after
	uAhead: { value: new THREE.Vector3(0, 0, 1) }, // the way the camera faces, along the ground
};

const PAINT = [
	[/leafsGreen/, 0x5fb548], [/leafsDark/, 0x2f9258], [/grass|crop|corn/i, 0x86b944], [/woodInner|_defaultMat/, 0xe6bd4f], [/wood/, 0x8a5a3c],
];

// Building colours. Each building picks one of each, so no two streets look the same.
export const ROOFS = [0xb98a63, 0x3f8f8a, 0x53658f, 0xd99a3a, 0x4d9a63, 0x8b6472, 0x9a6a55, 0x6d7f9c];
export const WALLS = [0xf6ead2, 0xf2d9a6, 0xcfe3ec, 0xf3cdbd, 0xd5e6cc, 0xe9e4f2, 0xe8b99a, 0xfaf6ec];
const glslColors = (name, list) => `const vec3 ${name}[${list.length}] = vec3[](${list.map((h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; }).join(',')});`;

export const NOISE = `
	float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
	float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
	// Big soft cloud shadows drifting over the map.
	float cloud(vec2 p){p=p*.011+vec2(uTime*.012,uTime*.007);return mix(1.,.72,smoothstep(.5,.72,n2(p)*.65+n2(p*2.3)*.35)*(1.-uNight));}\n`;

// Shared by every surface: light spilling from lamps and signs, and haze that glows toward the sun.
export const TOGETHER = `
	uniform sampler2D uContact;uniform sampler2D uGlow;uniform vec3 uSunDir;uniform vec3 uSunCol;
	vec2 mapUv(vec3 w){return vec2(w.x/480.+.5,.5-w.z/480.);}
	// Lamps make pools, not a wash: the dim outer half of each falls away
	vec3 spill(vec3 w){vec3 g=texture2D(uGlow,mapUv(w)).rgb;g.g=min(g.g,max(g.r*.70,g.b));/* teal over amber must not add up to lime */return g*mix(.30,1.,smoothstep(.12,.85,max(g.r,max(g.g,g.b))))*uNight*exp(-max(w.y,0.)*.3);}\n`;
export const HAZE = (w) => `
	#ifdef USE_FOG
		{
			float ff = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
			vec3 look = normalize(${w} - cameraPosition);
			float toSun = pow(max(dot(normalize(vec3(look.x, look.y + .12, look.z)), uSunDir), 0.), 5.);
			ff *= mix(1., .72, smoothstep(2., 40., ${w}.y));
			gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uSunCol, toSun * .6 * (1. - uNight * .5)), ff);
		}
	#endif`;

const cache = new Map();
export function townMaterial(src, { windows = false, seeThrough = false, broken = false, sway = 0, road = false, calm = false } = {}) {
	const key = `${src.uuid}|${windows}|${seeThrough}|${broken}|${sway}|${road}|${calm}`;
	if (cache.has(key)) return cache.get(key);
	const color = src.color.clone();
	for (const [re, c] of PAINT) if (re.test(src.name)) { color.setHex(c); break; }
	const m = new THREE.MeshStandardMaterial({ color, map: src.map ?? null, roughness: 0.85, metalness: 0, side: broken ? THREE.DoubleSide : THREE.FrontSide });
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, shared);
		s.vertexShader = `varying vec3 vWorld;uniform float uTime;uniform vec3 uFocus;uniform vec3 uAhead;
			${seeThrough ? 'attribute float tall;' : ''}
			${windows ? 'attribute float tint;varying float vTint;' : ''}\n` + s.vertexShader.replace('#include <project_vertex>', `
			${windows ? 'vTint = tint;' : ''}
			vec4 wp = vec4(transformed, 1.);
			#ifdef USE_INSTANCING
				wp = instanceMatrix * wp;
			#endif
			wp = modelMatrix * wp;
			${sway ? `{
				// Bend in the wind, more toward the top, with gusts rolling across the map.
				float gust = .55 + .45 * sin(uTime * .7 + wp.x * .03 + wp.z * .045);
				float lift = max(wp.y, 0.) * max(wp.y, 0.) * ${sway.toFixed(4)};
				wp.x += lift * gust * (sin(uTime * 1.9 + wp.x * .35 + wp.z * .2) + .6);
				wp.z += lift * gust * sin(uTime * 1.5 + wp.z * .4) * .6;
			}` : ''}
			${seeThrough ? `
			// Pop-up city: anything between the camera and the action squashes down out of the way.
			#ifdef USE_INSTANCING
				vec3 base = (modelMatrix * instanceMatrix[3]).xyz;
			#else
				vec3 base = modelMatrix[3].xyz;
			#endif
			float past = dot(base - uFocus, uAhead);
			wp.y *= mix(min(1., 2.2 / max(tall, .01)), 1., smoothstep(-7., 7., past));` : ''}
			vWorld = wp.xyz;
			vec4 mvPosition = viewMatrix * wp;
			gl_Position = projectionMatrix * mvPosition;`);
		s.fragmentShader = `uniform float uNight;uniform float uTime;varying vec3 vWorld;${NOISE}${TOGETHER}
			${windows ? 'float gGlass = 0., gKind = -1.;uniform vec3 uSkyTop;uniform vec3 uSkyMid;uniform vec3 uSkyLow;' : ''}
			${windows ? `varying float vTint;${glslColors('ROOF', ROOFS)}${glslColors('WALL', WALLS)}` : ''}\n` + s.fragmentShader;
		if (windows) {
			// Repaint the kit's one green roof and one grey-white wall.
			s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
				{
					vec3 c = diffuseColor.rgb;
					int pick = int(floor(vTint * 64.));
					float green = step(c.r * 2.2, c.g) * step(c.b * 1.35, c.g) * step(.12, c.g);
					float pale = smoothstep(.42, .6, min(c.r, min(c.g, c.b)));
					c = mix(c, ROOF[pick % ${ROOFS.length}] * (c.g / .47), green);
					c = mix(c, WALL[(pick / 8) % ${WALLS.length}] * (c.r / .8), pale);
					float dark = (1. - pale) * (1. - green) * step(abs(c.r - c.b), .12);
					c = mix(c, c * mix(vec3(1.), WALL[(pick / 8) % ${WALLS.length}] * 1.25, .55), dark);
					diffuseColor.rgb = c;
				}`);
		}
		s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
			${windows ? 'gGlass = smoothstep(.12, .3, diffuseColor.b - diffuseColor.r); gKind = floor((diffuseColor.g - .48) / .05);' : ''}
			${road ? `
				// Grime gathers in shaded edges
				diffuseColor.rgb *= 1. - .5 * texture2D(uContact, mapUv(vWorld)).r * step(vWorld.y, .3);
			` : `{
				// Everything darkens and picks up the ground's colour where it meets it, and weathers a little.
				float low = exp(-max(vWorld.y, 0.) * 1.15);
				diffuseColor.rgb *= mix(vec3(1.), vec3(.50, .47, .36), low * ${sway ? '.75' : '.8'});
				float streak = n2(vec2((vWorld.x + vWorld.z) * 1.6, vWorld.y * .22)) * .6 + n2(vWorld.xz * .9 + vWorld.y * .7) * .4;
				diffuseColor.rgb *= mix(.84, 1.07, streak);
			}`}
			diffuseColor.rgb *= cloud(vWorld.xz);
			totalEmissiveRadiance += (diffuseColor.rgb * .9 + .015) * spill(vWorld) * ${road ? '2.4' : '1.35'};
			${sway ? `{
				// Leaves glow when the sun is behind them
				vec3 look = normalize(vWorld - cameraPosition);
				totalEmissiveRadiance += diffuseColor.rgb * uSunCol * pow(max(dot(look, uSunDir) * .5 + .5, 0.), 3.) * .55 * (1. - uNight * .85) * smoothstep(.2, 1.5, vWorld.y);
			}` : ''}`).replace('#include <fog_fragment>', HAZE('vWorld'));
		if (calm) {
			// Red belongs to the getaway car and blue to the cops, so scenery gives those colours up.
			s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
				{
					vec3 c = diffuseColor.rgb;
					float red = step(c.g * 1.35, c.r) * step(c.b * 1.7, c.r), blue = step(c.r * 1.7, c.b) * step(c.g * 1.25, c.b);
					c = mix(c, vec3(.16, .50, .47) * (c.r / .75), red);
					c = mix(c, vec3(.62, .60, .55) * (c.b / .75), blue);
					diffuseColor.rgb = mix(c, vec3(dot(c, vec3(.3, .59, .11))), .22);
				}`);
		}
		if (road) {
			// Worn asphalt: grain, patched areas, darker tyre lines and hairline cracks.
			s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
				{
					vec2 p = vWorld.xz;
					float asphalt = 1. - smoothstep(.28, .42, diffuseColor.r);
					float grain = n2(p * 9.) * .5 + n2(p * 21.) * .5;
					float patchy = n2(p * .22);
					float crack = 1. - smoothstep(.0, .035, abs(n2(p * .55 + n2(p * 1.7) * 1.3) - .5));
					vec3 c = diffuseColor.rgb * mix(.82, 1.12, grain) * mix(.8, 1.1, smoothstep(.3, .7, patchy));
					c *= 1. - .4 * crack * smoothstep(.45, .65, n2(p * .13 + 4.));
					// Raised pavement: warm slabs with joints, some newer than others.
					float kerb = smoothstep(.035, .055, vWorld.y);
					vec2 slab = fract(p / 1.0), id = floor(p);
					float joint = 1. - step(.05, slab.x) * step(.05, slab.y);
					vec3 paving = vec3(.60, .53, .46) * mix(.84, 1.1, h2(id)) * mix(.94, 1.04, grain) * (1. - .35 * joint);
					diffuseColor.rgb = mix(mix(diffuseColor.rgb * mix(.9, 1.03, grain), c, asphalt), paving, kerb);
				}`);
		}
		if (broken) {
			// The inside of a broken wall: bare brick with rows of mortar.
			s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `
				if (!gl_FrontFacing) {
					vec2 b = vec2(vWorld.x + vWorld.z, vWorld.y) * vec2(2.2, 4.4);
					b.x += .5 * mod(floor(b.y), 2.);
					vec2 e = fract(b);
					float line = step(e.x, .07) + step(e.y, .13);
					diffuseColor.rgb = mix(vec3(.42, .15, .09) * (.8 + .4 * fract(sin(dot(floor(b), vec2(12.9, 78.2))) * 43758.5)), vec3(.5, .42, .34), min(1., line));
				}
				#include <roughnessmap_fragment>`);
		}
		if (windows) {
			// Blue glass in the kit texture turns into warm lit windows at night, some brighter than others.
			s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `
				if (gGlass > .01) {
					vec3 look = normalize(vWorld - cameraPosition), N = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
					if (dot(N, look) > 0.) N = -N;
					vec3 room = vec3(0.);
					if (abs(N.y) < .6) {
						// There's a room behind the glass. Follow the line of sight in and see what it hits.
						vec3 T = normalize(cross(vec3(0., 1., 0.), N));
						vec2 size = vec2(2.5, 2.1), uv = vec2(dot(vWorld, T), vWorld.y) / size, dir = vec2(dot(look, T), look.y) / size;
						dir += step(abs(dir), vec2(1e-4)) * 1e-4;
						vec2 cell = floor(uv), side = (step(0., dir) + cell - uv) / dir;
						float back = 3. / max(.05, -dot(look, N)), d = min(back, min(side.x, side.y));
						vec2 hit = uv + dir * d - cell;
						float deep = -dot(look, N) * d / 3.;
						vec2 who = cell + floor(vec2(dot(vWorld, N) * .3, dot(vWorld, N) * .7));
						float a = h2(who), b = h2(who + 31.7), c = h2(who + 71.3);
						vec3 paint = mix(mix(vec3(.95, .74, .50), vec3(.86, .56, .40), step(.5, b)), vec3(.60, .72, .80), step(.8, c));
						vec3 lamp = mix(vec3(1., .70, .36), vec3(.78, .90, 1.), step(.86, b));
						if (d == side.y) paint = dir.y > 0. ? vec3(1.05) : vec3(.30, .19, .12);
						else if (d == back) {
							// Furniture and pictures on the back wall
							float x = hit.x, y = hit.y;
							paint *= 1. - .72 * step(y, .24 + .2 * c) * step(.12 + .3 * a, x) * step(x, .55 + .4 * b);
							paint = mix(paint, vec3(.25, .3, .4) + .4 * vec3(a, b, c), step(.55, y) * step(y, .8) * step(.3 + .3 * c, x) * step(x, .5 + .3 * c));
						}
						// Brightest under a ceiling light in the middle of the room
						vec3 bulb = vec3(hit.x - .5, (hit.y - .95) * .9, deep - .5);
						float fall = 1. / (.5 + 5. * dot(bulb, bulb));
						float on = step(mix(.75, .40, uNight), a) * smoothstep(0., .35, uNight);
						room = paint * mix(vec3(.05, .06, .08), lamp * (.28 + fall) * 1.25, on);
						// Curtains and blinds, some rooms
						vec2 w = fract(uv);
						float cloth = step(.45, c) * step(w.x, .2) + step(.45, c) * step(.8, w.x) + step(.82, b) * step(.45 + .35 * a, w.y);
						room = mix(room, (vec3(.55, .42, .34) + .25 * vec3(b, a, c)) * mix(.09, .75, on) * (.8 + .2 * sin(w.x * 90.)), min(cloth, 1.));
					}
					// Sky and sun mirrored in the pane, stronger at a glance
					vec3 R = reflect(look, normalize(N + (vec3(n2(vWorld.xz * .8 + vWorld.y), n2(vWorld.zy * .9), n2(vWorld.xy * .7)) - .5) * .05));
					float up = max(R.y, 0.);
					vec3 sky = mix(mix(uSkyLow, uSkyMid, smoothstep(0., .2, up)), uSkyTop, smoothstep(.15, .6, up));
					sky = mix(sky * .55, sky, smoothstep(-.1, .1, R.y)) + uSunCol * pow(max(dot(R, uSunDir), 0.), 260.) * 5. * (1. - uNight * .7);
					float glance = .16 + .84 * pow(1. - max(-dot(look, N), 0.), 4.);
					totalEmissiveRadiance += gGlass * mix(room * 1.15, sky, min(.9, glance));
					diffuseColor.rgb *= 1. - gGlass;
				}`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .12, gGlass);');
		}
	};
	m.customProgramCacheKey = () => `town${windows}${seeThrough}${broken}${sway}${road}${calm}`;
	cache.set(key, m);
	return m;
}

// Shadows for squashing buildings, so the shadow shrinks along with them.
export function squashShadow() {
	const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, shared);
		s.vertexShader = 'uniform vec3 uFocus;uniform vec3 uAhead;attribute float tall;\n' + s.vertexShader.replace('#include <project_vertex>', `
			vec4 wp = vec4(transformed, 1.);
			#ifdef USE_INSTANCING
				wp = instanceMatrix * wp;
				vec3 base = (modelMatrix * instanceMatrix[3]).xyz;
			#else
				vec3 base = modelMatrix[3].xyz;
			#endif
			wp = modelMatrix * wp;
			wp.y *= mix(min(1., 2.2 / max(tall, .01)), 1., smoothstep(-7., 7., dot(base - uFocus, uAhead)));
			vec4 mvPosition = viewMatrix * wp;
			gl_Position = projectionMatrix * mvPosition;`);
	};
	return m;
}

// Grass that isn't one flat green: soft patches, darker clumps, and dry spots out in the country.
export function grassMaterial() {
	const m = new THREE.MeshStandardMaterial({ color: 0x7fb556, roughness: 1 });
	m.onBeforeCompile = (s) => {
		s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
		Object.assign(s.uniforms, shared);
		s.fragmentShader = `varying vec3 vW;uniform float uTime;uniform float uNight;${NOISE}${TOGETHER}\n` + s.fragmentShader.replace('#include <fog_fragment>', HAZE('vW')).replace('#include <map_fragment>', `
			float big = n2(vW.xz * .045) * .6 + n2(vW.xz * .13) * .4;
			float fine = n2(vW.xz * 1.1);
			float country = smoothstep(122., 135., max(abs(vW.x), abs(vW.z)));
			diffuseColor.rgb *= mix(.9, 1.07, smoothstep(.1, .9, big)) * mix(.97, 1.03, smoothstep(.35, .65, fine));
			diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.06, .8), country * smoothstep(.45, .9, n2(vW.xz * .03 + 9.)));
			vec2 g = vW.xz;
			float reach = max(abs(g.x), abs(g.y));
			// Mown stripes on the lawns in town
			float lawn = (1. - country) * step(51., reach);
			diffuseColor.rgb *= 1. + lawn * .085 * sign(sin(g.x * 1.75)) ;
			// Downtown is paved: big slabs, a darker border pattern, and the odd coloured tile
			float paved = 1. - smoothstep(50.6, 51.2, reach);
			vec2 t = fract(g / 1.5), id = floor(g / 1.5);
			float joint = 1. - step(.035, t.x) * step(.035, t.y);
			float check = mod(id.x + id.y, 2.);
			vec3 stone = mix(vec3(.50, .44, .39), vec3(.40, .34, .32), check) * mix(.86, 1.1, h2(id));
			stone = mix(stone, vec3(.52, .23, .17), step(.93, h2(id + 7.)));
			stone *= (1. - .3 * joint) * mix(.9, 1.05, big);
			vec3 near = texture2D(uContact, mapUv(vW)).rgb;
			// Kerbs and walls wear the grass down to earth, with a ragged edge
			float bare = smoothstep(.34, .62, near.b + (n2(g * 1.9) - .5) * .5 + (n2(g * 5.) - .5) * .25);
			diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27, .20, .12) * mix(.8, 1.2, n2(g * 3.)), bare * .8);
			// Garden paths and drives: stepping slabs
			vec2 ps = fract(g / .62), pid = floor(g / .62);
			float gap = 1. - step(.08, ps.x) * step(.08, ps.y);
			diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.50, .45, .38) * mix(.8, 1.1, h2(pid)) * (1. - .45 * gap), smoothstep(.35, .6, near.g));
			diffuseColor.rgb = mix(diffuseColor.rgb, stone * mix(1., .72, uNight), paved);
			diffuseColor.rgb *= 1. - .68 * smoothstep(.0, .95, near.r);
			diffuseColor.rgb *= cloud(vW.xz);
			totalEmissiveRadiance += (diffuseColor.rgb * .9 + .015) * spill(vW) * 2.4;`);
	};
	return m;
}
