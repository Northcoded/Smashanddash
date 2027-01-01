// Rain. Thin falling streaks that catch whatever light they pass through, tiny splashes, and rings in the puddles.
import * as THREE from 'three';
import { shared, NOISE, TOGETHER } from '../materials.js';

const BOX = 'vec3(62.,17.,66.)';
export class Rain {
	// light: the uniforms from mist.js, so rain and vapour are lit alike
	constructor(scene, light, { low = false } = {}) {
		this.u = { ...light, shelter: { value: 0 }, rooms: { value: [[18.3, 1.75, 6.3, 7.5], [0, 0, -1, -1], [0, 0, -1, -1], [0, 0, -1, -1]].map((r) => new THREE.Vector4(...r)) }, at: { value: new THREE.Vector3() }, high: { value: 720 }, amount: { value: 0 } };
		const quad = (n, y0) => {
			const g = new THREE.InstancedBufferGeometry();
			g.setAttribute('position', new THREE.Float32BufferAttribute([-1, y0, 0, 1, y0, 0, 1, 1, 0, -1, 1, 0], 3));
			g.setIndex([0, 1, 2, 0, 2, 3]);
			g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => Math.random()), 4));
			g.instanceCount = n;
			return g;
		};
		const lit = `uniform float uTime,uNight,high,amount,shelter;uniform vec3 at,air,sun,flashCol;uniform vec4 flash,tail;uniform vec4 rooms[4];attribute vec4 seed;${NOISE}${TOGETHER}
			float outsideShop(vec3 w){float dry=0.;for(int i=0;i<4;i++){vec2 d=abs(w.xz-rooms[i].xy);dry=max(dry,step(d.x,rooms[i].z)*step(d.y,rooms[i].w));}return 1.-max(shelter,step(w.y,.5))*dry;}
			vec3 catchLight(vec3 w){float d=distance(w,flash.xyz),t=distance(w,tail.xyz);
				return air*1.1+sun*.35+texture2D(uGlow,mapUv(w)).rgb*uNight*exp(-max(w.y,0.)*.12)*3.1+flashCol*flash.w/(1.+d*d*.10)+vec3(1.,.09,.05)*tail.w/(1.+t*t);}`;
		const streaks = new THREE.Mesh(quad(low ? 3000 : 17000, 0), new THREE.ShaderMaterial({
			uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
			vertexShader: `varying vec3 c;varying float a,s;varying vec2 q;${lit}
				void main(){q=position.xy;float fall=8.6+seed.w*2.4;vec3 vel=vec3(2.9,-fall,1.1),box=${BOX},o=vec3(at.x-31.,0.,at.z-33.);
					vec3 p=mod(seed.xyz*box+vel*uTime+vec3(sin(uTime*.31+seed.x*2.)*.5,0.,0.)-o,box)+o;
					// As long as a drop travels while a camera shutter is open
					vec3 along=normalize(vel),e=cameraPosition-p;float dist=length(e),px=2.*dist/(projectionMatrix[1][1]*high);
					vec3 side=normalize(cross(along,e));float real=.0045+.0055*seed.w*seed.w,wide=max(real,px*.95);
					vec3 w=p+side*position.x*wide-along*position.y*(.34+.62*seed.z*seed.z);
					// Gusts thicken and thin it; nothing right in front of the lens
					float gust=mix(.35,1.,smoothstep(.25,.75,n2(p.xz*.07+vec2(uTime*.55,uTime*.2))));
					a=min(.8,real/wide*2.1)*gust*mix(.45,.95,seed.z)*smoothstep(7.,16.,dist)*smoothstep(64.,42.,dist)*amount*outsideShop(p);c=catchLight(p)*1.15+vec3(.055,.068,.095);
					gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
			fragmentShader: 'varying vec3 c;varying float a;varying vec2 q;void main(){gl_FragColor=vec4(c,a*(1.-q.x*q.x)*(1.-abs(q.x))*smoothstep(1.,.2,q.y)*smoothstep(0.,.22,q.y));}',
		}));
		const hits = new THREE.Mesh(quad(low ? 500 : 1700, -1), new THREE.ShaderMaterial({
			uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
			vertexShader: `varying vec3 c;varying float a,t;varying vec2 q;${lit}
				void main(){q=position.xy;float k=uTime*(3.2+seed.w)+seed.z*17.;t=fract(k);vec2 h=fract(seed.xy+floor(k)*vec2(.379,.711)),box=vec2(52.,56.),o=at.xz-box*.5;
					vec2 g=mod(h*box-o,box)+o;float walk=step(9.2,abs(abs(g.x)-38.))*step(9.2,abs(abs(g.y)-52.));vec3 p=vec3(g.x,mix(.03,.18,walk),g.y);
					float r=.02+.055*t;p.y+=.045*sin(t*3.14);vec4 m=viewMatrix*vec4(p,1.);float px=-2.*m.z/(projectionMatrix[1][1]*high);float R2=max(r,px*.8);
					m.xy+=position.xy*vec2(R2,R2*.8);a=min(1.,r/R2)*(1.-t)*.75*amount*outsideShop(p)*smoothstep(52.,34.,-m.z);c=catchLight(p)*1.1+vec3(.08,.09,.11);gl_Position=projectionMatrix*m;}`,
			fragmentShader: 'varying vec3 c;varying float a,t;varying vec2 q;void main(){float r=length(q),crown=smoothstep(.35,.0,abs(r-.62))*step(-.25,q.y)+smoothstep(.5,0.,r)*(1.-t);gl_FragColor=vec4(c,a*min(1.,crown));}',
		}));
		this.parts = [streaks, hits];
		for (const m of this.parts) { m.frustumCulled = false; m.layers.set(1); m.renderOrder = 6; scene.add(m); }
	}

	// The shops that aren't Quick Stop: nobody wants a wet carpet
	cover(sites) {
		sites.forEach((s, i) => { const a = s.at(-8, .3), b = s.at(8, 15.6); this.u.rooms.value[i + 1].set((a.x + b.x) / 2, (a.z + b.z) / 2, Math.abs(a.x - b.x) / 2, Math.abs(a.z - b.z) / 2); });
	}
	update(focus, height, raining) {
		this.u.at.value.copy(focus); this.u.high.value = height; this.u.amount.value = raining ? 1 : 0;
		for (const m of this.parts) m.visible = raining;
	}
}
