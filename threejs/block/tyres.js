// Rubber on the road: unbroken strips under each wheel, worn at the edges, ribbed like tread, darker the harder it slides.
// On a wet street the tyres squeegee the water off instead, leaving a duller trail that fills back in.
import * as THREE from 'three';
import { shared, NOISE } from '../materials.js';

// Ragged edges, a dark centre and thin dragged lines. No time or rain fade.
const RED = `uniform float uTime,uNight; varying vec4 i;${NOISE}
void main(){
	float grain=n2(vec2(i.x*11.,i.y*2.7));
	float brush=n2(vec2(i.x*19.+grain*.65,i.y*1.4));
	float body=n2(vec2(i.x*2.5,i.y*1.8));
	float edge=abs(i.x)+.34*(grain-.5)+.29*(brush-.5);
	float cover=1.-smoothstep(.56,1.,edge+.22*(.5-body));
	cover*=smoothstep(.02,.27,brush*.55+body*.45+i.z*.2);
	cover+=.14*smoothstep(.8,.96,grain);
	vec3 ink=mix(vec3(.28,.002,.006),vec3(1.12,.018,.012),brush*.25+body*.75);
	gl_FragColor=vec4(ink*(1.+.45*uNight),cover*i.z*(.68+.32*grain));
}`;
export class TyreMarks {
	constructor(scene, red = false) {
		const LENGTH = this.capacity = red ? 2048 : 7200;
		this.red = red;
		const g = this.geo = new THREE.BufferGeometry(), idx = new Uint32Array(LENGTH * 6);
		this.pos = new THREE.BufferAttribute(new Float32Array(LENGTH * 12), 3).setUsage(THREE.DynamicDrawUsage);
		this.info = new THREE.BufferAttribute(new Float32Array(LENGTH * 16), 4).setUsage(THREE.DynamicDrawUsage);   // across, along, strength, when
		for (let i = 0; i < LENGTH; i++) idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
		g.setAttribute('position', this.pos); g.setAttribute('info', this.info); g.setIndex(new THREE.BufferAttribute(idx, 1));
		g.setDrawRange(0, 0);
		const m = this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
			uniforms: shared, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, side: THREE.DoubleSide,
			vertexShader: 'attribute vec4 info;varying vec4 i;varying vec2 g;varying float far;void main(){i=info;g=position.xz;vec4 p=modelViewMatrix*vec4(position,1.);far=-p.z;gl_Position=projectionMatrix*p;}',
			fragmentShader: red ? RED : `uniform float uTime,uNight,uWet;varying vec4 i;varying vec2 g;varying float far;${NOISE}
				void main(){
					float edge=smoothstep(1.,.72,abs(i.x)),fine=smoothstep(45.,15.,far);
					float ribs=mix(.82,.6+.4*smoothstep(.18,.42,abs(fract(i.x*2.5)-.5)),fine);
					float grit=mix(.8,.5+.6*n2(vec2(i.x*3.,i.y*9.)+7.),fine)*mix(.75,1.1,n2(vec2(i.x*1.3,i.y*1.1)));
					float age=uTime-i.w,stay=1.-smoothstep(mix(70.,5.,uWet),mix(100.,14.,uWet),age);
					float a=edge*ribs*grit*i.z*stay*mix(.92,.62,uWet);
					gl_FragColor=vec4(vec3(.004),a);}`,
		}));
		m.frustumCulled = false; m.renderOrder = red ? .9 : .8;
		if (red) {
			m.name = 'Road streaks';
			m.layers.set(1);
			m.material.forceSinglePass = true;
		}
		scene.add(m);
		this.n = 0; this.wheels = new Map();
	}

	// Called every step for every wheel that might mark. id: which wheel. strength: 0 to 1
	wheel(id, x, z, strength, y = .012, halfWidth) {
		const w = this.wheels.get(id);
		if (strength < .04) { if (w) this.wheels.delete(id); return; }
		if (!w) { this.wheels.set(id, { x, z, along: this.red ? this.n % 50 : Math.random() * 50, s: 0, l: null }); return; }
		const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz);
		if (d < .1) return;
		if (d > 3) { this.wheels.delete(id); return; }
		const width = halfWidth ?? (this.red ? .16 + .21*strength : .115);
		const nx = -dz / d * width, nz = dx / d * width, now = [x + nx, y, z + nz, x - nx, y, z - nz], was = w.l ?? [w.x + nx, y, w.z + nz, w.x - nx, y, w.z - nz];
		const s = w.s + (strength - w.s) * (this.red ? .85 : .35), k = this.n % this.capacity, t = shared.uTime.value;
		this.pos.array.set([...was, ...now], k * 12);
		this.info.array.set([-1, w.along, w.s, t, 1, w.along, w.s, t, -1, w.along + d, s, t, 1, w.along + d, s, t], k * 16);
		this.pos.addUpdateRange(k * 12, 12); this.info.addUpdateRange(k * 16, 16);
		this.pos.needsUpdate = this.info.needsUpdate = true;
		this.n++; this.geo.setDrawRange(0, Math.min(this.n, this.capacity) * 6);
		Object.assign(w, { x, z, along: w.along + d, s, l: now });
	}

	clear() { this.n = 0; this.wheels.clear(); this.geo.setDrawRange(0, 0); }
}
