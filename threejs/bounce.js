// Bounced light: every lit surface you can see passes some of its colour on to whatever faces it.
// Sun on a red wall warms the pavement; neon lands on cars and faces.
// Worked out at half size from the picture itself, then smoothed so it never looks grainy.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';

export class BouncePass extends Pass {
	constructor(camera, w, h) {
		super();
		this.camera = camera;
		this.needsSwap = false;
		const rt = (filter) => new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: filter, magFilter: filter });
		this.color = rt(THREE.NearestFilter); this.normal = rt(THREE.NearestFilter); this.a = rt(THREE.LinearFilter); this.b = rt(THREE.LinearFilter);
		this.u = {
			tScene: { value: null }, tDepth: { value: null }, tColor: { value: this.color.texture }, tNormal: { value: this.normal.texture }, tLight: { value: null },
			near: { value: 1 }, far: { value: 900 }, lens: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2(2 / w, 2 / h) }, jump: { value: 1 }, strength: { value: 1 },
		};
		const quad = (body, extra = {}) => new FullScreenQuad(new THREE.ShaderMaterial({
			uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: VERT, ...extra,
			fragmentShader: `varying vec2 v;uniform sampler2D tScene,tDepth,tColor,tNormal,tLight;uniform float near,far,jump,strength;uniform vec2 lens,px;
				vec3 at(vec2 u){float z=texture2D(tColor,u).a;return vec3((u*2.-1.)*lens*z,-z);}
				${body}`,
		}));
		// Half-size copy of the picture, with distance alongside
		this.copy = quad('void main(){float d=texture2D(tDepth,v).x;gl_FragColor=vec4(min(texture2D(tScene,v).rgb,vec3(7.)),near*far/(far-d*(far-near)));}');
		this.facing = quad(`void main(){vec3 p=at(v),r=at(v+vec2(px.x,0.)),l=at(v-vec2(px.x,0.)),t=at(v+vec2(0.,px.y)),b=at(v-vec2(0.,px.y));
			vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b;gl_FragColor=vec4(normalize(cross(dx,dy)),1.);}`);
		this.gather = quad(`void main(){
			vec3 p=at(v),n=texture2D(tNormal,v).xyz,sum=vec3(0.);if(-p.z>170.){gl_FragColor=vec4(0.);return;}
			float spin=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
			vec2 reach=min(vec2(.42),vec2(8.)/(lens*-p.z*2.));
			for(int i=0;i<20;i++){float k=(float(i)+.5)/20.,a=float(i)*2.39996+spin;vec2 u=v+vec2(cos(a),sin(a))*k*reach;
				if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;
				vec4 c=texture2D(tColor,u);vec3 d=vec3((u*2.-1.)*lens*c.a,-c.a)-p;float s=dot(d,d);d/=sqrt(s+1e-4);
				float from=max(dot(texture2D(tNormal,u).xyz,-d),0.)*.85+.15,to=max(dot(n,d),0.);
				sum+=c.rgb*from*to*k/(1.+s*.16)*step(c.a,220.);}
			gl_FragColor=vec4(sum/20.,1.);}`);
		this.smooth = quad(`void main(){vec4 c=texture2D(tColor,v);vec3 n=texture2D(tNormal,v).xyz,s=vec3(0.);float w=0.;
			for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){vec2 u=v+vec2(i,j)*px*jump;float k=exp(-float(i*i+j*j)*.28)*pow(max(dot(n,texture2D(tNormal,u).xyz),0.),6.)*exp(-abs(texture2D(tColor,u).a-c.a)*1.3)+1e-5;s+=texture2D(tLight,u).rgb*k;w+=k;}
			gl_FragColor=vec4(s/w,1.);}`);
		// Brightens what's there in the colour of the light arriving, so surface detail stays sharp
		this.add = quad('void main(){vec4 c=texture2D(tColor,v);vec3 l=texture2D(tLight,v).rgb;float lum=dot(c.rgb,vec3(.3,.59,.11));gl_FragColor=vec4(min(l*strength/(lum+.07),vec3(1.7)),1.);}',
			{ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
	}

	render(renderer, writeBuffer, readBuffer) {
		const c = this.camera, u = this.u, old = renderer.autoClear;
		renderer.autoClear = false;
		u.tScene.value = readBuffer.texture;
		u.near.value = c.near; u.far.value = c.far;
		const t = Math.tan(c.fov * Math.PI / 360); u.lens.value.set(t * c.aspect, t);
		const go = (quad, to) => { renderer.setRenderTarget(to); quad.render(renderer); };
		go(this.copy, this.color); go(this.facing, this.normal); go(this.gather, this.a);
		for (const [i, j] of [1, 2, 4].entries()) { u.jump.value = j; u.tLight.value = (i % 2 ? this.b : this.a).texture; go(this.smooth, i % 2 ? this.a : this.b); }
		u.tLight.value = this.b.texture;
		u.tScene.value = null;
		go(this.add, readBuffer);
		renderer.autoClear = old;
	}

	setSize(w, h) {
		for (const t of [this.color, this.normal, this.a, this.b]) t.setSize(w >> 1, h >> 1);
		this.u.px.value.set(2 / w, 2 / h);
	}
}
