// Soft lit vapour: tyre smoke, road spray and steam. Each puff takes the colour of the lights around it.
import * as THREE from 'three';
import { shared, NOISE, TOGETHER } from '../materials.js';

const COUNT = 900;
export class Mist {
	constructor(scene) {
		const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
		g.instanceCount = COUNT;
		const attr = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
		this.at = attr('at', 4); this.look = attr('look', 4);   // place and size; brightness, opacity, spin, seed
		this.u = { ...shared, air: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, flash: { value: new THREE.Vector4() }, flashCol: { value: new THREE.Color() }, tail: { value: new THREE.Vector4() } };
		this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
			uniforms: this.u, transparent: true, depthWrite: false,
			vertexShader: `attribute vec4 at,look;uniform float uTime,uNight;uniform vec3 air,sun,flashCol;uniform vec4 flash,tail;varying vec2 q;varying vec3 c;varying float a,s,low,big;${NOISE}${TOGETHER}
				void main(){q=uv*2.-1.;float k=cos(look.z),j=sin(look.z);vec2 p=mat2(k,j,-j,k)*position.xy*at.w;vec4 m=viewMatrix*vec4(at.xyz,1.);m.xy+=p;big=at.w;low=at.y+p.x*viewMatrix[1][0]+p.y*viewMatrix[1][1];gl_Position=projectionMatrix*m;a=look.y;s=look.w;
					vec3 w=at.xyz;float d=distance(w,flash.xyz),t=distance(w,tail.xyz);
					c=(air+sun*.35+spill(vec3(w.x,.4,w.z))*1.5+flashCol*flash.w/(1.+d*d*.12)+vec3(1.,.09,.05)*tail.w/(1.+t*t*1.4))*look.x;
					c=mix(vec3(dot(c,vec3(.3,.5,.2))*1.15),c,.52);}   // smoke is grey: it takes a tint from the light, not a dye`,
			// Billows: ragged at the edge, paler where the light comes in and darker behind, and never cut off flat by the road
			fragmentShader: `uniform float uTime,uNight;varying vec2 q;varying vec3 c;varying float a,s,low,big;${NOISE}
				float puff(vec2 p){float r=length(p);return smoothstep(1.,.12,r+(n2(p*1.7+s*40.)*.55+n2(p*3.8+s*70.-uTime*.15)*.30+n2(p*8.+s*19.)*.15-.5)*.85);}
				void main(){float d=puff(q)*smoothstep(-.02,.05+.16*big,low);if(d*a<.004)discard;float behind=puff(q*1.05+vec2(-.20,-.30));
				gl_FragColor=vec4(c*mix(.70,1.22,clamp(.5+(d-behind)*.9+q.y*.25,0.,1.)),d*a);
				#include <tonemapping_fragment>
				}`,
		}));
		this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.layers.set(1);
		scene.add(this.mesh);
		this.list = Array.from({ length: COUNT }, () => ({ age: 1, life: 1 })); this.next = 0;
	}

	puff(p, v, { size = .5, grow = 1.5, life = 1, alpha = .4, bright = 1, drag = 1.6 } = {}) {
		const o = this.list[this.next]; this.next = (this.next + 1) % COUNT;
		Object.assign(o, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, size, grow, life, alpha, bright, drag, age: 0, spin: Math.random() * 6, turn: (Math.random() - .5) * 1.2, seed: Math.random() });
	}

	// t: the current look. siren and tail: [position, strength, colour]
	update(dt, t, siren, tail) {
		this.u.air.value.setHex(t.skyLight).multiplyScalar(.10 + .11 * t.fill * (1 - t.night * .75));
		this.u.sun.value.setHex(t.sun).multiplyScalar(t.sunIntensity * .11 * (1 - t.night * .8));
		this.u.flash.value.set(siren[0].x, siren[0].y, siren[0].z, siren[1]); this.u.flashCol.value.copy(siren[2]);
		this.u.tail.value.set(tail[0].x, tail[0].y, tail[0].z, tail[1]);
		this.list.forEach((o, i) => {
			o.age += dt;
			const u = o.age / o.life;
			if (u >= 1 || !o.size) { this.at.setW(i, 0); this.look.setY(i, 0); return; }
			const k = Math.exp(-o.drag * dt); o.vx *= k; o.vz *= k; o.vy *= k;
			o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.spin += o.turn * dt;
			this.at.setXYZW(i, o.x, o.y, o.z, o.size + o.grow * (1 - (1 - u) ** 2));
			this.look.setXYZW(i, o.bright, o.alpha * Math.min(1, u * 9) * (1 - u) ** 1.4, o.spin, o.seed);
		});
		this.at.needsUpdate = this.look.needsUpdate = true;
	}
	clear() { for (const o of this.list) o.age = o.life; }
}
