// Rain. Thin falling streaks that catch whatever light they pass through, tiny splashes, and rings in the puddles.
import * as THREE from 'three';
import { shared, NOISE, TOGETHER } from '../materials.js';

const BOX = 'vec3(62.,17.,66.)';
export class Rain {
	// light: the uniforms from mist.js, so rain and vapour are lit alike
	constructor(scene, light, { low = false } = {}) {
		this.u = { ...light, at: { value: new THREE.Vector3() }, high: { value: 720 }, amount: { value: 0 } };
		const quad = (n, y0) => {
			const g = new THREE.InstancedBufferGeometry();
			g.setAttribute('position', new THREE.Float32BufferAttribute([-1, y0, 0, 1, y0, 0, 1, 1, 0, -1, 1, 0], 3));
			g.setIndex([0, 1, 2, 0, 2, 3]);
			g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => Math.random()), 4));
			g.instanceCount = n;
			return g;
		};
		const lit = `uniform float uTime,uNight,high,amount;uniform vec3 at,air,sun,flashCol;uniform vec4 flash,tail;attribute vec4 seed;${NOISE}${TOGETHER}
			vec3 catchLight(vec3 w){float d=distance(w,flash.xyz),t=distance(w,tail.xyz);
				return air*1.5+sun*.4+texture2D(uGlow,mapUv(w)).rgb*uNight*exp(-max(w.y,0.)*.14)*1.9+flashCol*flash.w/(1.+d*d*.10)+vec3(1.,.09,.05)*tail.w/(1.+t*t);}`;
		const streaks = new THREE.Mesh(quad(low ? 3000 : 9000, 0), new THREE.ShaderMaterial({
			uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
			vertexShader: `varying vec3 c;varying float a,s;varying vec2 q;${lit}
				void main(){q=position.xy;float fall=8.2+seed.w*2.2;vec3 vel=vec3(1.5,-fall,.5),box=${BOX},o=vec3(at.x-31.,0.,at.z-33.);
					vec3 p=mod(seed.xyz*box+vel*uTime+vec3(sin(uTime*.31+seed.x*2.)*.5,0.,0.)-o,box)+o;
					// As long as a drop travels while a camera shutter is open
					vec3 along=normalize(vel),e=cameraPosition-p;float dist=length(e),px=2.*dist/(projectionMatrix[1][1]*high);
					vec3 side=normalize(cross(along,e));float real=.006+.006*seed.w*seed.w,wide=max(real,px*.7);
					vec3 w=p+side*position.x*wide-along*position.y*(.42+.38*seed.z);
					// Gusts thicken and thin it; nothing right in front of the lens
					float gust=mix(.35,1.,smoothstep(.25,.75,n2(p.xz*.07+vec2(uTime*.55,uTime*.2))));
					a=min(1.,real/wide*1.9)*gust*mix(.55,1.,seed.z)*smoothstep(6.,13.,dist)*smoothstep(62.,40.,dist)*amount;c=catchLight(p)*1.15+vec3(.085,.10,.13);
					gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
			fragmentShader: 'varying vec3 c;varying float a;varying vec2 q;void main(){gl_FragColor=vec4(c,a*(1.-abs(q.x))*smoothstep(1.,.25,q.y)*smoothstep(0.,.12,q.y));}',
		}));
		const hits = new THREE.Mesh(quad(low ? 500 : 1700, -1), new THREE.ShaderMaterial({
			uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
			vertexShader: `varying vec3 c;varying float a,t;varying vec2 q;${lit}
				void main(){q=position.xy;float k=uTime*(3.2+seed.w)+seed.z*17.;t=fract(k);vec2 h=fract(seed.xy+floor(k)*vec2(.379,.711)),box=vec2(52.,56.),o=at.xz-box*.5;
					vec2 g=mod(h*box-o,box)+o;float walk=step(9.2,abs(abs(g.x)-38.))*step(9.2,abs(abs(g.y)-52.));vec3 p=vec3(g.x,mix(.03,.18,walk),g.y);
					float r=.02+.055*t;p.y+=.045*sin(t*3.14);vec4 m=viewMatrix*vec4(p,1.);float px=-2.*m.z/(projectionMatrix[1][1]*high);float R2=max(r,px*.8);
					m.xy+=position.xy*vec2(R2,R2*.8);a=min(1.,r/R2)*(1.-t)*.75*amount*smoothstep(52.,34.,-m.z);c=catchLight(p)*1.1+vec3(.08,.09,.11);gl_Position=projectionMatrix*m;}`,
			fragmentShader: 'varying vec3 c;varying float a,t;varying vec2 q;void main(){float r=length(q),crown=smoothstep(.35,.0,abs(r-.62))*step(-.25,q.y)+smoothstep(.5,0.,r)*(1.-t);gl_FragColor=vec4(c,a*min(1.,crown));}',
		}));
		this.parts = [streaks, hits];
		for (const m of this.parts) { m.frustumCulled = false; m.layers.set(1); m.renderOrder = 6; scene.add(m); }
	}

	// Rings spreading in the puddles, bending what's mirrored in them
	ripple(mirror) {
		const m = mirror.material;
		m.uniforms.rt = shared.uTime; m.uniforms.rain = this.u.amount;
		m.fragmentShader = m.fragmentShader.replace('void main(){', `uniform float rt,rain;
			vec3 rings(vec2 g){vec3 o=vec3(0.);for(int k=0;k<2;k++){float K=float(k);vec2 G=g*(2.6+K*1.5)+K*7.3,c=floor(G),f=fract(G)-.5;float T=rt*1.3+h(c+K*3.)*9.,ph=fract(T);
				vec2 d=f-(vec2(h(c+floor(T)*1.7),h(c+9.1+floor(T)*1.3))-.5)*.45;float r=length(d),w=r-ph*.30,on=smoothstep(.05,0.,abs(w))*(1.-ph)*step(.35,h(c+4.+floor(T)));o+=vec3(d/max(r,.01)*sin(w*70.)*on,on);}return o;}
			void main(){`).replace('vec2 q=u.xy/u.w;', 'vec3 rg=rings(g)*rain*smoothstep(46.,24.,far);vec2 q=u.xy/u.w+rg.xy*.012;').replace('gl_FragColor=vec4(c/w*strength', 'gl_FragColor=vec4((c/w*(1.+rg.z*.9)+vec3(.02,.025,.035)*rg.z)*strength');
	}

	update(focus, height, raining) {
		this.u.at.value.copy(focus); this.u.high.value = height; this.u.amount.value = raining ? 1 : 0;
		for (const m of this.parts) m.visible = raining;
	}
}
