// Sky, sun, road reflections, street lamps and post-processing.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { TIMES } from './presets.js';
import { shared } from './materials.js';
import { softenShadows } from './soft-shadows.js';
import { skipIdleLights, wholeShadows } from './faster.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { FinishPass } from './finish.js';
import { BouncePass } from './bounce.js';

const LAMP_LIGHTS = 6;   // real lights, handed to the lamps nearest the action

export class Look {
	constructor(renderer, scene, camera, { low = false } = {}) {
		Object.assign(this, { renderer, scene, camera, low });
		if (!low) softenShadows();
		skipIdleLights();
		wholeShadows();
		renderer.toneMapping = THREE.NeutralToneMapping;
		this.baker = new THREE.PMREMGenerator(renderer);
		scene.fog = new THREE.FogExp2(0xffffff, 0.005);

		this.skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, uTime: shared.uTime, uNight: shared.uNight };
		this.sky = new THREE.Mesh(new THREE.SphereGeometry(760, 24, 16), new THREE.ShaderMaterial({
			uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
			vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
			fragmentShader: `uniform vec3 top,mid,low,sunCol,sunDir;uniform float uTime,uNight;varying vec3 d;
				float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
				float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
				void main(){vec3 v=normalize(d);float h=v.y;
					vec3 c=mix(low,mid,smoothstep(0.,.14,h));c=mix(c,top,smoothstep(.1,.45,h));
					float s=max(dot(v,sunDir),0.);
					c+=sunCol*(pow(s,6.)*.25+pow(s,60.)*.5+smoothstep(.9975,.9985,s)*2.5)*(1.-uNight*.6);
					vec2 p=v.xz/(h+.18)*1.6+vec2(uTime*.006,0.);
					float cl=smoothstep(.5,.68,n1(p)*.55+n1(p*2.2)*.3+n1(p*4.7)*.15)*smoothstep(.02,.12,h);
					c=mix(c,mix(low,vec3(1.),.45)*(1.-uNight*.75),cl*.75);
					float st=step(.9965,h1(floor(v.xz/(h+.4)*170.)))*smoothstep(.1,.3,h)*max(0.,uNight*2.-1.);
					gl_FragColor=vec4(c+st*(1.-cl),1.);}`,
		}));
		this.sky.renderOrder = -10;
		this.sky.frustumCulled = false;
		scene.add(this.sky);

		this.sun = new THREE.DirectionalLight();
		this.sun.castShadow = true;
		this.sun.shadow.mapSize.setScalar(low ? 2048 : 4096);
		Object.assign(this.sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 260 });
		this.sun.shadow.normalBias = 0.09;
		this.sun.shadow.bias = -0.0004;
		this.hemi = new THREE.HemisphereLight();
		scene.add(this.sun, this.sun.target, this.hemi);

		this.lamps = [];
		this.lampLights = Array.from({ length: LAMP_LIGHTS }, () => {
			const l = new THREE.PointLight(0xffd6a0, 0, 14, 1.8);
			scene.add(l);
			return l;
		});

		const size = renderer.getDrawingBufferSize(new THREE.Vector2());
		const rt = new THREE.WebGLRenderTarget(size.x, size.y, {
			type: THREE.HalfFloatType, samples: low ? 0 : 4, depthTexture: new THREE.DepthTexture(size.x, size.y),
		});
		// The street is drawn four samples to a pixel, for smooth edges, and boiled down once. Everything after works on
		// the finished picture: the big buffer used to be redrawn and boiled down again by every pass that followed.
		const c = this.composer = new EffectComposer(renderer, low ? rt : new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, depthBuffer: false }));
		const street = new RenderPass(scene, camera);
		if (!low) {
			this.street = rt;
			const draw = street.render.bind(street);
			street.render = (r, w) => draw(r, w, rt);
			street.setSize = (w, h) => rt.setSize(w, h);
		}
		c.addPass(street);
		if (!low) {
			// Contact shadows. Reads the main pass's depth, so the scene isn't drawn twice.
			const ao = this.ao = new GTAOPass(scene, camera, size.x, size.y);
			ao.setGBuffer(rt.depthTexture);
			ao.updateGtaoMaterial({ radius: 2.4, distanceExponent: 1.1, thickness: 1.6, scale: 1.45, samples: 16 });
			ao.updatePdMaterial({ lumaPhi: 40, depthPhi: 2, normalPhi: 3, radius: 14, radiusExponent: 1, rings: 3, samples: 16 });   // smooth enough that no speckle survives
			const full = ao.setSize.bind(ao);   // worked out at half size, then smoothed back up
			ao.setSize = (w, h) => full(w >> 1, h >> 1);
			ao.setSize(size.x, size.y);
			ao.blendIntensity = 1;
			const mix = ao.render.bind(ao);
			ao.render = (r, w) => mix(r, w, rt);   // takes the street, leaves the picture the other passes work on
			c.addPass(ao);
		}
		// Light bouncing from surface to surface. Off until setHigh(true).
		if (!low) { c.addPass(this.bounce = new BouncePass(camera, size.x, size.y)); this.bounce.enabled = false; }
		if (!low) c.addPass(this.finish = new FinishPass(camera, this.sun, size.x, size.y));
		this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.2, 0.55, 1);
		c.addPass(this.bloom);
		const out = new OutputPass();
		// Final grade: cool shadows, warm highlights, a little contrast. Deliberately crisp: no grain, no motion blur, no lens blur.
		// Done in the same go as the output, to save a trip over the whole picture.
		this.grade = {
			uniforms: { sunCol: { value: new THREE.Color() }, sunAt: { value: new THREE.Vector3() }, cool: { value: new THREE.Vector3(-.003, 0, .010) }, warm: { value: new THREE.Vector3(.022, .008, -.022) }, vivid: { value: .07 }, deep: { value: 0 }, snap: { value: .25 }, heat: { value: 0 } },
			head: 'uniform vec3 sunCol;uniform vec3 sunAt;uniform vec3 cool,warm;uniform float vivid,deep,snap,heat;\n',
			body: `vec2 v=vUv;vec3 c=gl_FragColor.rgb;
				// Warm haze washing in from the sun's side of the frame
				float wash=pow(max(0.,1.-length((v-sunAt.xy)*vec2(1.,.75))*.78),2.)*sunAt.z;
				c=1.-(1.-c)*(1.-sunCol*wash*.28);
				// Black is black. Everything under this goes, and the rest is stretched to fill the room
				c=max(vec3(0.),c-deep)/(1.-deep);
				float l=dot(c,vec3(.3,.59,.11));
				// Wakes up dull colours and leaves the strong ones alone, so neon doesn't clip and skin doesn't glow
				float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));c=mix(vec3(l),c,1.+vivid*(1.-smoothstep(.1,.85,(hi-lo)/max(hi,.001))*.8));
				c=mix(c,c*c*(3.-2.*c),snap);
				c+=mix(cool,warm,smoothstep(.1,.8,l))*smoothstep(0.,.22,l);
				c*=1.-.32*pow(length((v-.5)*vec2(1.1,.9))*1.2,3.);
				if(heat>.5){float g=clamp(c.r*.85+c.g*.35+c.b*.1,0.,1.);c=vec3(pow(g,.62)*.94+.05)*vec3(.97,1.,.99);}
				gl_FragColor=vec4(c,1.);`,
		};
		Object.assign(out.uniforms, this.grade.uniforms);
		const f = out.material.fragmentShader, main = f.indexOf('void main'), end = f.lastIndexOf('}');
		out.material.fragmentShader = f.slice(0, main) + this.grade.head + f.slice(main, end) + this.grade.body + '\n}';
		c.addPass(out);
		// Four samples a pixel are averaged while the light is still raw, so white paint in full sun against dark road swamps the
		// average and steps anyway. One more look at the finished colours catches those
		if (!low) { const soft = this.soft = new ShaderPass(FXAAShader); soft.setSize = (w, h) => soft.uniforms.resolution.value.set(1 / w, 1 / h); soft.setSize(size.x, size.y); c.addPass(soft); }
	}

	// quads: [x, z, width, depth] patches of asphalt that mirror the scene.
	// size: the reflection's width. long: how far a wet road drags lights toward you
	addRoadReflections(quads, { size = 480, long = 1, bright = 3 } = {}) {
		if (this.low) return;
		const pos = [], idx = [];
		quads.forEach(([x, z, w, d, y = 0], i) => {
			// The mirror is built upright and laid flat, so world z becomes minus y.
			pos.push(x - w / 2, -z - d / 2, y, x + w / 2, -z - d / 2, y, x + w / 2, -z + d / 2, y, x - w / 2, -z + d / 2, y);
			idx.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
		});
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
		geo.setIndex(idx);
		const m = this.mirror = new Reflector(geo, {
			textureWidth: size, textureHeight: size * 9 / 16, multisample: 4,   // it's about to be blurred: half the size with smooth edges gives the same smear
			shader: {
				name: 'WetRoad',
				uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, strength: { value: 0 } },
				vertexShader: 'uniform mat4 textureMatrix;varying vec4 u;varying float far;varying vec2 g;void main(){g=vec2(position.x,-position.y);u=textureMatrix*vec4(position,1.);vec4 p=modelViewMatrix*vec4(position,1.);far=-p.z;gl_Position=projectionMatrix*p;}',
				fragmentShader: `uniform sampler2D tDiffuse;uniform float strength;varying vec4 u;varying float far;varying vec2 g;
				float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
				float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
				void main(){
					vec2 q=u.xy/u.w;vec3 c=texture2D(tDiffuse,q).rgb;float w=1.;
					// Puddles mirror strongly, dry road only faintly.
					float wet=smoothstep(.5,.6,n(g*.21)*.7+n(g*.62)*.3);
					gl_FragColor=vec4(c/w*strength*mix(.42,1.55,wet)*(1.-smoothstep(60.,150.,far)),1.);}`,
			},
		});
		const pic = m.getRenderTarget().texture;   // smaller copies too, so the blur has no dots in it
		pic.generateMipmaps = true; pic.minFilter = THREE.LinearMipmapLinearFilter;
		// Wet roads smear what they mirror. The smear is the same wherever you look, so it's done once for the whole
		// reflection, in two sweeps, instead of again for every pixel of road.
		const rt = () => new THREE.WebGLRenderTarget(480, 270, { type: THREE.HalfFloatType, depthBuffer: false }), one = rt(), two = rt();
		const sweep = (n, step, soft, lod) => new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
			fragmentShader: `uniform sampler2D t;varying vec2 v;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-${n};i<=${n};i++){float g=exp(-float(i*i)*${soft});c+=min(textureLod(t,v+vec2(${step})*float(i),${lod}).rgb,vec3(${bright.toFixed(1)}))*g;w+=g;}gl_FragColor=vec4(c/w,1.);}` }));
		const down = sweep(8, `0.,${(.0052 * long).toFixed(5)}`, '.0384615', (Math.log2(size / 480 * long) + .8).toFixed(2)), across = sweep(1, '.0024,0.', '.5', '0.'), shoot = m.onBeforeRender;
		// Taken just before the picture rather than halfway through it: three keeps separate books for a render inside a
		// render, and has to set up every surface again each time it changes over.
		m.onBeforeRender = () => {};
		m.reflect = (r, s, c) => {
			shoot.call(m, r, s, c);
			const back = r.getRenderTarget();
			down.material.uniforms.t.value = pic; r.setRenderTarget(one); down.render(r);
			across.material.uniforms.t.value = one.texture; r.setRenderTarget(two); across.render(r);
			r.setRenderTarget(back);
		};
		m.material.uniforms.tDiffuse.value = two.texture;
		m.smear = two.texture; m.picture = pic;
		m.material.transparent = true;
		m.material.depthWrite = false;
		m.material.blending = THREE.AdditiveBlending;
		m.rotation.x = -Math.PI / 2;
		m.position.y = 0.03;
		m.frustumCulled = false;
		this.scene.add(m);
	}

	// heads: positions of every street lamp's bulb.
	addLamps(heads) {
		this.lamps = heads;
		const bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), new THREE.MeshBasicMaterial(), heads.length);
		const c = document.createElement('canvas');
		c.width = c.height = 64;
		const g = c.getContext('2d'), G = g.createRadialGradient(32, 32, 0, 32, 32, 32);
		G.addColorStop(0, '#fff'); G.addColorStop(0.5, '#555'); G.addColorStop(1, '#000');
		g.fillStyle = G; g.fillRect(0, 0, 64, 64);
		const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2),
			new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), heads.length);
		const m = new THREE.Matrix4();
		heads.forEach((h, i) => {
			bulbs.setMatrixAt(i, m.makeTranslation(h.x, h.y, h.z));
			pools.setMatrixAt(i, m.makeTranslation(h.x, 0.1, h.z));
		});
		// Soft cones of light hanging under each lamp at night.
		this.coneU = { k: { value: 0 } };
		const cones = this.cones = new THREE.InstancedMesh(new THREE.ConeGeometry(2.5, 4.7, 20, 1, true).translate(0, -2.35, 0), new THREE.ShaderMaterial({
			uniforms: this.coneU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
			vertexShader: 'varying float t;varying vec3 n,v;void main(){t=-position.y/4.7;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
			fragmentShader: 'uniform float k;varying float t;varying vec3 n,v;void main(){float e=pow(clamp(abs(dot(n,v)),.0001,1.),2.2);gl_FragColor=vec4(vec3(1.,.72,.38)*e*pow(clamp(1.-t,.0001,1.),1.3)*k,1.);}',
		}), heads.length);
		heads.forEach((h, i) => cones.setMatrixAt(i, m.makeTranslation(h.x, h.y, h.z)));
		cones.frustumCulled = false;
		cones.layers.set(1);
		this.scene.add(cones);
		bulbs.frustumCulled = pools.frustumCulled = false;
		this.bulbs = bulbs;
		this.pools = pools;
		this.scene.add(bulbs, pools);
	}

	// What shiny things reflect: the actual sky, ground and lights of this time of day.
	_bakeSurroundings(t) {
		const world = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), this.sky.material);
		const floor = new THREE.Mesh(new THREE.CircleGeometry(39, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(t.grass).lerp(new THREE.Color(0x6a6470), 0.6).multiplyScalar(0.55 - 0.35 * t.night) }));
		floor.position.y = -1.5;
		world.add(ball, floor);
		// Dark building shapes on the skyline, lit up after dark
		for (let i = 0; i < 14; i++) {
			const a = i * 0.449 + 0.2, h = 5 + (i * 7 % 5) * 2.4;
			const b = new THREE.Mesh(new THREE.BoxGeometry(6, h, 4), new THREE.MeshBasicMaterial({ color: i % 2 && t.night ? new THREE.Color(i % 4 === 1 ? 0xffb45e : 0xff6fae).multiplyScalar(1.6 * t.night) : new THREE.Color(t.fog).multiplyScalar(0.4) }));
			b.position.set(Math.cos(a) * 26, h / 2 - 1.5, Math.sin(a) * 26);
			b.lookAt(0, b.position.y, 0);
			world.add(b);
		}
		this.surroundings?.dispose();
		this.surroundings = this.baker.fromScene(world, 0.02, 0.1, 60);
		this.scene.environment = this.surroundings.texture;
	}

	// A lamp knocked over goes dark.
	lampOn(i, on) {
		const m = new THREE.Matrix4(), h = this.lamps[i];
		this.dead ??= new Set();
		if (on) this.dead.delete(h); else this.dead.add(h);
		this.bulbs.setMatrixAt(i, on ? m.makeTranslation(h.x, h.y, h.z) : m.makeScale(0, 0, 0));
		this.pools.setMatrixAt(i, on ? m.makeTranslation(h.x, 0.1, h.z) : m.makeScale(0, 0, 0));
		this.cones.setMatrixAt(i, on ? m.makeTranslation(h.x, h.y, h.z) : m.makeScale(0, 0, 0));
		this.cones.instanceMatrix.needsUpdate = this.bulbs.instanceMatrix.needsUpdate = this.pools.instanceMatrix.needsUpdate = true;
	}

	setTime(name) {
		const t = this.t = TIMES[name] ?? TIMES.dusk;
		this.timeName = name;
		this.skyU.top.value.setHex(t.skyTop);
		this.skyU.mid.value.setHex(t.skyMid);
		this.skyU.low.value.setHex(t.horizon);
		this.skyU.sunCol.value.setHex(t.sun);
		this.skyU.sunDir.value.set(...t.sunDir).normalize();
		this.scene.fog.color.setHex(t.fog);
		this.scene.fog.density = t.fogDensity;
		this.sun.color.setHex(t.sun);
		this.sun.intensity = t.sunIntensity;
		this.hemi.color.setHex(t.skyLight);
		this.hemi.groundColor.setHex(t.groundLight);
		this.hemi.intensity = t.fill;
		this.scene.environmentIntensity = t.env;
		this._bakeSurroundings(t);
		this.renderer.toneMappingExposure = t.exposure;
		this.bloom.strength = t.bloom;
		shared.uNight.value = t.night;
		for (const f of this.onNight ?? []) f(t.night);
		shared.uGrass.value.setHex(t.grass);
		for (const [k, c] of [['uSkyTop', t.skyTop], ['uSkyMid', t.skyMid], ['uSkyLow', t.horizon]]) shared[k].value.setHex(c);
		// The .18 keeps the sunlit haze thin, so the street stays clear
		if (this.finish) { this.finish.u.sunDir.value.set(...t.sunDir).normalize(); this.finish.u.sunCol.value.setHex(t.sun); this.finish.u.strength.value = t.shafts * .18; }
		if (this.ground) this.ground.color.setHex(t.grass);
		this.hills?.color.setHex(t.hills);
		shared.uSunDir.value.set(...t.sunDir).normalize();
		shared.uSunCol.value.setHex(t.sun);
		this.grade.uniforms.sunCol.value.setHex(t.sun); this.grade.uniforms.cool.value.set(...(t.cool ?? [-.003, 0, .010])); this.grade.uniforms.warm.value.set(...(t.warm ?? [.022, .008, -.022])); this.grade.uniforms.vivid.value = t.vivid ?? .07; this.grade.uniforms.deep.value = t.deep ?? 0; this.grade.uniforms.snap.value = t.snap ?? .25;
		if (this.mirror) this.mirror.material.uniforms.strength.value = t.reflect;
		if (this.bulbs) {
			this.bulbs.material.color.setHex(t.night ? 0xffdcb0 : 0xd8d8de).multiplyScalar(t.night ? 1 + 2 * t.night : 1);
			this.pools.material.color.setHex(0xffa850).multiplyScalar(0.22 * t.night);
			this.pools.visible = false;   // the baked glow lights the ground now
			this.cones.visible = t.night > 0;
			this.coneU.k.value = 0.34 * t.night;
		}
	}

	update(focus, ahead, dt = 0) {
		const t = this.t;
		this.sky.position.copy(this.camera.position);
		// Lightning on a rainy night: a couple of quick flashes, then dark again.
		this.storm = (this.storm ?? 6) - dt;
		if (t.rain && this.storm < 0) { this.storm = 7 + Math.random() * 12; this.bolt = 1; }
		this.bolt = Math.max(0, (this.bolt ?? 0) - dt * 1.7);
		const flash = this.bolt > 0 ? Math.max(0, Math.sin(this.bolt * 19)) * this.bolt : 0;
		this.hemi.intensity = t.fill + flash * 3.2;
		this.sun.intensity = t.sunIntensity + flash * 4;
		// The sun travels with the action. Steps of a few metres keep shadow edges from crawling, and let faster.js reuse the buildings' shadows.
		const p = new THREE.Vector3(Math.round(focus.x / 4) * 4, 0, Math.round(focus.z / 4) * 4);
		this.sun.target.position.copy(p);
		this.sun.position.copy(p).add(new THREE.Vector3(...t.sunDir).setLength(120));
		// Where the sun is on screen, or which edge it's off, and how much we're facing it.
		const dir = shared.uSunDir.value, eye = this.camera.getWorldDirection(new THREE.Vector3()), right = new THREE.Vector3().crossVectors(eye, this.camera.up).normalize();
		const facing = dir.x * eye.x + dir.z * eye.z;
		this.grade.uniforms.sunAt.value.set(0.5 + THREE.MathUtils.clamp(dir.dot(right) * 0.75, -0.6, 0.6), 1.08, THREE.MathUtils.smoothstep(facing, -0.35, 0.55) * (1 - t.night * 0.35) * (t.rain ? 0.25 : 1));
		if (t.night > 0) {
			const near = this.lamps.filter((l) => !this.dead?.has(l)).sort((a, b) => a.distanceToSquared(focus) - b.distanceToSquared(focus));
			this.lampLights.forEach((l, i) => near[i] && l.position.copy(near[i]).setY(near[i].y - 0.4));
		}
		for (const l of this.lampLights) l.intensity = 46 * t.night;
		shared.uFocus.value.copy(focus);
		shared.uAhead.value.copy(ahead);
	}

	render(timer) {
		if (this.mirror?.visible) { this.camera.updateMatrixWorld(); this.mirror.reflect(this.renderer, this.scene, this.camera); }
		if (this.ao) {
			const d = this.street.depthTexture;
			this.ao.gtaoMaterial.uniforms.tDepth.value = d;
			this.ao.pdMaterial.uniforms.tDepth.value = d;
			this.finish.u.tDepth.value = d;
			this.bounce.u.tDepth.value = d;
		}
		if (timer) this.composer.passes.forEach((p, i) => { p.plain ??= p.render; const name = ['scene', 'corners', 'bounce', 'shafts', 'bloom', 'output', 'edges'][i] ?? i; p.render = function (...a) { return timer.run(name, () => this.plain(...a)); }; });
		else for (const p of this.composer.passes) if (p.plain) { p.render = p.plain; p.plain = undefined; }
		this.composer.render();
	}

	resize(w, h) {
		this.renderer.setSize(w, h);
		this.composer.setPixelRatio(this.renderer.getPixelRatio());
		this.composer.setSize(w, h);
	}
}
