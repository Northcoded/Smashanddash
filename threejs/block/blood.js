// Blood. Under far too much pressure in the air, dark and glossy once it's down.
// Everything on the ground goes into one big picture of the town, seen from above, that says how deep it is at each spot. Drops land
// in it, pools spread, tyres and shoes drag it about, and rain takes it away. Because it's all one layer, two puddles that touch are one puddle.
import * as THREE from 'three';
import { shared, NOISE, TOGETHER } from '../materials.js';
import { RAPIER } from '../physics.js';
import { GROUP, interactionGroups } from '../groups.js';
import { bead, burst, clean, Luck, pressure } from './wounds.js';

const WIDE = 132, LONG = 165, STAMPS = 6000, PER_DRAW = 900, DROPS = 1500, WALLS = 180, CELL = .5, G = 10.5;
const NX = Math.ceil(WIDE / CELL), NZ = Math.ceil(LONG / CELL), rnd = () => Math.random() - .5, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HEAD = 0, NECK = 1, KIND = { drop: 0, burst: 1, smear: 2, pool: 3, tyre: 4, shoe: 5, fan: 6, mist: 7 };
// Fine speckle, in any amount from 0 to 1. The dots are worked out where they're seen, so they're far finer than the picture that says how many
export const SPECKLE = `float sp(vec2 p,float d){float o=0.;for(int i=0;i<3;i++){float s=i==0?13.:i==1?31.:70.,k=i==0?.16:i==1?.5:.9;vec2 g=p*s+float(i)*7.3,c=floor(g),f=fract(g)-.5-(vec2(h2(c+3.1),h2(c+8.7))-.5)*.5;float r=(.09+.34*h2(c+5.3)*min(1.,d*1.4))*step(h2(c),d*k),w=(fwidth(g.x)+fwidth(g.y))*.7;o=max(o,mix(step(.001,r)*smoothstep(r+w*.5,r-w*.5,length(f)),d*k*.42,smoothstep(.45,1.3,w)));}return o;}`;
const only = interactionGroups(GROUP.CREW, GROUP.WORLD);

const STAMP = `varying vec2 p;varying vec4 k;
	float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
	float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
	float blob(vec2 q){float r=1.-dot(q,q);return r>0.?r*r:0.;}
	void main(){float deep=0.,film=0.,push=0.,fan=0.,s=k.z,a=atan(p.y,p.x);
		if(k.x<.5){   // Fat where it hit, running out to a point the way it was going
			vec2 q=vec2(p.x*(1.+1.5*smoothstep(-.3,1.,p.y)),p.y);deep=blob(q*(1.+.16*sin(a*3.+s)+.10*sin(a*7.-s*2.)));}
		else if(k.x<1.5){   // A heavy landing: a ragged middle, fingers, and a scatter thrown ahead
			vec2 q=p+vec2(0.,.22);float r=length(q),A=atan(q.y,q.x);deep=blob(q/(.36+.10*sin(A*4.+s)+.07*sin(A*9.-s)))*1.1;
			for(int i=0;i<11;i++){float I=float(i),t=(h2(vec2(I,s))-.5)*4.4+1.571,l=.30+.62*h2(vec2(I+9.,s))*(.55+.45*sin(t)),w=.022+.030*h2(vec2(I+3.,s));vec2 d=vec2(cos(t),sin(t));float u=dot(q,d),v=abs(dot(q,vec2(-d.y,d.x)));
				deep=max(deep,smoothstep(w*1.6*(1.-u/l*.7),0.,v)*step(0.,u)*step(u,l)*.8);deep=max(deep,blob((q-d*(l+.05))/vec2(w*2.6))*1.0);deep=max(deep,blob((q-d*(l+.17+.1*h2(vec2(I,s+4.))))/vec2(w*1.7)));}
			film=smoothstep(.95,.2,r)*.35*step(.45,n2(q*13.+s));}
		else if(k.x<2.5){float side=1.-p.x*p.x,b=n2(vec2(p.x*7.+s,k.w*.8+p.y*.5))*.6+n2(vec2(p.x*19.+s*3.,k.w*1.3))*.4;film=smoothstep(0.,.5,side-.35*n2(vec2(p.y*2.+s,p.x*2.)))*smoothstep(.22,.62,b+.22*side)*smoothstep(1.,.62,abs(p.y));deep=film*smoothstep(.55,.85,b)*.55;push=film*.35;}
		else if(k.x<3.5){float w=n2(vec2(cos(a),sin(a))*1.6+s)*.34+n2(vec2(cos(a),sin(a))*4.+s)*.10;deep=blob(p/(.72+w));}
		else if(k.x<4.5){float e=smoothstep(1.,.75,abs(p.x)),t=.45+.55*smoothstep(.2,.4,abs(fract(p.x*2.5)-.5)),b=n2(vec2(p.x*4.+s,k.w*6.))*.5+n2(vec2(p.x*2.,k.w*1.7))*.5;film=e*t*smoothstep(.15,.6,b+.25);deep=film*.35*smoothstep(.5,.8,b);push=e*t*.62;}
		else if(k.x>6.5){fan=blob(p)*(.5+n2(p*3.+s));}   // What the finest drops leave: a haze, not dots
		else if(k.x>5.5){   // A great sweep of speckle, opening out from whoever it came from
			float y=(p.y+1.)*.5,x=p.x/(.10+.86*y),t=atan(p.x,y*2.+.05);fan=exp(-x*x*1.7)*smoothstep(0.,.05,y)*pow(max(0.,1.-y),.6)*(.45+.8*n2(vec2(t*13.+s,y*1.5+s)))*smoothstep(1.,.7,abs(p.x));}
		else {float sole=blob((p-vec2(0.,.34))/vec2(.62,.62)),heel=blob((p+vec2(0.,.62))/vec2(.5,.34));film=smoothstep(.08,.3,max(sole,heel))*(.55+.45*step(.35,fract(p.y*7.)))*smoothstep(.25,.6,n2(p*6.+s)+.2);deep=film*.2;push=max(sole,heel)>.08?.22:0.;}
		// What it leaves, and in alpha, how much of what was there it shoves out of the way
		gl_FragColor=vec4(deep*k.y,film*k.y,fan*k.y,push);}`;

export class Blood {
	constructor(scene, { floor, world, near = [], low = false } = {}) {
		Object.assign(this, { floor: floor ?? (() => 0), world, near, scene });
		try { this.on = localStorage.getItem('smash.blood') !== 'off'; } catch { this.on = true; }
		// ---- The picture from above
		const W = low ? 2048 : 3072, H = W * 1.25; this.target = () => { const t = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); return t; };
		this.live = this.target(); this.past = null; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
		this.log = new Float32Array(STAMPS * 8); this.n = 0; this.done = 0; this.wash = 0; this.fresh = true; this.pastAt = -1;
		const g = this.quads = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
		this.A = new THREE.InstancedBufferAttribute(new Float32Array(PER_DRAW * 4), 4).setUsage(THREE.DynamicDrawUsage); this.B = new THREE.InstancedBufferAttribute(new Float32Array(PER_DRAW * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('A', this.A); g.setAttribute('B', this.B);
		const add = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
		const quad = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, blendEquation: THREE.AddEquation, side: THREE.DoubleSide, blendDst: THREE.OneMinusSrcAlphaFactor, fragmentShader: STAMP,
			vertexShader: `attribute vec4 A,B;varying vec2 p;varying vec4 k;void main(){p=position.xy;float s=sin(A.z),c=cos(A.z);vec2 q=p*B.xy,w=A.xy+vec2(q.x*c+q.y*s,-q.x*s+q.y*c);k=vec4(floor(A.w),B.z,fract(B.w)*60.,floor(B.w)*.01);gl_Position=vec4(w/vec2(${WIDE / 2}.,${LONG / 2}),0.,1.);}` }));
		quad.frustumCulled = false; this.stampScene = new THREE.Scene(); this.stampScene.add(quad);
		const dry = this.dry = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...add, blendEquation: THREE.ReverseSubtractEquation, uniforms: { by: { value: new THREE.Vector2() } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform vec2 by;void main(){gl_FragColor=vec4(by,0.,0.);}' }));
		dry.frustumCulled = false; this.dryScene = new THREE.Scene(); this.dryScene.add(dry);
		this.grid = new Float32Array(NX * NZ);   // roughly how much is where, for tyres and shoes to pick up

		// ---- What you see of it: one sheet just over the road, one just over the pavements
		const pos = [], idx = []; for (const [i, y] of [.045, .203].entries()) { pos.push(-WIDE / 2, y, -LONG / 2, WIDE / 2, y, -LONG / 2, WIDE / 2, y, LONG / 2, -WIDE / 2, y, LONG / 2); idx.push(...[0, 2, 1, 0, 3, 2].map((k) => k + i * 4)); }
		const sheet = new THREE.BufferGeometry(); sheet.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sheet.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => +(i % 3 === 1)), 3)); sheet.setIndex(idx);
		const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
		this.u = { uBlood: { value: this.live.texture }, uMirror: { value: none }, uMirrorAt: { value: new THREE.Matrix4() }, uShine: { value: 0 }, uStir: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -99, 0)) } }; this.stirs = 0;
		// It soaks in. Two layers: a stain that darkens whatever it's on, so the tarmac, the paint and the shadows all still show through it,
		// and on top of the deep parts only, the wet. Drops closer together than a hand's width pull into one smooth shape, like liquid does
		const common = `varying vec3 vW;uniform float uTime,uNight,uWet;uniform sampler2D uBlood;uniform vec4 uStir[10];${NOISE}${TOGETHER}${SPECKLE}
			vec2 bUv(vec2 w){return vec2(w.x/${WIDE}.+.5,w.y/${LONG}.+.5);}
			vec3 soft(vec2 uv){vec2 S=vec2(${W}.,${H}.),p=uv*S-.5,i=floor(p),f=p-i,a=f*f*f/6.,d=(1.-f)*(1.-f)*(1.-f)/6.,c=(1.+3.*f+3.*f*f-3.*f*f*f)/6.,b=1.-a-c-d,g0=d+b,g1=c+a;vec4 q=vec4(i-.5+b/g0,i+1.5+a/g1)/S.xyxy;
				return (texture2D(uBlood,q.xy).rgb*g0.x+texture2D(uBlood,q.zy).rgb*g1.x)*g0.y+(texture2D(uBlood,q.xw).rgb*g0.x+texture2D(uBlood,q.zw).rgb*g1.x)*g1.y;}
			// How deep, with the surface pulled smooth
			float pooled(vec2 w){float a=soft(bUv(w)).x*.34;for(int i=0;i<6;i++){float t=float(i)*1.0472;a+=texture2D(uBlood,bUv(w+vec2(cos(t),sin(t))*.085)).r*.075;a+=texture2D(uBlood,bUv(w+vec2(sin(t),cos(t))*.17)).r*.035;}return a;}
			bool elsewhere(){bool path=abs(abs(vW.x)-38.)>9.2&&abs(abs(vW.z)-52.)>9.2;return path!=(vW.y>.1);}
			bool none(){vec2 a=bUv(vW.xz),e=vec2(.17/${WIDE}.,.17/${LONG}.);vec3 b=texture2D(uBlood,a).rgb;return max(b.x,max(b.y,b.z))<.012&&max(max(texture2D(uBlood,a+e).r,texture2D(uBlood,a-e).r),max(texture2D(uBlood,a+e*vec2(1.,-1.)).r,texture2D(uBlood,a-e*vec2(1.,-1.)).r))<.05;}\n`;
		const vert = 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', uniforms = Object.assign({}, shared, this.u), over = { uniforms, vertexShader: vert, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 };
		const m = new THREE.ShaderMaterial({ ...over, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, fragmentShader: common + `void main(){
			if(elsewhere()||none())discard;vec3 b=soft(bUv(vW.xz));float d=pooled(vW.xz),pore=n2(vW.xz*26.)*.55+n2(vW.xz*71.)*.45,far=fwidth(d)*.9;
			// Thin at the rim, where it's been drawn into the road, then full colour, then nearly black where it stands
			float seep=smoothstep(.10,.27,d+(pore-.5)*.07),body=smoothstep(.205-far,.245+far,d),deep=smoothstep(.27,.66,d);
			float film=smoothstep(.10,.8,b.y+(pore-.5)*.5+(n2(vW.xz*5.)-.5)*.25)*smoothstep(.02,.14,b.y),haze=b.z>.01?sp(vW.xz,min(1.,b.z*.95)):0.;
			vec3 t=mix(vec3(1.),vec3(.80,.30,.27),seep*.62);t*=mix(vec3(1.),vec3(.74,.17,.15),film*.86);t*=mix(vec3(1.),vec3(.66,.10,.09),haze*.85);
			t=mix(t,mix(vec3(.47,.020,.022),vec3(.150,.004,.007),deep),body);
			gl_FragColor=vec4(t,1.);}` });
		const gloss = new THREE.ShaderMaterial({ ...over, blending: THREE.AdditiveBlending, fragmentShader: common + `void main(){
			if(elsewhere()||none())discard;float d=pooled(vW.xz),body=smoothstep(.22,.30,d);if(body<.01)discard;
			vec2 e=vec2(.06,0.),g=vec2(pooled(vW.xz+e.xy)-pooled(vW.xz-e.xy),pooled(vW.xz+e.yx)-pooled(vW.xz-e.yx));
			// It stands up a little at the edge, and lies flat in the middle. Anything that touches it sends rings across
			vec2 w=-g*1.5*(1.-smoothstep(.45,.8,d))+(vec2(n2(vW.xz*1.7+uTime*.10),n2(vW.xz*1.7+vec2(7.,-uTime*.09)))-.5)*.035;
			for(int i=0;i<10;i++){vec4 S=uStir[i];float T=uTime-S.z;if(T>1.6)continue;vec2 o=vW.xz-S.xy;float r=length(o);if(r>1.6)continue;w+=o/max(r,.02)*sin((r-T*1.1)*26.)*exp(-pow((r-T*1.1)*4.5,2.))*exp(-T*2.6)*S.w*1.3;}
			vec3 n=normalize(vec3(w.x,1.,w.y)),v=normalize(cameraPosition-vW),h=normalize(v+uSunDir);float wet=smoothstep(.27,.55,d),fr=.03+.5*pow(1.-max(dot(n,v),0.),4.);
			vec3 sky=mix(vec3(.30,.36,.46),vec3(.035,.04,.07),uNight);
			vec3 c=uSunCol*pow(max(dot(n,h),0.),90.)*.16*(1.-uNight)+sky*fr*.42;
			// At night it's the street lamps that find it, and it has to be seen at all
			vec3 near=spill(vW);c+=near*(vec3(.034,.0008,.0012)+fr*.30)+uNight*vec3(.021,.0009,.0015);
			gl_FragColor=vec4(c*body*mix(.25,1.,wet),1.);}` });
		const s = this.sheet = new THREE.Mesh(sheet, m); s.name = 'Blood'; s.frustumCulled = false; s.renderOrder = .95; s.layers.set(1); scene.add(s);
		const wet = new THREE.Mesh(sheet, gloss); wet.frustumCulled = false; wet.renderOrder = .955; wet.layers.set(1); s.add(wet);

		// ---- In the air
		const dm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, envMapIntensity: .5 });
		dm.onBeforeCompile = (h) => { Object.assign(h.uniforms, shared); h.vertexShader = 'varying vec3 vW;\n' + h.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
			h.fragmentShader = `varying vec3 vW;uniform float uTime,uNight;${NOISE}${TOGETHER}` + h.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb=vec3(.20,.003,.004);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.20,.003,.004)*(spill(vW)*2.2+.05+uNight*.14);'); };
		dm.customProgramCacheKey = () => 'blooddrop';
		// A fat front end and a thin tail
		const tear = new THREE.IcosahedronGeometry(1, 1), tp = tear.attributes.position; for (let i = 0; i < tp.count; i++) { const k = .22 + .78 * Math.min(1, (tp.getZ(i) + 1) / 1.5); tp.setXYZ(i, tp.getX(i) * k, tp.getY(i) * k, tp.getZ(i)); }
		const d = this.air = new THREE.InstancedMesh(tear, dm, DROPS); d.frustumCulled = false; d.count = 0; d.castShadow = false; d.layers.set(0); scene.add(d);
		this.drops = []; this.jets = []; this.pools = []; this.trickles = []; this.wheels = new Map(); this.feet = new Map(); this.wall = 0; this.spray = 0; this.sprayAt = V();

		// ---- On walls. Runs down for a while after it lands
		const wg = new THREE.PlaneGeometry(2, 2), info = this.info = new THREE.InstancedBufferAttribute(new Float32Array(WALLS * 3), 3).setUsage(THREE.DynamicDrawUsage); wg.setAttribute('info', info);
		const wm = new THREE.MeshStandardMaterial({ roughness: .6, envMapIntensity: .5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
		wm.onBeforeCompile = (h) => { Object.assign(h.uniforms, shared); h.vertexShader = 'attribute vec3 info;varying vec2 q;varying vec3 I;varying vec3 vW;\n' + h.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nq=position.xy;I=info;vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
			h.fragmentShader = `varying vec2 q;varying vec3 I;varying vec3 vW;uniform float uTime,uNight;${NOISE}${TOGETHER}${SPECKLE}float blob(vec2 q){float r=1.-dot(q,q);return r>0.?r*r:0.;}\n` + h.fragmentShader.replace('#include <map_fragment>', `
				float s=I.x,age=uTime-I.y,d=0.;
				if(I.z>.001){   // The big sweep: speckle, thickest in the middle, dragged the way it was going
					float r=length(q*vec2(1.,1.25)),t=atan(q.y,q.x),m=exp(-r*r*3.2)*(.55+.7*n2(vec2(t*5.+s,r*2.)))*smoothstep(1.,.75,max(abs(q.x),abs(q.y)))*I.z,o=sp(vec2(vW.x+vW.z,vW.y),min(1.,m*1.35));if(o<.03)discard;diffuseColor=vec4(vec3(.120,.003,.004),o*.92);
				}else{vec2 c=q-vec2(0.,.42);float A=atan(c.y,c.x);d=blob(c/(.24+.06*sin(A*3.+s)+.045*sin(A*7.-s)));
				for(int i=0;i<9;i++){float J=float(i),t=h2(vec2(J,s))*6.28,l=.2+.32*h2(vec2(J+5.,s));d=max(d,blob((c-vec2(cos(t),sin(t))*l)/(.03+.05*h2(vec2(J+2.,s)))));}
				for(int i=0;i<4;i++){float J=float(i),x=(h2(vec2(J+11.,s))-.5)*.34,w=.020+.016*h2(vec2(J+7.,s)),far=(.25+1.0*h2(vec2(J+4.,s)))*(1.-exp(-age*(.25+.5*h2(vec2(J+6.,s)))));x+=.02*sin(c.y*9.+J);
					if(c.y<.06&&c.y>-far)d=max(d,smoothstep(w,w*.3,abs(c.x-x))*.8);d=max(d,blob((c-vec2(x,-far))/vec2(w*1.5,w*2.2)));}
				float cover=smoothstep(.26,.34,d);if(cover<.02)discard;diffuseColor=vec4(mix(vec3(.135,.003,.004),vec3(.050,.001,.002),smoothstep(.4,1.,d)),cover*.96);}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(spill(vW)*2.4+uNight*vec3(.10,.10,.13));'); };
		wm.customProgramCacheKey = () => 'bloodwall';
		const w = this.marks = new THREE.InstancedMesh(wg, wm, WALLS); w.frustumCulled = false; w.count = 0; w.renderOrder = .96; w.receiveShadow = true; scene.add(w);
		// The replays keep a place and size for each drop and work the rest out again
		this.pose = new Float32Array(DROPS * 8); const self = this;
		this.tapes = [{ get count() { return DROPS / 2; }, set count(v) {}, instanceMatrix: { array: this.pose, count: DROPS / 2, itemSize: 16, set needsUpdate(v) { self.redraw(); } }, instanceColor: null }, w];
	}
	set(on) { this.on = on; try { localStorage.setItem('smash.blood', on ? 'on' : 'off'); } catch { /* not kept */ } if (!on) this.clear(); }

	// ---- Putting it on the ground
	stamp(kind, x, z, w, l, angle = 0, strength = 1, along = 0) {
		if (!this.on || Math.abs(x) > WIDE / 2 - 1 || Math.abs(z) > LONG / 2 - 1) return;
		const k = this.n++ % STAMPS * 8; this.log.set([x, z, angle, kind + .5, w, l, strength, Math.floor(along * 100) % 9000 + .01 + Math.random() * .98], k);
		if (kind !== KIND.tyre && kind !== KIND.shoe && kind !== KIND.mist && w > .09) { const r = Math.max(w, .3) * .6; for (let i = Math.floor((x - r + WIDE / 2) / CELL); i <= (x + r + WIDE / 2) / CELL; i++) for (let j = Math.floor((z - r + LONG / 2) / CELL); j <= (z + r + LONG / 2) / CELL; j++) { const g = j * NX + i; this.grid[g] = Math.min(1.5, this.grid[g] + strength * w * .7); } }
	}
	// Touch the surface. strength: 0 to 1
	stir(x, z, strength) { this.u.uStir.value[this.stirs++ % 10].set(x, z, shared.uTime.value, Math.min(.3, strength * .3)); }
	depth(x, z) { const i = Math.floor((x + WIDE / 2) / CELL), j = Math.floor((z + LONG / 2) / CELL); return i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : this.grid[j * NX + i]; }
	// Draws stamps from..to into a picture
	paint(renderer, target, from, to) {
		renderer.setRenderTarget(target);
		for (let a = from; a < to; a += PER_DRAW) { const n = Math.min(PER_DRAW, to - a); for (let i = 0; i < n; i++) { const k = (a + i) % STAMPS * 8; for (let j = 0; j < 4; j++) { this.A.array[i * 4 + j] = this.log[k + j]; this.B.array[i * 4 + j] = this.log[k + 4 + j]; } } this.A.needsUpdate = this.B.needsUpdate = true; this.quads.instanceCount = n; renderer.render(this.stampScene, this.cam); }
	}
	render(renderer, mirror) {
		const u = mirror?.material.uniforms; if (u?.clear) { this.u.uMirror.value = u.clear.value; this.u.uMirrorAt.value.copy(u.textureMatrix.value); this.u.uShine.value = mirror.visible ? u.strength.value : 0; }
		const back = this.showing !== undefined && this.showing !== this.n, target = back ? this.past ??= this.target() : this.live; this.u.uBlood.value = target.texture;
		if (back ? this.showing === this.pastAt : !this.fresh && this.done === this.n && !this.wash) { this.sheet.visible = this.on && (this.showing ?? this.n) > 0; return; }
		const was = renderer.getRenderTarget(), auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate, colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0);
		if (back) { const first = Math.max(0, this.n - STAMPS); if (this.pastAt < 0 || this.showing < this.pastAt) { renderer.setRenderTarget(target); renderer.clear(true, false, false); this.pastAt = first; } this.paint(renderer, target, Math.max(first, this.pastAt), Math.max(first, this.showing)); this.pastAt = this.showing; }
		else {
			if (this.fresh) { renderer.setRenderTarget(target); renderer.clear(true, false, false); this.fresh = false; }
			if (this.wash) { this.dry.material.uniforms.by.value.set(this.wash / 255, this.wash * 2 / 255); renderer.setRenderTarget(target); renderer.render(this.dryScene, this.cam); this.wash = 0; }
			this.paint(renderer, target, Math.max(this.done, this.n - STAMPS), this.n); this.done = this.n;
		}
		renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadows; renderer.setClearColor(colour, alpha); this.sheet.visible = this.on && (this.showing ?? this.n) > 0;
	}
	// The replays wind it back to how it was after so many stamps
	rewind(n) { this.showing = n === this.n ? undefined : n; if (n === this.n) this.pastAt = -1; }

	// ---- People
	at(p, i) { const f = p.f.p; return V(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]); }
	hurt(p, v, force) {
		if (!this.on) return; const from = this.at(p, NECK); if (!isFinite(from.x)) return; const H = (this.luck ??= new Luck()).roll(force) ? burst(force) : clean(force); if (H.clean) { p.bleed = p.puddle = 0; return H; }
		for (let i = 0; i < H.drops; i++) { const k = .2 + Math.random() * 1.0, out = 1.2 + H.s * 5 * Math.random(), u = V(v.x * k + rnd() * out, Math.abs(v.y) * k * .55 + .6 + Math.random() * (1.6 + H.s * 4), v.z * k + rnd() * out); this.drip(from.clone().addScaledVector(u, Math.random() * .07), u, bead() * (.8 + H.s * .5)); }
		p.bleed = Math.max(p.bleed ?? 0, H.s); p.puddle = Math.max(p.puddle ?? 0, H.pool); p.pooled = false;
		if (H.jet && !this.jets.some((j) => j.p === p) && this.jets.length < 5) this.jets.push({ p, t: -.1, long: H.jet, owed: 0, spin: Math.random() * 6 });
		this.sweep(p, from, v, H.s); this.sweep(p, from, { x: v.x * .8 - v.z * .7, y: v.y, z: v.z * .8 + v.x * .7 }, H.s * .7); this.sweep(p, from, { x: v.x * .8 + v.z * .7, y: v.y, z: v.z * .8 - v.x * .7 }, H.s * .7);
		this.cast(p.pos, v, 1.15); this.stamp(KIND.burst, p.pos.x, p.pos.z, 1.5, 1.7, Math.random() * 6, 1);
		p.stained = Math.min(1, (p.stained ?? 0) + H.stain); this.stain?.(p.f, p.stained);
		return H;
	}
	// Where it happened: one heavy splash, and long heavy drops thrown on ahead of it, all pointing back to the same spot
	cast({ x, z }, v, s) {
		const a = Math.atan2(v.x, v.z), big = .45 + s * .75; this.stamp(KIND.burst, x + Math.sin(a) * big * .5, z + Math.cos(a) * big * .5, big, big * 1.45, a, .7 + s * .45);
		for (let i = 0, n = Math.round(5 + s * 10); i < n; i++) { const b = a + rnd() * (.5 + Math.random() * .9), far = big * 1.3 + Math.random() ** 1.5 * (1.2 + s * 3.4), w = (.055 + .10 * Math.random() ** 2) * (1.3 - far / 9), l = Math.min(.42, w * (1.8 + far * 1.1)); this.stamp(KIND.drop, x + Math.sin(b) * far, z + Math.cos(b) * far, Math.max(.05, w), l, b, .85); }
	}
	// An arm's come off. It goes one way spraying, and the rest of him goes the other, also spraying
	stump(p, side, spot) { this.jets.push({ p, from: 4 + side, t: 0, long: 6.5, owed: 0, spin: 1, much: .8 }, { spot, t: 0, long: 1.9, owed: 0, spin: 3, much: .45 }); }
	// The one off the poster: a fan of speckle across the road, up whatever wall's in the way, and over anything parked in between
	sweep(p, from, v, s) {
		const flat = Math.hypot(v.x, v.z); if (flat < 1.5) return; const dx = v.x / flat, dz = v.z / flat, reach = 2.4 + s * 3.6, { x, z } = p.pos;
		this.stamp(KIND.fan, x + dx * reach * .94, z + dz * reach * .94, reach * .92, reach, Math.atan2(dx, dz), .75 + s * .55);
		if (this.world) for (const a of [0, -.5, .5]) { const c = Math.cos(a), k = Math.sin(a), d = { x: dx * c + dz * k, y: 0, z: dz * c - dx * k }, hit = this.world.castRayAndGetNormal(new RAPIER.Ray(from, d), reach * 1.9, true, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, only); if (!hit || Math.abs(hit.normal.y) > .3) continue; const far = hit.timeOfImpact, n = hit.normal, big = Math.min(3.4, .9 + far * .34 + s * .8); this.mark(from.x + d.x * far, Math.min(3.6, from.y + .35 + far * .12), from.z + d.z * far, n, big, Math.max(.25, 1 - far / (reach * 2.1)) * (.95 + s * .6)); break; }
		this.onto?.(x, z, dx, dz, reach * 2, s);
	}
	mark(x, y, z, n, size, fan) { const i = this.wall++ % WALLS, t = this.tmp ??= new THREE.Object3D(), set = this.inset?.({ x, y, z }, n) ?? 0; t.position.set(x + n.x * (.014 - set), y, z + n.z * (.014 - set)); t.rotation.set(0, Math.atan2(n.x, n.z), 0); t.scale.set(size, size, 1); t.updateMatrix(); this.marks.setMatrixAt(i, t.matrix); this.info.setXYZ(i, Math.random() * 50, shared.uTime.value, fan); this.info.needsUpdate = this.marks.instanceMatrix.needsUpdate = true; this.marks.count = Math.min(this.wall, WALLS); }
	drip(at, v, size) {
		if (this.drops.length >= DROPS) return; const o = { p: at.clone(), v, size, t: 0, wall: 1e9 };
		// Will it reach a wall first?
		const flat = Math.hypot(v.x, v.z); if (this.world && size > .009 && flat > 2 && Math.random() < .3) { const ray = new RAPIER.Ray(at, { x: v.x / flat, y: 0, z: v.z / flat }), hit = this.world.castRayAndGetNormal(ray, flat * 1.3, true, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, only); if (hit && hit.timeOfImpact > .25 && Math.abs(hit.normal.y) < .3) { o.wall = hit.timeOfImpact / flat; o.n = hit.normal; } }
		this.drops.push(o);
	}
	splash(o) {
		const y = o.p.y; if (y < .45 || y > 4.6) return; const i = this.wall++ % WALLS, s = .16 + o.size * 9 + Math.random() ** 2 * .34, n = o.n; if (!this.tmp) this.tmp = new THREE.Object3D(); const t = this.tmp, set = this.inset?.(o.p, n) ?? 0;
		t.position.set(o.p.x + n.x * (.012 - set), y - s * .42, o.p.z + n.z * (.012 - set)); t.rotation.set(0, Math.atan2(n.x, n.z), 0); t.scale.set(s, s, 1); t.updateMatrix(); this.marks.setMatrixAt(i, t.matrix); this.info.setXYZ(i, Math.random() * 50, shared.uTime.value, 0); this.info.needsUpdate = this.marks.instanceMatrix.needsUpdate = true; this.marks.count = Math.min(this.wall, WALLS);
	}
	// A wall's gone, and what was on it
	unmark(at, r = 3.4) { const a = this.marks.instanceMatrix.array; for (let i = 0; i < this.marks.count * 16; i += 16) if (Math.hypot(a[i + 12] - at.x, a[i + 14] - at.z) < r) a.fill(0, i, i + 15); this.marks.instanceMatrix.needsUpdate = true; }
	// Limp on the ground: smears where they slide, splashes where they land, and a pool where they stop
	slide(p) {
		const d = p.doll, B = p.bleed ?? 0; if (!this.on || d.grip || !d.roadContact || B < .08) { p.smear = null; return; }
		const vx = (d.v[24] + d.v[27]) * .5, vz = (d.v[26] + d.v[29]) * .5, speed = Math.hypot(vx, vz), { x, z } = p.pos, w = p.smear;
		if (d.thud > 3.5 && d.age > (d.nextSplat ?? 0)) { d.nextSplat = d.age + .3; const s = .45 + B * .75; this.stamp(KIND.burst, x, z, s, s * (1 + Math.min(.6, speed * .05)), Math.atan2(vx, vz), .55 + B * .5); for (let i = 0; i < 5 + B * 14; i++) this.drip(V(x, p.pos.y + .12, z), V(vx * .6 + rnd() * 5, 1.2 + Math.random() * 2.8, vz * .6 + rnd() * 5), bead()); }
		if (!w) { p.smear = { x, z, along: Math.random() * 40 }; return; } const dx = x - w.x, dz = z - w.z, l = Math.hypot(dx, dz); if (l > 2) { p.smear = null; return; }
		if (l > .22) { const k = Math.min(1, .35 + B * .8) * Math.min(1, speed / 3); this.stamp(KIND.smear, (x + w.x) / 2, (z + w.z) / 2, .16 + .16 * B, l * .82, Math.atan2(dx, dz), k, w.along); w.x = x; w.z = z; w.along += l; }
		if (!p.pooled && p.puddle > 0 && d.still > .12) { p.pooled = true; const c = this.at(p, NECK).lerp(this.at(p, HEAD), .4); this.pools.push({ x: c.x, z: c.z, r: .12, to: p.puddle * (.8 + Math.random() * .4), t: 0 }); }
	}
	// Whoever walks through it leaves a few footprints, fainter each time
	walk(p) {
		if (!this.on || !this.n) return; const { x, z } = p.pos, f = this.feet.get(p) ?? { x, z, left: 0, side: 1 }; this.feet.set(p, f); const deep = this.depth(x, z); if (deep > .28) f.left = 7;
		const d = Math.hypot(x - f.x, z - f.z); if (d < .62) return; if (d < 2 && f.left > 0) { const a = Math.atan2(x - f.x, z - f.z); f.side *= -1; this.stamp(KIND.shoe, x + Math.cos(a) * .1 * f.side, z - Math.sin(a) * .1 * f.side, .10, .19, a, Math.min(1, f.left / 5)); f.left--; } f.x = x; f.z = z;
		if (deep < .28) return; const speed = Math.hypot(p.vel.x, p.vel.z); this.stir(x, z, .3 + speed * .12); if (speed > 2.2) this.kick(x, z, p.vel.x * .5, p.vel.z * .5, 3, .6);
		// Running through a deep patch is a mistake
		if (deep > .5 && speed > 2.4 && shared.uTime.value > (p.slipped ?? 0)) { p.slipped = shared.uTime.value + 9; return Math.random() < .4; }
	}
	// Thrown up off the surface
	kick(x, z, vx, vz, n, high) { const y = this.floor(x, z) + .05; for (let i = 0; i < n; i++) this.drip(V(x + rnd() * .3, y, z + rnd() * .3), V(vx * Math.random() + rnd() * 2, high * (.6 + Math.random() * 1.6), vz * Math.random() + rnd() * 2), bead()); }
	// Anything that rolls or drags: tyres, bins, fruit, a cash machine on a rope. half: how wide it is
	roll(id, x, z, half = .115, stain = 15) {
		if (!this.on || !this.n) return; let w = this.wheels.get(id); if (!w) this.wheels.set(id, w = { x, z, left: 0, along: 0 }); const dx = x - w.x, dz = z - w.z, l = Math.hypot(dx, dz); if (l < .3) return; if (l > 3) { Object.assign(w, { x, z, left: 0 }); return; }
		if (this.depth(x, z) > .2) { w.left = stain; const fast = l / Math.max(.008, shared.uTime.value - (w.when ?? 0)); this.stir(x, z, Math.min(1, .3 + fast * .05)); if (fast > 4) this.kick(x, z, dx / l * fast * .35, dz / l * fast * .35, Math.min(9, 2 + Math.round(fast * .5)), Math.min(3.4, .8 + fast * .17)); this.touched?.(id, fast); } w.when = shared.uTime.value; if (w.left > 0) { this.stamp(KIND.tyre, (x + w.x) / 2, (z + w.z) / 2, half, l * .53, Math.atan2(dx, dz), Math.min(.62, w.left / stain * .8), w.along); w.left -= l; } w.along += l; w.x = x; w.z = z;
	}

	update(dt, rain = 0) {
		this.spray *= Math.exp(-dt * 9); if (!this.on) return;
		for (let i = this.jets.length - 1; i >= 0; i--) {
			const j = this.jets[i], p = j.p; j.t += dt; if (j.t > j.long || p && (!p.out && !p.r || p.cuffed)) { this.jets.splice(i, 1); continue; } if (j.t < 0) continue;
			const k = pressure(j.t, j.long), n = j.spot ? j.spot.clone() : this.at(p, j.from ?? NECK), up = j.spot ? V(0, 1, 0) : j.from ? n.clone().sub(this.at(p, j.from - 2)).normalize() : this.at(p, HEAD).sub(n).normalize(); up.y = up.y * .5 + (j.from ? .45 : .75); up.x += Math.sin(j.t * 7 + j.spin) * .16; up.z += Math.cos(j.t * 9 + j.spin) * .16; up.normalize(); j.owed += dt * 560 * k * (j.much ?? 1);
			while (j.owed >= 1) { j.owed--; const s = (4.0 + 5.4 * k) * (.9 + Math.random() * .16), w = .03 + .30 * Math.random() ** 7; this.drip(n.clone().addScaledVector(up, Math.random() * s * dt), V(up.x * s + rnd() * s * w, up.y * s + rnd() * s * w * .5, up.z * s + rnd() * s * w), bead() * 1.9); if (this.drops.length && w < .09) this.drops.at(-1).jet = j; }
			if (k > this.spray) { this.spray = k; this.sprayAt.copy(n); }
		}
		for (let i = this.drops.length - 1; i >= 0; i--) {
			const o = this.drops[i]; o.t += dt; o.v.y -= G * dt; o.p.addScaledVector(o.v, dt);
			if (o.t >= o.wall) { this.splash(o); this.drops[i] = this.drops.at(-1); this.drops.pop(); continue; }
			const g = this.floor(o.p.x, o.p.z); if (o.p.y > g + .02) continue;
			// The fountain comes down as a line, not as rain
			const J = o.jet; if (J) { const L = J.last, d = L ? Math.hypot(o.p.x - L.x, o.p.z - L.z) : 9; if (d > .07) { if (d < .9 && o.t - 0 > .1) this.stamp(KIND.drop, (o.p.x + L.x) / 2, (o.p.z + L.z) / 2, .055 + .05 * Math.random(), d * .5 + .09, Math.atan2(o.p.x - L.x, o.p.z - L.z), .8); J.last = { x: o.p.x, z: o.p.z }; if (d < .9) { this.drops[i] = this.drops.at(-1); this.drops.pop(); continue; } } else { this.drops[i] = this.drops.at(-1); this.drops.pop(); continue; } }
			if (o.size > .017 && o.t > .12 && this.drops.length < DROPS * .7) { const f = Math.hypot(o.v.x, o.v.z); for (let q = 0; q < 3; q++) this.drip(o.p.clone().setY(g + .04), V(o.v.x * .22 + rnd() * 1.6, .7 + Math.random() * .9, o.v.z * .22 + rnd() * 1.6), .0118); this.stamp(KIND.pool, o.p.x, o.p.z, .11 + o.size * 5, .11 + o.size * 5 + Math.min(.12, f * .012), Math.atan2(o.v.x, o.v.z), .5); }
			// The little ones only tint the road between them
			if (o.size < .0115) { if (Math.random() < .2) this.stamp(KIND.mist, o.p.x, o.p.z, .34 + Math.random() * .3, .34 + Math.random() * .4, 0, .16); this.drops[i] = this.drops.at(-1); this.drops.pop(); continue; }
			const flat = Math.hypot(o.v.x, o.v.z), r = Math.max(.05, o.size * (3 + Math.random() * 4)); this.stamp(KIND.drop, o.p.x, o.p.z, r, r * (1 + Math.min(3.2, flat * .42)), Math.atan2(o.v.x, o.v.z), .62 + Math.random() * .3); this.drops[i] = this.drops.at(-1); this.drops.pop();
		}
		for (let i = this.pools.length - 1; i >= 0; i--) {
			const q = this.pools[i]; q.t += dt; q.due = (q.due ?? 0) - dt; if (q.due > 0) continue; q.due = .09; q.r += (q.to - q.r) * .055; this.stamp(KIND.pool, q.x, q.z, q.r * 1.35, q.r * 1.35, 0, .13); this.log[((this.n - 1) % STAMPS) * 8 + 7] = 3.37 + (Math.abs(q.x * 7 + q.z) % 1) * .3;
			if (q.r < q.to * .95) continue; this.pools.splice(i, 1);
			// On a wet night it finds its way to the gutter
			if (rain > .2 && q.to > .4) { const { x, z } = q, a = Math.abs(Math.abs(x) - 38), b = Math.abs(Math.abs(z) - 52), ave = a < 9.2, on = ave || b < 9.2, dx = on ? (ave ? Math.sign(x - Math.sign(x) * 38) || 1 : 0) : 0, dz = on && !ave ? Math.sign(z - Math.sign(z) * 52) || 1 : 0; if (on) for (let k = 0; k < 2; k++) this.trickles.push({ x: x + dx * q.r * .7 + dz * rnd() * .5, z: z + dz * q.r * .7 + dx * rnd() * .5, dx, dz, t: 0, life: 5 + Math.random() * 5, s: Math.random() * 50, due: 0 }); }
		}
		for (let i = this.trickles.length - 1; i >= 0; i--) { const t = this.trickles[i]; t.t += dt; if (t.t > t.life) { this.trickles.splice(i, 1); continue; } const w = Math.sin(t.t * 1.7 + t.s) * .6 + Math.sin(t.t * 3.9 + t.s * 2) * .35, k = .34 * dt; t.x += (t.dx + t.dz * w) * k; t.z += (t.dz + t.dx * w) * k; if ((t.due -= dt) <= 0) { t.due = .11; const r = .10 * (1 - t.t / t.life * .5); this.stamp(KIND.drop, t.x, t.z, r, r, 0, .5); } }
		if (rain > .2 && this.n) { this.soak = (this.soak ?? 0) + dt * rain; if (this.soak > .55) { this.soak = 0; this.wash++; const g = this.grid; for (let i = 0; i < g.length; i++) if (g[i]) g[i] = Math.max(0, g[i] - .006); } }
	}
	draw() {
		let n = 0; const a = this.pose; for (const o of this.drops) { const v = o.v, l = v.length(), k = n * 8; a[k] = o.p.x; a[k + 1] = o.p.y; a[k + 2] = o.p.z; a[k + 3] = v.x; a[k + 4] = v.y; a[k + 5] = v.z; a[k + 6] = l; a[k + 7] = o.size; n++; }
		for (let k = n * 8; k < (this.had ?? 0) * 8; k += 8) a[k + 7] = 0; this.had = n; this.redraw();
	}
	redraw() { const a = this.pose, d = this.air, o = this.tmp ??= new THREE.Object3D(), to = V(); let n = 0; for (let k = 0; k < a.length; k += 8) { const s = a[k + 7]; if (!s) continue; o.position.set(a[k], a[k + 1], a[k + 2]); o.lookAt(to.set(a[k] + a[k + 3], a[k + 1] + a[k + 4], a[k + 2] + a[k + 5])); o.scale.set(s * .85, s * .85, Math.max(s, Math.min(.17, a[k + 6] * .013 + s))); o.updateMatrix(); d.setMatrixAt(n++, o.matrix); } d.count = n; d.visible = n > 0; if (n) d.instanceMatrix.needsUpdate = true; }
	clear() { this.n = this.done = this.wall = 0; this.wash = this.spray = 0; this.fresh = true; this.pastAt = -1; this.showing = undefined; this.marks.count = 0; this.grid.fill(0); this.pose.fill(0); this.air.count = 0; for (const l of [this.drops, this.jets, this.pools, this.trickles]) l.length = 0; this.wheels.clear(); this.feet.clear(); }
}
