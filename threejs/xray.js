// Shows people and cars as a glowing silhouette wherever something hides them.
// The silhouette draws after the world but before the real body, and only where the world is in front.
import * as THREE from 'three';

const materials = new Map();
function silhouette(color) {
	if (materials.has(color)) return materials.get(color);
	const m = new THREE.ShaderMaterial({
		uniforms: { color: { value: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.22).multiplyScalar(1.35) } },
		depthFunc: THREE.GreaterDepth, depthWrite: false,
		// Custom blending keeps it in the solid pass, where the draw order below applies.
		blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
		vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;vec4 q=projectionMatrix*vec4(p.xy,min(p.z+7.,-1.5),1.);gl_Position.z=q.z/q.w*gl_Position.w;}',   // only when what's in front is well in front
		// Brightest at the edges, so it reads as an outline with a soft fill.
		fragmentShader: 'uniform vec3 color;varying vec3 n,v;void main(){float e=pow(1.-clamp(abs(dot(n,v)),0.,1.),1.4);gl_FragColor=vec4(color*(.75+1.1*e),mix(.62,1.,e));}',
	});
	materials.set(color, m);
	return m;
}

export function addXray(root, color) {
	const solid = [];
	root.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.userData.xray) solid.push(o); });
	for (const o of solid) {
		o.renderOrder = 2;
		const x = new THREE.Mesh(o.geometry, silhouette(color));
		x.userData.xray = true;
		x.renderOrder = 1;
		x.layers.set(1);   // not in road reflections
		o.add(x);
	}
}
