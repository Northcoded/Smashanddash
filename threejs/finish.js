// Sun shafts, worked out from the depth of the picture: how much of the hazy air between you and each thing is lit by the sun.
// Nothing here may draw along the edge of a thing. Depth has one value a pixel, so that would put back the jaggies the street's four samples took out.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';

export class FinishPass extends Pass {
	constructor(camera, sun, w, h) {
		super();
		Object.assign(this, { camera, sun });
		this.needsSwap = false;
		this.half = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType, depthBuffer: false });
		this.u = {
			tDepth: { value: null }, tSun: { value: null }, sunMatrix: { value: new THREE.Matrix4() }, unproject: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() },
			sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, strength: { value: 1 }, near: { value: 1 }, far: { value: 900 }, px: { value: new THREE.Vector2(1 / w, 1 / h) },
		};
		this.march = new FullScreenQuad(new THREE.ShaderMaterial({
			uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: VERT,
			fragmentShader: `#include <packing>
				varying vec2 v;uniform sampler2D tDepth,tSun;uniform mat4 sunMatrix,unproject;uniform vec3 eye,sunDir;
				void main(){
					vec4 h=unproject*vec4(vec3(v,texture2D(tDepth,v).x)*2.-1.,1.);vec3 p=h.xyz/h.w,ray=p-eye;
					float len=min(length(ray),95.);ray=normalize(ray);
					float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),lit=0.,all=0.;
					for(int i=0;i<22;i++){
						float d=(float(i)+jit)/22.*len;vec3 q=eye+ray*d;
						vec3 s=(sunMatrix*vec4(q,1.)).xyz;
						// Haze pools near the ground
						float thick=exp(-max(q.y,0.)*.085);all+=thick;
						if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.) lit+=thick*step(s.z-.001,unpackRGBAToDepth(texture2D(tSun,s.xy)));
						else lit+=thick;
					}
					float toward=pow(max(dot(ray,sunDir)*.5+.5,0.),3.);
					// Lit air glows; shaded air stays clear, which is what draws the shafts
					gl_FragColor=vec4(lit/22.*len*(.0022+.0085*toward),0.,0.,1.);
				}`,
		}));
		this.mixU = { ...this.u, tShafts: { value: this.half.texture } };
		this.mix = new FullScreenQuad(new THREE.ShaderMaterial({
			uniforms: this.mixU, depthTest: false, depthWrite: false, transparent: true, vertexShader: VERT,
			blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
			fragmentShader: `varying vec2 v;uniform sampler2D tDepth,tShafts;uniform vec3 sunCol;uniform vec2 px;uniform float strength,near,far;
				float z(vec2 u){float d=texture2D(tDepth,u).x;return near*far/(far-d*(far-near));}
				void main(){
					float s=0.,w=0.;
					for(int i=0;i<12;i++){float a=float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*sqrt(float(i)+.5)*px*3.4;s+=texture2D(tShafts,v+o).r;w+=1.;}
					s=s/w*strength;
					vec3 air=sunCol*s;
					gl_FragColor=vec4(air,1.-min(.45,s*.5));
				}`,
		}));
	}

	render(renderer, writeBuffer, readBuffer) {
		const c = this.camera, map = this.sun.shadow.map;
		if (!map) return;
		this.u.tSun.value = map.texture;
		this.u.sunMatrix.value.copy(this.sun.shadow.matrix);
		this.u.unproject.value.copy(c.matrixWorld).multiply(c.projectionMatrixInverse);
		this.u.eye.value.copy(c.position);
		this.u.near.value = c.near;
		this.u.far.value = c.far;
		const old = renderer.autoClear;
		renderer.autoClear = false;
		renderer.setRenderTarget(this.half);
		this.march.render(renderer);
		renderer.setRenderTarget(readBuffer);
		this.mix.render(renderer);
		renderer.autoClear = old;
	}

	setSize(w, h) {
		this.half.setSize(w >> 1, h >> 1);
		this.u.px.value.set(1 / w, 1 / h);
	}
}
