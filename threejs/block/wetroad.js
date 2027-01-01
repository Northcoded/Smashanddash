// The soaked street. A thin film of water covers all of it, broken up by the grain of the asphalt, and the low spots and
// gutters hold real puddles. The ground and the reflections both ask water() so they always agree on where it lies.
import * as THREE from 'three';
import { shared, NOISE, TOGETHER } from '../materials.js';

// g: a spot on the street, in metres. Gives x: standing water, y: how soaked the ground round it is. Needs NOISE
export const WATER = `
	vec2 water(vec2 g){
		vec2 a=abs(abs(g)-vec2(38.,52.));   // how far from the middle of the avenue, and of the cross street
		float kerb=max(smoothstep(7.1,9.1,a.x)*step(a.x,9.4)*smoothstep(9.6,13.,a.y),smoothstep(7.1,9.1,a.y)*step(a.y,9.4)*smoothstep(9.6,13.,a.x));
		float low=n2(g*.19+3.)*.50+n2(g*.43+n2(g*.9)*.6)*.32+n2(g*1.35+9.)*.13+n2(g*5.3)*.05;
		low-=kerb*(.05+.16*n2(g*.21+40.));   // roads slope to the gutter
		return vec2(smoothstep(.385,.235,low),smoothstep(.60,.28,low));
	}\n`;

// Swaps the plain mirror's surface for the soaked one. grain: the asphalt's bumps
export function wetRoad(look, rain, grain) {
	const m = look.mirror, old = m.material.uniforms;
	m.material = new THREE.ShaderMaterial({
		name: 'SoakedRoad', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
		uniforms: { ...shared, textureMatrix: old.textureMatrix, strength: old.strength, tDiffuse: old.tDiffuse, smear: { value: m.smear }, clear: { value: m.picture }, grain: { value: grain }, rain: rain.u.amount, haze: { value: 0 } },
		vertexShader: 'uniform mat4 textureMatrix;varying vec4 u;varying vec3 e;varying vec2 g;varying float path;void main(){path=step(.05,position.z);g=vec2(position.x,-position.y);u=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);e=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
		fragmentShader: `uniform sampler2D smear,clear,grain;uniform float strength,rain,haze,uTime,uNight;varying vec4 u;varying vec3 e;varying vec2 g;varying float path;${NOISE}${TOGETHER}${WATER}
			// Rings where drops land: which way they tilt the water, and how bright the crest is
			vec3 rings(vec2 g){vec3 o=vec3(0.);for(int k=0;k<3;k++){float K=float(k);vec2 G=g*(1.9+K*1.3)+K*7.3,c=floor(G),f=fract(G)-.5;float T=uTime*(1.15+K*.2)+h2(c+K*3.)*9.,ph=fract(T);
				vec2 d=f-(vec2(h2(c+floor(T)*1.7),h2(c+9.1+floor(T)*1.3))-.5)*.4;float r=length(d),w=r-ph*.30,on=smoothstep(.055,0.,abs(w))*(1.-ph)*(1.-ph)*step(.3,h2(c+4.+floor(T)));o+=vec3(d/max(r,.01)*sin(w*62.)*on,on);}return o;}
			void main(){
				float far=length(e),up=e.y/far,graze=pow(1.-up,3.);vec2 q=u.xy/u.w,w=path>.5?vec2(0.,.3):water(g);w.x*=smoothstep(105.,45.,far);
				vec2 right=vec2(viewMatrix[0][0],viewMatrix[2][0]),ahead=-vec2(viewMatrix[0][2],viewMatrix[2][2]);ahead/=max(length(ahead),.01);
				// The film: every stone tilts it a little, so lights smear toward you and break into glints
				vec2 b=(texture2D(grain,g/4.04).xy*2.-1.)+(texture2D(grain,g.yx*.61+.37).xy*2.-1.)*.7;
				float lean=dot(b,ahead);vec2 off=vec2(dot(b,right)*.010,lean*.055);
				vec3 film=texture2D(smear,q+off).rgb;
				float glint=mix(1.,.30+2.6*smoothstep(-.1,.8,lean+.15),smoothstep(75.,18.,far));
				film=mix(vec3(dot(film,vec3(.3,.59,.11)))*vec3(1.06,1.,.92),film,mix(.55,.35,smoothstep(40.,90.,far)));
				film*=glint*(.36+.85*graze)*mix(.70,1.25,w.y);
				// The glow of shopfronts and lamps, caught on the same wet stones
				film*=mix(.12,1.,smoothstep(78.,34.,far));   // a skyline smeared across half a mile of road is just black and grey spokes
				vec3 near=spill(vec3(g.x,0.,g.y));film+=near*glint*glint*(.055+.10*w.y);
				// Standing water: flat, so it mirrors properly, shivering where the rain lands
				vec3 pool=vec3(0.);
				if(w.x>.002){vec3 r=rings(g)*rain*smoothstep(48.,22.,far);vec2 s=vec2(n2(g*1.7+uTime*.35),n2(g*1.7+vec2(9.,-uTime*.3)))-.5;
					vec2 p=q+r.xy*.006+s*vec2(.0025,.006)*(.4+rain);
					pool=min(textureLod(clear,p,1.1).rgb,vec3(1.6))*.45+min(textureLod(clear,p+vec2(0.,.010),2.3).rgb,vec3(2.))*.30+texture2D(smear,p).rgb*.35;pool=pool*(.52+.62*graze)+film*.45+near*.05;
					pool+=pool*r.z*1.1+texture2D(smear,q).rgb*r.z*.25;}
				pool=mix(vec3(dot(pool,vec3(.3,.59,.11))),pool,.72);vec3 c=mix(film,pool,w.x);
				// Shopfronts at their brightest shouldn't outshine the shop
				c/=1.+.42*max(0.,max(c.r,max(c.g,c.b))-.25);
				// Down at street level a headlight's reflection would fill the picture. Bright stays bright, but not blinding
				c/=1.+max(c.r,max(c.g,c.b))*5.*smoothstep(.34,.10,up);
				gl_FragColor=vec4(c*strength*exp(-far*far*haze*haze),1.);}`,
	});
	m.material.uniforms.haze = { get value() { return look.scene.fog.density; } };
}
