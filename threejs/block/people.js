// People on the street. Three body types, each one mesh, animated on the graphics card and drawn in one go.
// They walk, jump clear of cars, and tumble if they're not quick enough. They always get back up.
import * as THREE from 'three';
import { shared } from '../materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Colour slots
const TOP = 0, LEGS = 1, SKIN = 2, HAIR = 3, SHOE = 4, INNER = 5, WHITE = 6, DARK = 7, LIP = 8, BROLLY = 9;
// Moving parts: 0 still, 1/2 legs, 3/4 shins, 5/6 arms, 7/8 forearms
const V = (x, y) => new THREE.Vector2(x, y);

function piece(geo, slot, limb = 0) {
	const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count;
	g.deleteAttribute('uv');
	g.setAttribute('part', new THREE.Float32BufferAttribute(new Array(n).fill([slot, limb]).flat(), 2));
	return g;
}
const lathe = (pts, sx, sz, seg = 10) => new THREE.LatheGeometry(pts.map(([r, y]) => V(r, y)), seg).scale(sx, 1, sz);
const tube = (r0, r1, y0, y1, x, z = 0) => {
	const h = y0 - y1, pts = [[0.001, y1 - r1 * 0.6], [r1 * 0.75, y1 - r1 * 0.35], [r1, y1], [(r0 + r1) / 2 * 1.04, y1 + h * 0.5], [r0, y0], [r0 * 0.75, y0 + r0 * 0.4], [0.001, y0 + r0 * 0.6]];
	return lathe(pts, 1, 1, 7).translate(x, 0, z);
};

function body(kind) {
	const p = [], coat = kind === 'coat', hood = kind === 'hoodie', sh = coat ? 0.195 : 0.225;
	// torso: hips, waist, chest, sloped shoulders
	p.push(piece(lathe(coat
		? [[0.25, 0.62], [0.235, 0.7], [0.2, 0.95], [0.165, 1.12], [0.2, 1.3], [0.2, 1.4], [0.13, 1.49], [0.06, 1.52]]
		: [[0.001, 0.86], [0.185, 0.87], [0.195, 0.95], [0.185, 1.08], [0.215, 1.28], [0.215, 1.4], [0.13, 1.495], [0.06, 1.52]], 1, 0.66), TOP));
	// lapels, belt or a loose hem, so there's something to catch the wind
	for (const s of [-1, 1]) p.push(piece(new THREE.BoxGeometry(0.05, 0.27, 0.014).rotateZ(s * 0.2).rotateX(0.05).translate(s * 0.066, 1.35, 0.146), TOP));
	if (!coat) p.push(piece(new THREE.CylinderGeometry(0.187, 0.187, 0.035, 14, 1, true).scale(1, 1, 0.7).translate(0, 0.9, 0), DARK), piece(lathe([[0.215, 0.80], [0.212, 0.9], [0.2, 1.0]], 1, 0.7), TOP));
	if (!coat) p.push(piece(lathe([[0.001, 0.8], [0.15, 0.82], [0.178, 0.9]], 1, 0.7), LEGS));
	// shirt and lapels at the front, collar or hood behind
	p.push(piece(new THREE.BoxGeometry(0.085, 0.3, 0.02).rotateX(0.05).translate(0, 1.33, 0.137), INNER));
	if (hood) p.push(piece(new THREE.SphereGeometry(0.13, 10, 7).scale(1.1, 0.7, 0.8).translate(0, 1.5, -0.1), TOP));
	else p.push(piece(new THREE.TorusGeometry(0.085, 0.03, 5, 12).rotateX(Math.PI / 2 - 0.2).translate(0, 1.505, 0), TOP));
	// neck, head, jaw, nose, ears
	p.push(piece(new THREE.CylinderGeometry(0.055, 0.062, 0.12, 9).translate(0, 1.56, 0), SKIN));
	p.push(piece(lathe([[0.001, 1.585], [0.045, 1.592], [0.072, 1.625], [0.09, 1.69], [0.096, 1.75], [0.085, 1.81], [0.05, 1.845], [0.001, 1.855]], 0.88, 1.06), SKIN));
	p.push(piece(new THREE.ConeGeometry(0.016, 0.045, 4).rotateX(-0.35).translate(0, 1.715, 0.108), SKIN));
	for (const s of [-1, 1]) p.push(piece(new THREE.SphereGeometry(0.02, 6, 5).scale(0.5, 1.2, 1).translate(s * 0.085, 1.72, 0), SKIN));
	// face: eyes, brows, lips, chin
	for (const s of [-1, 1]) {
		p.push(piece(new THREE.SphereGeometry(0.0155, 8, 6).scale(1.25, 0.8, 0.6).translate(s * 0.034, 1.742, 0.0905), WHITE));
		p.push(piece(new THREE.SphereGeometry(0.0085, 7, 5).translate(s * 0.034, 1.742, 0.0965), DARK));
		p.push(piece(new THREE.BoxGeometry(0.036, 0.008, 0.012).rotateZ(-s * 0.12).translate(s * 0.036, 1.768, 0.0925), HAIR));
	}
	p.push(piece(new THREE.SphereGeometry(0.022, 8, 5).scale(1.15, 0.34, 0.5).translate(0, 1.662, 0.082), LIP));
	p.push(piece(new THREE.SphereGeometry(0.036, 8, 6).scale(1, 0.62, 0.7).translate(0, 1.622, 0.058), SKIN));
	// hair, or a cap
	const cap = lathe([[0.1, 1.755], [0.106, 1.79], [0.092, 1.842], [0.05, 1.876], [0.001, 1.885]], 0.92, 1.1).translate(0, 0, -0.012);
	p.push(piece(cap, HAIR));
	if (hood) p.push(piece(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 12, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.25).translate(0, 1.775, 0.075), HAIR));
	else p.push(piece(new THREE.SphereGeometry(0.1, 10, 8).scale(0.92, coat ? 1.6 : 0.95, 0.6).translate(0, coat ? 1.66 : 1.735, -0.062), HAIR));
	// umbrella: only opened by some people, and only in the rain
	const top = [], under = [];
	for (let i = 0; i < 7; i++) { const a = i / 6 * 1.25, r = 0.002 + Math.sin(a) * 0.62, y = 2.24 - (1 - Math.cos(a)) * 0.34; top.push([r, y]); under.push([r, y - 0.012]); }
	p.push(piece(lathe([...under, ...top.reverse()], 1, 1, 8).translate(-0.1, 0, 0.14), BROLLY));
	p.push(piece(new THREE.CylinderGeometry(0.009, 0.009, 1.0, 5).rotateX(-0.2).rotateZ(-0.12).translate(-0.18, 1.76, 0.25), BROLLY));
	for (const s of [-1, 1]) {
		const k = s < 0 ? 0 : 1;
		p.push(piece(tube(0.088, 0.062, 0.86, 0.49, s * 0.092), LEGS, 1 + k));
		p.push(piece(tube(0.062, 0.05, 0.48, 0.1, s * 0.092), coat ? SKIN : LEGS, 3 + k));
		p.push(piece(new THREE.SphereGeometry(0.06, 9, 6).scale(0.8, 0.72, 1.75).translate(s * 0.092, 0.045, 0.045), SHOE, 3 + k));
		p.push(piece(tube(0.062, 0.05, 1.4, 1.14, s * (sh + 0.03)), TOP, 5 + k));
		p.push(piece(tube(0.05, 0.036, 1.13, 0.9, s * (sh + 0.035)), TOP, 7 + k));
		p.push(piece(new THREE.SphereGeometry(0.042, 8, 6).scale(0.65, 1.25, 0.95).translate(s * (sh + 0.035), 0.835, 0.012), SKIN, 7 + k));
	}
	return mergeGeometries(p);
}

const PALETTE = {
	top: [0x2f3d4f, 0x5b2c26, 0x33402f, 0x8a7a5e, 0x1f2126, 0x6d6f73, 0x7a4a2a, 0x3d2f45, 0xa8a294, 0x274a4e],
	legs: [0x26303f, 0x1c1d21, 0x4a4437, 0x33424f, 0x5a5044],
	skin: [0xd9a583, 0xb27a52, 0x7c4c32, 0x4a2c1e, 0xe2b697], hair: [0x17120f, 0x3a2416, 0x6b4a2a, 0x8d8a86, 0x24180f, 0x5c1f16],
	shoe: [0x15130f, 0x3b2a1e, 0xb9b5ac], inner: [0xd8d4ca, 0x8c2f26, 0x3b4a5e, 0x1a1a1c],
};
const GRAVITY = 14;

export class People {
	// routes: rectangles of pavement to walk round, [x0, z0, x1, z1]
	constructor(scene, routes, count, y = 0.15) {
		this.list = [];
		this.groups = ['jacket', 'coat', 'hoodie'].map((kind) => {
			const n = Math.ceil(count / 3), geo = body(kind);
			const attr = (name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); geo.setAttribute(name, a); return a; };
			const slots = ['cTop', 'cLegs', 'cSkin', 'cHair', 'cShoe', 'cInner'].map((s) => attr(s, 3)), gait = attr('gait', 3), life = attr('life', 4);
			gait.setUsage(THREE.DynamicDrawUsage);
			const mat = new THREE.MeshStandardMaterial({ roughness: 0.82 });
			const move = `
				uniform float uTime,uWet;attribute vec4 life;attribute vec2 part;attribute vec3 gait;attribute vec3 cTop;attribute vec3 cLegs;attribute vec3 cSkin;attribute vec3 cHair;attribute vec3 cShoe;attribute vec3 cInner;varying vec3 vC;varying float vY;varying vec3 vP;varying float vSlot;varying float vWho;
				vec3 bend(vec3 p,float y,float a){float c=cos(a),s=sin(a);p.y-=y;return vec3(p.x,p.y*c-p.z*s+y,p.y*s+p.z*c);}
				// gait: x is where in the stride, y how big the stride is, z how much the limbs flail
				// Everything above the hips: a counter-twist and dip with each step, a slouch, and a head that looks about
				vec3 upper(vec3 p){float k=gait.y,calm=1.-min(1.,gait.z),up=smoothstep(.82,1.08,p.y);
					float hd=smoothstep(1.52,1.6,p.y)*step(p.y,1.95)*step(part.x,8.5)*calm,busy=step(.5,life.x)*step(life.x,1.5)*step(k,.4);
					float look=(sin(uTime*.45+life.w*9.)+sin(uTime*.27+life.w*23.))*.42*hd*(1.-busy)*(1.-.5*min(1.,k)),nod=(busy*.45+life.y*.12)*hd;
					if(hd>0.){float c=cos(look),s=sin(look);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);p=bend(p,1.56,nod);}
					float t=sin(gait.x)*.13*min(k,1.2)*up+sin(uTime*.6+life.w*7.)*.05*(1.-min(1.,k))*up,c=cos(t),s=sin(t);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);
					p=bend(p,.92,(life.y*.11+.05*k)*up*calm);p.x+=sin(gait.x)*.018*k*up+sin(uTime*.5+life.w*5.)*.02*(1.-min(1.,k))*up;p.y+=(abs(cos(gait.x))-.6)*.035*min(k,1.3)+sin(uTime*1.7+life.w*6.)*.004*up;return p;}
				vec3 pose(vec3 p){float L=part.y,sd=mod(L,2.)<.5?1.:-1.;if(part.x>8.5){if(life.x<2.5||uWet<.4||gait.z>.15)return vec3(0.,1.2,0.);return upper(p);}if(L<.5){float h=smoothstep(1.02,.62,p.y)*step(part.x,.5);p.x*=1.+h*.10*(1.+gait.y);p.z=p.z*(1.+h*.16*(1.+gait.y))+h*(sin(gait.x*2.+p.x*9.)*.035*gait.y-.05*gait.y+.12*gait.z*sin(gait.x*3.+p.x*7.));return upper(p);}float w=gait.x+(sd>0.?3.1416:0.),k=gait.y,f=gait.z;
					if(L<4.5){float hip=sin(w)*.55*k+f*sin(gait.x*1.7+sd)*.9;if(L>2.5)p=bend(p,.48,(max(0.,sin(w-1.9))*.95+.06)*k+f*.8);return bend(p,.86,-hip);}
					float arm=-sin(w)*.5*k*life.z+f*(1.8+sin(gait.x*2.3+sd*2.)),fore=.28+.35*k*life.z+f*.5,still=1.-min(1.,f*3.);
						float phone=step(.5,life.x)*step(life.x,1.5)*step(k,.4)*step(sd,0.),pocket=step(1.5,life.x)*step(life.x,2.5)*step(k,1.2),hold=step(2.5,life.x)*step(.4,uWet)*step(0.,-sd);
						arm=mix(arm,.5,phone*still);fore=mix(fore,1.85,phone*still);arm=mix(arm,-.12,pocket*still);fore=mix(fore,.62,pocket*still);arm=mix(arm,.42,hold*still);fore=mix(fore,1.75,hold*still);
						if(L>6.5)p=bend(p,1.13,-fore);p=bend(p,1.4,-arm);return upper(p);}
`;
			const patch = (m, color) => {
				m.onBeforeCompile = (s) => {
					s.uniforms.uTime = shared.uTime; s.uniforms.uWet = shared.uWet;
					s.vertexShader = move + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{vec3 q=pose(position+objectNormal*.01)-pose(position);objectNormal=normalize(q);}')
						.replace('#include <begin_vertex>', 'vec3 transformed=pose(position);vY=position.y;vC=part.x<.5?cTop:part.x<1.5?cLegs:part.x<2.5?cSkin:part.x<3.5?cHair:part.x<4.5?cShoe:part.x<5.5?cInner:part.x<6.5?vec3(.82):part.x<7.5?vec3(.02):part.x<8.5?cSkin*vec3(.72,.42,.40):life.w<.5?vec3(.016,.017,.022):life.w<.68?vec3(.30,.025,.02):life.w<.84?vec3(.03,.07,.16):vec3(.42,.30,.08);vP=position;vSlot=part.x;vWho=cTop.r*91.+cTop.g*57.+cHair.b*400.+gait.z*0.;');
					if (color) s.fragmentShader = 'varying vec3 vC;varying float vY;varying vec3 vP;varying float vSlot;varying float vWho;\n' + s.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb*=vC*mix(.72,1.08,smoothstep(.1,1.5,vY));
						// Cloth: some stripes, some checks, and creases that gather at the joints
						float w=fract(sin(floor(vWho*3.))*437.5),fold=0.;
						if(vSlot<1.5){if(vSlot<.5&&w<.22)diffuseColor.rgb*=mix(1.,.55,step(.5,fract(vP.y*17.)));else if(vSlot<.5&&w<.44)diffuseColor.rgb*=(.62+.38*step(.35,fract(vP.y*13.)))*(.66+.34*step(.35,fract((vP.x+vP.z)*13.)));
							fold=sin(vP.y*62.+sin(vP.x*31.+vP.z*23.)*2.6)*exp(-pow((vP.y-1.12)*7.,2.))+sin(vP.y*70.+vP.x*40.)*exp(-pow((vP.y-.5)*8.,2.))+.5*sin((vP.x+vP.z)*48.+vP.y*9.)*smoothstep(1.05,.75,vP.y);diffuseColor.rgb*=1.+fold*.13;}
						else if(vSlot>1.5&&vSlot<2.5)diffuseColor.rgb*=vec3(1.)-vec3(.0,.16,.14)*smoothstep(.03,.0,abs(length(vec2(abs(vP.x)-.052,vP.y-1.70))-.006))*step(.05,vP.z);`);
				};
				m.customProgramCacheKey = () => `person${color}`;
				return m;
			};
			const mesh = new THREE.InstancedMesh(geo, patch(mat, true), n);
			mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false);
			mesh.castShadow = mesh.receiveShadow = true;
			mesh.frustumCulled = false;
			scene.add(mesh);
			for (let i = 0; i < n; i++) {
				['top', 'legs', 'skin', 'hair', 'shoe', 'inner'].forEach((k, j) => { const c = new THREE.Color(PALETTE[k][Math.floor(Math.random() * PALETTE[k].length)]); slots[j].setXYZ(i, c.r, c.g, c.b); });
				// Habit (0 none, 1 phone, 2 hands in pockets, 3 umbrella), slouch, arm swing, a number of their own
				const h = Math.random(); life.setXYZW(i, h < 0.42 ? 3 : h < 0.6 ? 1 : h < 0.78 ? 2 : 0, Math.random() ** 2, 0.55 + Math.random() * 0.8, Math.random());
				const r = routes[Math.floor(Math.random() * routes.length)], loop = 2 * (r[2] - r[0] + r[3] - r[1]);
				this.list.push({ mesh, gait, i, r, u: Math.random() * loop, loop, dir: Math.random() < 0.5 ? 1 : -1, off: (Math.random() - 0.5) * 1.9, size: 0.94 + Math.random() * 0.12, pace: 1.1 + Math.random() * 0.6, idle: Math.random() < 0.22,
					stride: Math.random() * 6, pos: new THREE.Vector3(), yaw: Math.random() * 6, vel: null, dodge: new THREE.Vector3(), down: 0, tip: 0, roll: 0, flail: 0 });
			}
			const packs = ['cTop', 'cLegs', 'cSkin', 'cHair', 'cShoe', 'cInner', 'life'].map((k) => geo.getAttribute(k)).map((a) => ({ a, src: a.array.slice() }));
			return { mesh, gait, packs, list: this.list.filter((p) => p.mesh === mesh) };
		});
		this.y = y;
		this.update(0, []);
	}

	// Where on its route someone is, and which way that side runs.
	_on({ r: [x0, z0, x1, z1], u, off }) {
		const w = x1 - x0, d = z1 - z0;
		if (u < w) return [u + x0, z0 + off, 1, 0];
		if ((u -= w) < d) return [x1 + off, z0 + u, 0, 1];
		if ((u -= d) < w) return [x1 - u, z1 + off, -1, 0];
		return [x0 + off, z1 - (u - w), 0, -1];
	}

	// cars: [{ x, z, vx, vz }]. onHit(person, car) runs when someone's knocked over.
	update(dt, cars, onHit) {
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), s = new THREE.Vector3();
		for (const p of this.list) {
			let stride = 0;
			if (p.vel) {
				// Knocked flying
				p.vel.y -= GRAVITY * dt;
				p.pos.addScaledVector(p.vel, dt);
				p.tip += p.spin * dt;
				p.flail = Math.min(1, p.flail + dt * 6);
				p.stride += dt * 9;
				if (p.pos.y < this.y + 0.12 && p.vel.y < 0) {
					p.pos.y = this.y + 0.12;
					p.vel.set(p.vel.x * 0.5, -p.vel.y * 0.3, p.vel.z * 0.5);
					p.spin *= 0.4;
					if (p.vel.length() < 1.4) { p.vel = null; p.down = 2.2 + Math.random() * 1.5; p.tip = Math.PI / 2 * (Math.sin(p.tip) < 0 ? -1 : 1); }
				}
			} else if (p.down > 0) {
				p.down -= dt;
				p.flail *= Math.exp(-4 * dt);
				if (p.down < 0.7) { p.tip *= Math.exp(-6 * dt); p.pos.y += (this.y - p.pos.y) * Math.min(1, dt * 6); }
				if (p.down <= 0) { p.tip = 0; const [x, z] = this._on(p); p.dodge.set(p.pos.x - x, 0, p.pos.z - z); }
			} else {
				p.flail = Math.max(0, p.flail - dt * 4);
				if (!p.idle) p.u = (p.u + p.pace * (1 + 0.35 * shared.uWet.value) * p.dir * dt + p.loop) % p.loop;
				const [x, z, dx, dz] = this._on(p);
				let scared = 0;
				for (const c of cars) {
					const rx = p.pos.x - c.x, rz = p.pos.z - c.z, speed = Math.hypot(c.vx, c.vz);
					if (speed < 4 || rx * rx + rz * rz > 150) continue;
					const fx = c.vx / speed, fz = c.vz / speed, ahead = rx * fx + rz * fz, side = rx * -fz + rz * fx;
					if (Math.abs(side) < 1.15 && Math.abs(ahead) < 2.6 && speed > 5) {
						p.vel = new THREE.Vector3(c.vx * 0.75 - fz * side * 2, 3.5 + speed * 0.22, c.vz * 0.75 + fx * side * 2);
						p.spin = 5 + Math.random() * 6;
						onHit?.(p, c);
						break;
					}
					// Coming this way: leap to the nearer side
					if (ahead > 0 && ahead < speed * 0.75 && Math.abs(side) < 2.6) {
						const go = side < 0 ? -1 : 1;
						p.dodge.x += -fz * go * 6.5 * dt; p.dodge.z += fx * go * 6.5 * dt;
						scared = 1;
					}
				}
				if (!scared) p.dodge.multiplyScalar(Math.exp(-0.5 * dt));
				const nx = x + p.dodge.x, nz = z + p.dodge.z, face = p.idle && !scared ? p.yaw : scared ? Math.atan2(nx - p.pos.x, nz - p.pos.z) : Math.atan2(dx * p.dir, dz * p.dir);
				if (!p.vel) {
					p.pos.set(nx, this.y, nz);
					p.yaw += Math.atan2(Math.sin(face - p.yaw), Math.cos(face - p.yaw)) * Math.min(1, dt * 8);
					stride = scared ? 1.6 : p.idle ? 0 : 0.62 + 0.13 * p.pace;
					p.stride += dt * (scared ? 15 : p.pace * (1 + 0.35 * shared.uWet.value) * 4.3);
				}
			}
			p.k = (p.k ?? stride) + (stride - (p.k ?? stride)) * Math.min(1, dt * 8);
			e.set(p.tip, p.yaw, 0);
			m.compose(p.pos, q.setFromEuler(e), s.setScalar(p.size));
			(p.m ??= new THREE.Matrix4()).copy(m);
		}
		for (const { mesh, gait, packs, list } of this.groups ?? []) {
			let n = 0;
			for (const p of list) {
				if (this.seen && !this.seen(p.pos.x, 1, p.pos.z, 1.6)) continue;
				mesh.setMatrixAt(n, p.m); gait.setXYZ(n, p.stride, p.k, p.flail);
				for (const { a, src } of packs) { const s = a.itemSize; for (let j = 0; j < s; j++) a.array[n * s + j] = src[p.i * s + j]; }
				n++;
			}
			mesh.count = n; mesh.visible = n > 0;
			mesh.instanceMatrix.needsUpdate = gait.needsUpdate = true;
			for (const { a } of packs) a.needsUpdate = true;
		}
	}
}
