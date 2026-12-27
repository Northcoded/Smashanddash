import * as THREE from 'three';
import { shared, NOISE } from '../materials.js';
import { TyreMarks } from './tyres.js';

// One reusable sheet of decals. Local +Y points down the slide. A heavy
// landing leaves a scalloped puddle with a fan of little flying drops.
const LIMIT = 256;
const fragmentShader = `
uniform float uNight,uTime;
varying vec2 p;
varying float seed;
${NOISE}
void main(){
	vec2 q = p + vec2(0.,.16);
	float r = length(q);
	float angle = atan(q.y,q.x+.00001);
	float lobes = .045*sin(7.*angle+seed)+.029*sin(11.*angle-seed);
	float spurs = pow(.5+.5*sin(13.*angle+seed+sin(5.*angle)),6.);
	float d = r-.37-lobes-spurs*(.08+.12*n2(q*4.+seed));
	// One tilted droplet per grid cell, with most of the spray up front.
	vec2 grid = (q+seed)*vec2(5.,4.);
	vec2 cell = floor(grid);
	vec2 drop = fract(grid)-.5;
	float roll = h2(cell);
	drop -= (vec2(h2(cell+3.),h2(cell+8.))-.5)*.39;
	drop.x += drop.y*q.x*.45;
	float size = .055+.21*pow(h2(cell+13.),3.);
	float spot = (length(drop)-size)*.2;
	if (roll < .24+.22*q.y && length((cell+.5)/vec2(5.,4.)-seed-vec2(0.,.16)) < .88) d=min(d,spot);
	float aa = clamp(fwidth(d),.003,.045);
	float cover = 1.-smoothstep(-aa,aa,d);
	float rim = smoothstep(-.045,-.005,d);
	float shine = (1.-smoothstep(.0,.018,abs(d+.062)))*smoothstep(.05,.3,-q.x+q.y);
	vec3 red = mix(vec3(.62,.004,.01),vec3(.16,.001,.005),rim);
	red += vec3(.55,.065,.035)*shine;
	red += vec3(.16,.002,.001)*(1.-smoothstep(.0,.37,r));
	red += vec3(.65,.19,.12)*(1.-smoothstep(.04,.06,length((q+vec2(.19,-.13))*vec2(.75,2.))));
	gl_FragColor = vec4(red*(1.+uNight*.55),cover*.98);
}`;

export class Blood extends TyreMarks {
	constructor(scene) {
		super(scene,true);
		const material = new THREE.ShaderMaterial({
			uniforms: shared, transparent:true, depthWrite:false,
			vertexShader:`varying vec2 p; varying float seed;
				void main(){
					p=position.xy;
					seed=mod(abs(instanceMatrix[3].x*7.+instanceMatrix[3].z*11.),83.);
					gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
				}`,
			fragmentShader
		});
		const mesh = this.splats = new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2),material,LIMIT);
		mesh.count = 0;
		mesh.name = 'Impact splats';
		mesh.layers.set(1);
		mesh.frustumCulled = false;
		mesh.renderOrder = .95;
		scene.add(mesh);
		this.stamp = new THREE.Object3D();
		this.next = 0;
		this.tracks = new Map();
	}
	slide(person) {
		const { doll:d, pos } = person;
		if (d.grip || !d.roadContact) {
			this.wheels.delete(person);
			return;
		}
		const vx = (d.v[24]+d.v[27])*.5, vz = (d.v[26]+d.v[29])*.5;
		const speed = Math.hypot(vx,vz);
		if (d.lastFloor !== pos.y) this.wheels.delete(person);
		d.lastFloor = pos.y;
		this.wheel(person,pos.x,pos.z,Math.min(1,speed/4.5),pos.y+.037);
		if (d.thud < 2.5 || d.age < (d.nextSplat ?? 0)) return;
		d.nextSplat = d.age+.18;
		this.splat(pos,vx,vz,d.thud);
	}
	splat(pos,vx,vz,force,floor=pos.y) {
		const speed = Math.hypot(vx,vz);
		const size = Math.min(1.7,.78+force*.075);
		const o = this.stamp;
		o.position.set(pos.x,floor+.041,pos.z);
		o.rotation.set(-Math.PI/2,Math.atan2(-vx,-vz),0,'YXZ');
		o.scale.set(size,size*(1+Math.min(.85,speed*.05)),1);
		o.updateMatrix();
		this.splats.setMatrixAt(this.next++ % LIMIT,o.matrix);
		this.splats.count = Math.min(this.next,LIMIT);
		this.splats.instanceMatrix.needsUpdate = true;
	}
	// Each tyre carries a little colour away. Measure by distance so
	// stopping at a light doesn't dry it out or spend the strip budget.
	roll(id,x,z,walk) {
		if (!this.next) return;
		let track = this.tracks.get(id);
		if (!track) {
			track = {x,z,left:0};
			this.tracks.set(id,track);
		}
		const distance = Math.hypot(x-track.x,z-track.z);
		track.x=x; track.z=z;
		if (distance>3 || walk) {
			track.left=0;
			this.wheels.delete(id);
			return;
		}
		track.left = Math.max(0,track.left-distance);
		const data = this.splats.instanceMatrix.array;
		for (let i=0;i<this.splats.count*16;i+=16) {
			const dx=x-data[i+12], dz=z-data[i+14];
			if (data[i+13]<.1 && dx*dx+dz*dz < .32*(data[i]**2+data[i+2]**2)) {
				track.left=5;
				break;
			}
		}
		if (track.left || this.wheels.has(id)) this.wheel(id,x,z,track.left*.16,.038,.115);
	}
	clear() {
		super.clear();
		this.tracks.clear();
		this.next = this.splats.count = 0;
	}
}
