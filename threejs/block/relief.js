// Reuse the scan's colour contrast as a shallow height estimate. March only
// on nearby brick, and sample all three maps at the same displaced point.
import { ShaderChunk } from 'three';

export function masonry(shader) {
	const chunk = name => ShaderChunk[name].replace(/v(Map|NormalMap|RoughnessMap)Uv/g, 'brickUV');
	shader.fragmentShader = shader.fragmentShader.replace('uniform float uWet;', 'uniform float uWet,uLive;')
		.replace('#include <map_fragment>', `
		vec2 brickUV = vMapUv;
		vec2 du = dFdx(brickUV), dv = dFdy(brickUV);
		float detail = 1. - smoothstep(.012,.065,max(length(du),length(dv)));
		vec3 eye = cameraPosition-vW;
		vec3 faceN = normalize(cross(dFdx(vW),dFdy(vW)));
		float facing = dot(normalize(eye),faceN);
		if(uLive>.5 && detail>.01 && abs(faceN.y)<.1 && facing>.15 && length(eye)<42.){
			vec2 ray = vec2(dot(eye,vec3(faceN.z,0.,-faceN.x)),eye.y) / max(dot(eye,faceN),.32*length(eye));
			vec2 stepUV = ray*.0022*detail*(1.-smoothstep(24.,42.,length(eye)));
			float last = 1.;
			for(int i=0;i<=6;i++){
				vec3 texel = textureGrad(map,brickUV,du,dv).rgb;
				float depth = .9-.78*smoothstep(.045,.39,dot(texel,vec3(.299,.587,.114)));
				float delta = depth-float(i)/6.;
				if(delta<=0.){ brickUV+=stepUV*(-delta/max(.001,last-delta)); break; }
				last=delta;
				brickUV-=stepUV;
			}
		}
		` + chunk('map_fragment') + `
		float recess = 1.-smoothstep(.035,.22,dot(sampledDiffuseColor.rgb,vec3(.299,.587,.114)));
		diffuseColor.rgb *= mix(1.,1.12-.43*recess,detail);
		`)
		.replace('#include <normal_fragment_maps>', chunk('normal_fragment_maps'))
		.replace('#include <roughnessmap_fragment>', chunk('roughnessmap_fragment'));
}
