// Explosions. A fireball that boils, goes sooty and climbs away as smoke; embers; dust kicked out along the ground; and fuel that carries on
// burning. Every piece is worked out from how long ago it started, on the graphics card, so nothing has to be stepped and a replay
// only has to say what time it is.
import * as THREE from 'three';
import { NOISE, TOGETHER } from '../materials.js';

const COUNT = 900, PUFF = 0, EMBER = 1, DUST = 2, FLAME = 3, FLASH = 4;
const rnd = () => Math.random() * 2 - 1;

export class Blast {
	constructor(scene, air) {
		const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
		g.instanceCount = COUNT;
		const attr = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4); g.setAttribute(n, a); return a; };
		this.from = attr('from'); this.go = attr('go'); this.shape = attr('shape'); this.more = attr('more');   // place and start; speed and life; sizes, kind, seed; drag, rise, heat, weight
		this.u = { ...air, uNow: { value: 0 }, uSeat: { value: new THREE.Vector4(0, -99, 0, -99) } };           // uSeat: where the last one went off, and when
		this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
			uniforms: this.u, transparent: true, depthWrite: false, premultipliedAlpha: true,
			vertexShader: `attribute vec4 from,go,shape,more;uniform float uNow,uTime,uNight;uniform vec3 air,sun;uniform vec4 uSeat;varying vec2 q;varying float low;flat varying vec3 c,warm;flat varying float u,age,kind,seed,heat,big;${NOISE}${TOGETHER}
				vec3 where(float t){float k=more.x;return from.xyz+go.xyz*(1.-exp(-k*t))/k+vec3(.35*t*step(.01,more.y),more.y*t-.5*more.w*t*t,0.);}
				void main(){
					age=uNow-from.w;u=age/go.w;kind=shape.z;seed=shape.w;heat=more.z;q=uv*2.-1.;
					if(age<0.||u>=1.||go.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
					vec3 p=where(age);big=mix(shape.x,shape.y,1.-exp(-age*(kind==2.?4.5:3.2)));
					vec4 m;vec2 s=position.xy*big;
					if(kind==1.){p.y=max(p.y,.05);vec3 b=where(max(0.,age-.035));b.y=max(b.y,.05);vec4 A=viewMatrix*vec4(p,1.),B=viewMatrix*vec4(b,1.);vec2 d=A.xy-B.xy;float l=length(d);d=l>.0001?d/l:vec2(0.,1.);m=mix(B,A,uv.y);m.xy+=vec2(-d.y,d.x)*position.x*big+d*position.y*big;}
					else if(kind==3.){m=viewMatrix*vec4(p,1.);float h=.75+.25*sin(age*9.+seed*30.);vec3 up=viewMatrix[1].xyz;m.xyz+=vec3(1.,0.,0.)*s.x*.8+up*(position.y+.44)*big*1.5*h;}
					else{float a=seed*6.28+age*(seed-.5)*.9,k=cos(a),j=sin(a);s=mat2(k,j,-j,k)*s;m=viewMatrix*vec4(p,1.);m.xy+=s;q=mat2(k,j,-j,k)*q;}
					low=p.y+s.y;
					c=(air*1.3+sun*.35+spill(vec3(p.x,.4,p.z))*1.1);
					float d=distance(p,uSeat.xyz),t=uNow-uSeat.w;warm=vec3(1.,.42,.12)*(2.4*exp(-t*2.6)+.30*exp(-t*.16))/(1.+d*d*.10);
					gl_Position=projectionMatrix*m;}`,
			fragmentShader: `uniform float uTime,uNight,uNow;varying vec2 q;varying float low;flat varying vec3 c,warm;flat varying float u,age,kind,seed,heat,big;${NOISE}
				float fb(vec2 p){return n2(p)*.5+n2(p*2.1+7.)*.27+n2(p*4.3+3.)*.15+n2(p*8.9)*.08;}
				// Fire's colour is its temperature: white-yellow, orange, deep red, gone
				vec3 glow(float t){return vec3(1.,.40,.085)*smoothstep(.16,.62,t)*1.5+vec3(1.,.62,.22)*smoothstep(.55,1.05,t)*2.1+vec3(.34,.035,.008)*smoothstep(.02,.3,t);}
				float body(vec2 p,out float n){float r=length(p);vec2 w=p*1.35+seed*37.;w+=.55*vec2(n2(p*1.6+seed*11.+age*.35),n2(p*1.6-seed*17.-age*.3));n=fb(w*1.5-vec2(0.,age*.55));return smoothstep(.92,.52,r+(n-.5)*1.2);}
				void main(){
					vec3 col=vec3(0.);float a=0.;
					if(kind==1.){float d=smoothstep(1.,.0,abs(q.x));float t=1.-u;col=glow(.35+.75*t)*d*1.6*t;a=0.;}
					else if(kind==4.){float r=length(q);col=vec3(1.,.66,.32)*pow(max(0.,1.-r),2.6)*1.5*(1.-u)*(1.-u);}
					else if(kind==3.){float y=q.y*.5+.5,x=q.x*(1.+y*.55);
						float n=fb(vec2(x*1.7+seed*23.,y*1.5-uNow*1.9)),k=fb(vec2(x*3.4-seed*9.,y*2.7-uNow*3.1));
						float w=(.86-y*.72)*(.7+n*.75),f=smoothstep(w,w*.25,abs(x+(n-.5)*.7*y))*smoothstep(1.02,.30,y+(k-.5)*.95)*smoothstep(-.01,.06,y);
						float on=min(1.,age*4.)*smoothstep(1.,.72,u);f*=smoothstep(1.05,.55,length(vec2(x,max(0.,.22-y)*4.)));col=glow(f*(.80-y*.34)*(.62+k*.75))*on*.9;a=f*.4*on;}
					else{float n,n2_,d=body(q,n);if(d<.004)discard;float dip=body(q*1.04+vec2(0.,.24),n2_);
						d*=smoothstep(-.05,.05+.22*big,low);
						float shade=clamp(.5+(dip-d)*-.8+q.y*.28+(n-.5)*.9,0.,1.);
						if(kind==2.){a=d*.42*pow(1.-u,1.5)*min(1.,age*14.);vec3 g=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.4);col=(g*1.1*mix(.55,1.1,shade)+warm*.4)*a;}
						else{float hot=heat*exp(-age*1.75),t=hot*1.02+(n-.5)*1.9*min(1.,heat*1.2)*min(1.,.35+age*4.)-(1.-d)*.3-.08;
							a=d*min(1.,age*16.+.2)*(1.-smoothstep(.5,1.,u));
							vec3 soot=mix(vec3(.035),vec3(.16),smoothstep(.1,.95,u));
							col=(soot*c*mix(.45,1.6,shade)*1.9+soot*warm*mix(1.5,.5,clamp(q.y*.5+.5,0.,1.)))*a+glow(t)*d*step(.01,heat);
							a*=mix(1.,.80,u);}}
					if(a+col.r<.003)discard;gl_FragColor=vec4(col,a);
					#include <tonemapping_fragment>
				}`,
		}));
		this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
		scene.add(this.mesh);
		this.next = 0; this.seats = []; this.clear();
	}
	get now() { return this.u.uNow.value; }
	set now(t) { this.u.uNow.value = t; }

	add(kind, p, v, { wait = 0, life = 1, size = .5, grow = 1, drag = 1.6, rise = 0, heat = 0, weight = 0 } = {}) {
		const i = this.next; this.next = (i + 1) % COUNT;
		this.from.setXYZW(i, p.x, p.y, p.z, this.now + wait); this.go.setXYZW(i, v.x, v.y, v.z, life);
		this.shape.setXYZW(i, size, grow, kind, Math.random()); this.more.setXYZW(i, drag, rise, heat, weight);
		this.dirty = true;
	}

	// at: where. k: how big, 1 is a petrol pump. fuel: seconds it burns for afterwards
	boom(at, k = 1, fuel = 9) {
		const y = Math.max(.3, at.y), put = (r, h) => ({ x: at.x + rnd() * r * k, y: y + Math.random() * h * k, z: at.z + rnd() * r * k });
		this.seats.push({ x: at.x, y, z: at.z, t: this.now, k, fuel }); if (this.seats.length > 6) this.seats.shift();
		this.u.uSeat.value.set(at.x, y + .6, at.z, this.now);
		// Drawn in this order: smoke at the back, fire over it, sparks over everything
		for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + rnd() * .1, s = (13 + rnd() * 3) * k; this.add(DUST, { x: at.x + Math.cos(a) * .6, y: .25 + Math.random() * .3, z: at.z + Math.sin(a) * .6 }, { x: Math.cos(a) * s, y: .5, z: Math.sin(a) * s }, { life: 1 + Math.random() * .7, size: .6 * k, grow: (2.4 + Math.random()) * k, drag: 3.6, rise: .25 }); }
		// The column it leaves behind, each puff waiting its turn
		for (let i = 0; i < fuel * 5; i++) this.add(PUFF, put(.7, .6), { x: rnd() * .5, y: 1.1, z: rnd() * .5 }, { wait: .5 + i / 5 + Math.random() * .15, life: 3.4 + Math.random() * 1.6, size: .7 * k, grow: (2.6 + Math.random() * 1.4) * k * (1 - .4 * i / (fuel * 5)), drag: .8, rise: 1.7, heat: .16 });
		// The ball itself: slow heavy lumps in the middle, fast ragged ones thrown out
		for (let i = 0; i < 34; i++) {
			const a = Math.random() * 6.283, up = Math.random(), out = Math.sqrt(1 - up * up * .7), s = (i < 14 ? 3.5 : 8.5) * (.6 + Math.random() * .7) * k;
			this.add(PUFF, put(.3, .5), { x: Math.cos(a) * out * s, y: up * s * .95 + 1.2, z: Math.sin(a) * out * s }, { wait: i < 14 ? 0 : Math.random() * .05, life: 1.5 + Math.random() * 1.5, size: .8 * k, grow: (i < 14 ? 3.9 : 2.6) * (.75 + Math.random() * .5) * k, drag: 3.1, rise: 1.5 + Math.random() * 1.1, heat: .72 + Math.random() * .4 });
		}
		// Burning lumps that arc away trailing smoke
		for (let i = 0; i < 3; i++) { const a = i * 2.1 + rnd() * .5, s = 7 + Math.random() * 4, up = 7 + Math.random() * 4; for (let j = 0; j < 16; j++) { const t = j * .045; this.add(PUFF, { x: at.x + Math.cos(a) * s * t * k, y: Math.max(.2, y + up * t - 9 * t * t), z: at.z + Math.sin(a) * s * t * k }, { x: Math.cos(a) * .8, y: .3, z: Math.sin(a) * .8 }, { wait: t, life: .7 + Math.random() * .5, size: .3 * k, grow: (1 - j * .035) * k, drag: 2, rise: .7, heat: .8 - j * .045 }); } }
		for (let i = 0; i < fuel * .9; i++) this.add(FLAME, { x: at.x + rnd() * 1.2 * k, y: .06, z: at.z + rnd() * 1.2 * k }, { x: 0, y: 0, z: 0 }, { wait: .12 + Math.random() * .3, life: fuel * (.45 + Math.random() * .55), size: .8 * k, grow: (1.3 + Math.random() * 1.1) * k });
		for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, s = (4 + Math.random() * 13) * k; this.add(EMBER, put(.3, .5), { x: Math.cos(a) * s, y: 3 + Math.random() * 12 * k, z: Math.sin(a) * s }, { life: .7 + Math.random() ** 2 * 2, size: .035 + Math.random() * .05, grow: .02, drag: .9, weight: 9 + Math.random() * 5 }); }
		this.add(FLASH, { x: at.x, y: y + .8, z: at.z }, { x: 0, y: 0, z: 0 }, { life: .13, size: 5 * k, grow: 9 * k });
	}

	// Light on the street. Fills in { x, y, z } and returns how bright
	light(out) {
		let most = 0;
		for (const s of this.seats) { const t = this.now - s.t; if (t < 0 || t > s.fuel) continue; const burn = Math.min(1, (s.fuel - t) / 2.5), b = 150 * s.k * Math.exp(-t * 6) + 55 * s.k * Math.exp(-t * 1.3) + 14 * burn * (.8 + .2 * Math.sin(t * 17) + .15 * Math.sin(t * 29.7)); if (b > most) { most = b; out.set(s.x, s.y + 1.6 + 1.6 * Math.exp(-t), s.z); } }
		return most;
	}
	update(dt) { this.now += dt; if (this.dirty) { this.dirty = false; for (const a of [this.from, this.go, this.shape, this.more]) a.needsUpdate = true; } }
	clear() { this.go.array.fill(0); this.seats.length = 0; this.dirty = true; this.u.uSeat.value.set(0, -99, 0, -99); }
}
