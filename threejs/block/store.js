import { Spans } from './spans.js';
import { strike, cracks } from './breach.js';
import { restore } from './destruction.js';
// Quick Stop. The canopy, glass and roof lift out together. Keep the removable
// geometry separate from the city's static batches and shadow cache.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cv, pbr } from './kit.js';
import { FRONT, MID, fixtures, spots } from './layout.js';
import { dress } from './town.js';

export function lintel(parent,x,y,z,depth) {
	const part=new THREE.Group(), bricks=batch(part);
	parent.add(part);
	bricks.box(x,y,z,.37,.79,depth,0xa8877c);
	for(let row=0;row<3;row++) {
		const count=Math.ceil(depth/.65)+row%2;
		for(let i=0;i<count;i++) {
			bricks.box(x,y+(row-1)*.27,z-depth/2+(i+.5)*depth/count,
				.45,.245,depth/count-.027,[0xe8bfae,0xdcae9e,0xf0cbb8][(i+row)%3]);
		}
	}
	bricks.finish();
	part.boxes=bricks.boxes;
	return part;
}

// A beam over a doorway breaks up like the wall under it. It never needs a collider: nothing's tall enough to hit it
export function hang(broken,row,beam,x,y,z,depth) {
	if(!broken) return;
	row.axis='x';
	row.box=new THREE.Box3(new THREE.Vector3(x-.2,y-.4,z-depth/2),new THREE.Vector3(x+.2,y+.4,z+depth/2));
	broken.panel(row,beam.boxes);
}

function fascia(g, w, h) {
	g.fillStyle = '#11312e'; g.fillRect(0, 0, w, h);
	for (const [y, col] of [[12, '#eb4932'], [44, '#ffab35'], [76, '#fff3bb']]) {
		g.fillStyle = col; g.fillRect(0, y, w, 23);
	}
	g.fillStyle = '#f6e8bc'; g.fillRect(388, 0, 1272, h);
	g.textAlign = 'center';
	g.font = 'italic 1000 191px Arial';
	g.fillStyle = '#0c453e'; g.fillText('QUICK', 720, 194);
	g.fillStyle = '#bc281f'; g.fillText('STOP', 1325, 194);
	g.font = 'bold 86px Arial'; g.fillStyle = '#ffdc7d';
	g.fillText('24 HR', 192, 215); g.fillText('OPEN', w - 192, 215);
	for (let i = 0; i < w; i += 256) { g.fillStyle = '#38291033'; g.fillRect(i, 0, 3, h); }
}

function stock(g, w, h) {
	g.fillStyle = '#423831'; g.fillRect(0, 0, w, h);
	for (let i = 0; i < 14; i++) for (let j = 0; j < 32; j++) {
		g.fillStyle = ['#956551','#9d705c','#885744'][(i * 13 + j * 7) % 3];
		g.fillRect(i * 84 - (j % 2) * 42, j * 16, 82, 14);
	}
	for (const y of [60, 176]) { g.fillStyle = '#153831'; g.fillRect(0, y, w, 14); }
	g.fillStyle = '#ffdf9d'; g.fillRect(0, 74, w, 102);
	g.fillStyle = '#99372a'; g.font = 'italic bold 76px Arial'; g.textAlign = 'center';
	g.fillText('QUICK STOP', w / 2, 152);
}
function floorTiles(g, w, h) {
	g.fillStyle = '#816d5a'; g.fillRect(0, 0, w, h);
	for (let i = 0; i < 20; i++) for (let j = 0; j < 24; j++) {
		g.fillStyle = (i + j) % 2 ? '#e6c9a3' : '#bfad96';
		if (i === 1 || i === 18 || j === 1 || j === 22) g.fillStyle = '#39655c';
		g.fillRect(i * 40, j * 40, 39, 39);
	}
	g.shadowColor = '#261706'; g.shadowBlur = 36; g.fillStyle = '#47322899';
	for (const j of [260, 645]) g.fillRect(204, j, 280, 64);
	g.shadowBlur = 0;
	const shade = g.createRadialGradient(415, 480, 110, 415, 480, 600);
	shade.addColorStop(0, '#ffdd8a11'); shade.addColorStop(1, '#30160abb');
	g.fillStyle = shade; g.fillRect(0, 0, w, h);
	g.fillStyle = '#193b32'; g.fillRect(w - 112, 374, 108, 212);
}
function plane(parent, w, h, texture, x, y, z, vertical) {
	const m = new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: 0xffecc6, roughness: .52 });
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
	if (vertical) mesh.rotation.y = Math.PI / 2;
	else mesh.rotation.x = -Math.PI / 2;
	mesh.position.set(x, y, z);
	mesh.receiveShadow = true;
	parent.add(mesh);
	return m;
}

// Bake the many small pieces of shelf stock into a single vertex-coloured mesh.
export function batch(parent) {
	const parts = [], boxes = [];
	function box(x, y, z, w, h, d, color) {
		boxes.push([x, y, z, w, h, d, color]);
		const geo = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
		const c = new THREE.Color(color), rgb = [];
		for (let i = 0; i < geo.attributes.position.count; i++) rgb.push(c.r, c.g, c.b);
		geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
		parts.push(geo);
	}
	function finish() {
		const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58 });
		const mesh = new THREE.Mesh(mergeGeometries(parts), m);
		mesh.castShadow = mesh.receiveShadow = true;
		parent.add(mesh);
		parts.length = 0;
		return m;
	}
	return { box, finish, boxes };
}

export function makeStore(scene, fixed, lights, broken) {
	const shop = new THREE.Group(), shell = new THREE.Group(), room = new THREE.Group();
	shop.add(room, shell);
	scene.add(shop);
	const outside = batch(shell), indoor = batch(room), boxes = [];
	const trim = 0x183432, red = 0xc53925, cream = 0xf5ddac, steel = 0x626461;
	const goods = [0x109c85, 0xffbb28, 0xc33928, 0x446891, 0xfa7630, cream];
	const fragile = [], spans=new Spans('Quick Stop');
	const glass = new THREE.MeshStandardMaterial({ color: 0x39646a, metalness: .25, roughness: .12, transparent: true, opacity: .3, depthWrite: false });
	for (const [x, z, w, d, h, kind] of fixtures) {
		const collider = fixed(x, .15 + h / 2, z, w, h, d);
		boxes.push(new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h + .15, z + d / 2)));
		const part = new THREE.Group();
		if (['window','shelf','brick','shutter'].includes(kind)) {
			fragile.push({ part, collider, kind, x, z, axis:w<d?'x':'z', cracks:cracks(part,x,z,w,h,d), box: boxes.at(-1) });
			room.add(part);
		}
		if (kind==='brick') {
			const beam=lintel(room,x,4.35,z,d);
			hang(broken,spans.add(beam,[fragile.at(-1)],{x,y:4.35,z},.26),beam,x,4.35,z,d);
		}
		if (kind==='brick' || kind==='shutter') {
			const panel=batch(part);
			panel.box(x,.15+h/2,z,w,h,d,kind==='brick'?0xb8978a:steel);
			for(let i=0;i<12;i++) {
				const y=.31+i*.31;
				if(kind==='brick') {
					const n=i%2?6:7;
					for(let j=0;j<n;j++) panel.box(x,y,z-d/2+(j+.5)*d/n,w+.04,.28,d/n-.03,
						[0xe8bfae,0xdcae9e,0xf0cbb8][(j+2*i)%3]);
				} else panel.box(x,y,z,w+.04,.065,d,i<2?0xffbc33:trim);
			}
			panel.finish();
			broken?.panel(fragile.at(-1),panel.boxes);
			continue;
		}
		if (kind === 'window') {
			const outside = batch(part);
			const pane = new THREE.Mesh(new THREE.BoxGeometry(.04, 2.6, d), glass);
			pane.position.set(x, 2, z); part.add(pane);
			for (const y of [.46, 3.4]) outside.box(x, y, z, w, .7, d, trim);
			for (const off of [-2.95, -1, 1, 2.95]) outside.box(x, 2, z + off, .23, 3.2, .11, trim);
			for (const y of [.84, .98]) outside.box(x + .04, y, z, .03, .11, d, red);
			outside.finish();
			broken?.panel(fragile.at(-1),[...outside.boxes,[x,2,z,.04,2.6,d,0x9adce6,true]]);
			continue;
		}
		if (kind === 'safe') {
			indoor.box(x, h / 2 + .15, z, w, h, d, 0x202925);
			indoor.box(x + .62, 1, z, .06, 1.42, 1.72, steel);
			indoor.box(x + .7, 1, z, .14, .26, .6, trim);
		} else if (kind === 'shelf' || kind === 'fridge') {
			const stock = kind === 'shelf' ? batch(part) : indoor;
			const rows = kind === 'shelf' ? 3 : 5, n = Math.floor(w / .32);
			stock.box(x, h / 2 + .15, z, w, h, .13, trim);
			for (let i = 0; i < rows; i++) {
				const y = .33 + i * (h - .2) / rows;
				stock.box(x, y, z, w, .09, d, i ? cream : red);
				for (let j = 0; j < n; j++) {
					const dx = x - w / 2 + (j + .5) * w / n;
					stock.box(dx, y + .18, z, .26, .25 + .04 * (j % 3), d * .78, goods[(2 * i + (j >> 2)) % goods.length]);
				}
			}
			if (rows === 5) stock.box(x, h + .12, z, w, .17, d, cream);
			if (stock !== indoor) { stock.finish(); broken?.panel(fragile.at(-1),stock.boxes); }
		} else {
			indoor.box(x, h / 2 + .15, z, w, h, d, kind === 'side' ? 0xe2b9a8 : 0xc79f90);
		}
	}
	// A narrow bollard line keeps cars on the pavement without blocking runners.
	for (const side of [-1, 1]) {
		const z = MID + side * .91;
		fixed(25, .6, z, .23, 1.2, .23);
		indoor.box(25, .73, z, .23, 1.16, .23, 0xd58316);
		indoor.box(25, 1.1, z, .24, .16, .24, cream);
		lights.push({ x: FRONT + 1, z: MID + side * 3.7, r: 8, power: .9, color: side === -1 ? 0xff8347 : 0xffbc60 });
	}
	const roof = new THREE.Mesh(new THREE.BoxGeometry(21.9, .27, 15.3), pbr('roof', 0x6a647c, .9));
	const uv = roof.geometry.attributes.uv;
	for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 5);
	roof.position.set(13.95, 4.91, MID); roof.castShadow = roof.receiveShadow = true; shell.add(roof);
	for (const s of [-1, 1]) {
		outside.box(14, 5.22, MID + s * 7.58, 21.95, .41, .16, steel);
		outside.box(9, 5.52, MID + s * 4, 3, .94, 2.6, 0x787570);
		for (let i = 0; i < 10; i++) outside.box(8 + i * .22, 6, MID + s * 4, .15, .06, 1.93, trim);
		outside.box(17.2, 5.11, MID + s * 4, 13.3, .14, .14, steel);
	}
	outside.box(24.88, 4.39, MID, .55, 2.04, 15.35, trim);
	outside.box(25.1, 3.4, MID, 1.72, .14, 15.32, red);
	outside.box(25.25, 3.31, MID, 1.22, .055, 15.32, cream);
	const front = new THREE.Group(); front.position.set(25.17, 0, MID); front.rotation.y = Math.PI / 2; shell.add(front); dress(front, 15.35, 5.45, .06, 'pink', 'cyan');
	const back = plane(room, 4.18, 4.85, cv(1024, 512, stock), 12.02, 2.59, MID, true);
	for (const s of [-1, 1]) {
		indoor.box(14, 4.55, MID + s * 5, 4, .16, .12, trim);
		indoor.box(15.9, 4.57, MID + s * 5, .75, .16, .65, steel);
	}
	const sign = plane(shell, 15, 1.77, cv(2048, 256, fascia), 25.17, 4.43, MID, true);
	const floor = plane(room, 21.6, 15.3, cv(800, 960, floorTiles), 13.8, .164, MID, false);
	const goodsM = indoor.finish(), facadeM = outside.finish();
	const loot = spots.map(s => {
		const group = new THREE.Group(), b = batch(group);
		b.box(0, .16, 0, .56, .32, .86, s.safe ? 0xffaf19 : 0x35dc8b);
		b.box(0, .16, 0, .58, .34, .19, 0xfff1c1);
		b.finish().emissive.setHex(s.safe ? 0x9e4602 : 0x107536);
		const ring = new THREE.Mesh(new THREE.RingGeometry(.74, .83, 40), new THREE.MeshBasicMaterial({ color: s.safe ? 0xffbb22 : 0x4affac }));
		ring.rotation.x = -Math.PI / 2;
		group.add(ring);
		group.position.set(s.x, .193, s.z);
		room.add(group);
		return group;
	});
	const alarm = new THREE.Mesh(new THREE.SphereGeometry(.24, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff1808 }));
	alarm.position.set(12.45, 3.05, MID);
	room.add(alarm);
	const dial = new THREE.Mesh(new THREE.RingGeometry(.78, .9, 48), new THREE.MeshBasicMaterial({ color: 0xffdf82 }));
	dial.rotation.x = -Math.PI / 2;
	dial.position.set(14.1, .21, MID);
	room.add(dial);
	function update(open, items, night, heist, time, hint) {
		alarm.visible = heist.robbing && heist.site.id==='corner_store';
		alarm.material.color.setRGB(.4 + 5 * Math.pow(Math.sin(time*2 + Math.max(0, 16-heist.timer)**2*.22), 8), .018, .006);
		dial.visible = open && heist.safeTime > 0 && !items[3].taken;
		dial.geometry.setDrawRange(0, Math.floor(48 * heist.safeTime / 2) * 6);
		shell.visible = !open;
		floor.emissiveIntensity = .16 + night * .45;
		back.emissiveIntensity = .18 + night * .64;
		sign.emissiveIntensity = .25 + night * .82 + (hint ? .45 * (1 + Math.sin(time * 4)) : 0);
		goodsM.emissive.setRGB(.037, .026, .019).multiplyScalar(night);
		facadeM.emissive.setRGB(.018, .014, .014).multiplyScalar(night);
		loot.forEach((m, i) => { m.visible = open && !items[i].taken; });
	}
	function smash(world,car,v,walls,effects,chaos,actor) {
		const hit=strike(fragile,world,car,v,walls,effects,chaos,'Quick Stop',actor);
		spans.breakSupport(hit,actor);
		return hit;
	}
	return { boxes, loot, update, smash, fragile, spans, reset(walls){broken?.reset(fragile); broken?.reset(spans.rows); restore(fragile,walls); spans.reset();},
		replayParts:[shell,...spans.parts,...fragile.flatMap(item=>[item.part,item.cracks]),...loot] };
}
