// What's behind the glass. Shop windows open onto a real little room: goods on show, aisles of stock, a tiled floor and
// shelves at the back, all found by following the line of sight in. Upstairs there are rooms, curtains and blinds.
// The pane itself mirrors the street as it really is, more strongly at a glance.
// A shop sticks to a few colours: cream, wood and one of its own, with the odd bright thing
export const STOCK = `vec3 stock(float h, float shop){
	vec3 own = shop < .25 ? vec3(.34, .13, .09) : shop < .5 ? vec3(.13, .22, .19) : shop < .75 ? vec3(.15, .19, .29) : vec3(.42, .28, .10);
	return h < .34 ? own : h < .62 ? vec3(.55, .47, .35) : h < .82 ? vec3(.27, .17, .10) : h < .95 ? vec3(.40, .39, .37) : own.zxy * 1.5 + .06;}\n`;
export const PANES = `if (gGlass > .01) {
	vec3 look = normalize(vWorld - cameraPosition), N = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
	if (dot(N, look) > 0.) N = -N;
	vec3 T = normalize(cross(vec3(0., 1., 0.), N)), room = vec3(0.);
	float face = max(-dot(look, N), .06), wallAt = floor(dot(vWorld, N) * 2. + .27) * .5, day = 1. - uNight, u0 = dot(vWorld, T);
	if (vWorld.y < 3.75) {
		vec3 o = vec3(u0, vWorld.y, 0.), d = vec3(dot(look, T), look.y, face);
		float shop = floor(u0 / 6.6 + wallAt * .31), a = h2(vec2(shop, wallAt)), b = h2(vec2(shop, wallAt + 7.)), open = mix(1., step(.16, a), uNight), type = gKind >= 0. ? gKind : 0.; if (gKind >= 0.) { shop = floor(wallAt * .31) + gKind * 7.; a = h2(vec2(shop, wallAt)); b = h2(vec2(shop, wallAt + 7.)); open = 1.; }   // 0 stock, 1 laundry, 2 clothes, 3 diner, 4 bar
		// Back wall, floor and ceiling
		float t = 5. / d.z; vec3 c; vec3 q = o + d * t; float shade = 1.;
		{ float row = q.y / .52, ry = floor(row), k = floor(q.x / .24), on1 = step(.14, fract(row)) * step(fract(row), .50 + .35 * h2(vec2(floor(k / 3.), ry))) * step(h2(vec2(floor(k / 4.), ry + 3.)), .88) * step(.10, fract(q.x / .24));
		  c = mix(vec3(.21, .16, .11) * mix(.55, 1., step(fract(row), .14)), stock(h2(vec2(floor(k / 3.), ry)), b), on1); if (q.y > 2.5) c = mix(vec3(.58, .52, .42), vec3(.40, .50, .48), step(.5, b));
		  if (type == 1.) { vec2 m = vec2(fract(q.x / .92) - .5, fract((q.y - .16) / 1.12) - .46) * vec2(.92, 1.12); float r = length(m); c = mix(vec3(.62, .66, .66), vec3(.70, .72, .70), step(.44, abs(m.y))); c = mix(c, vec3(.34, .37, .39), step(r, .33)); c = mix(c, mix(vec3(.07, .11, .15), vec3(.34, .40, .48), smoothstep(-.10, .22, m.y + .6 * m.x) * .7), step(r, .25)); c *= .55 + .45 * step(.018, abs(abs(m.x) - .46)); if (q.y > 2.4) c = vec3(.44, .58, .62); }
		  if (type == 2.) { float g0 = floor(q.x / .13), hg = h2(vec2(g0, shop)), low = .62 + .34 * h2(vec2(g0, 4.)); c = mix(vec3(.66, .58, .50), vec3(.50, .40, .36), step(.5, b)); if (q.y < 1.72 && q.y > low && hg > .12) { c = mix(vec3(.16, .18, .24), mix(vec3(.50, .17, .15), mix(vec3(.62, .55, .40), vec3(.22, .36, .33), step(.72, hg)), step(.48, hg)), step(.3, hg)); c *= .62 + .55 * sin(fract(q.x / .13) * 3.14); } c = mix(c, vec3(.30), step(abs(q.y - 1.76), .018)); }
		  if (type == 3.) { c = q.y < 1.2 ? mix(vec3(.60, .56, .48), vec3(.16, .15, .15), mod(floor(q.x / .16) + floor(q.y / .16), 2.)) : vec3(.34, .50, .46); vec2 m = vec2(fract(q.x / 1.9) - .5, q.y - 1.95); c = mix(c, mix(vec3(.72, .62, .40), vec3(.42, .20, .12), step(.24, abs(m.x))), step(abs(m.x), .27) * step(abs(m.y), .24)); c = mix(c, vec3(.56, .14, .12), step(abs(q.y - 1.26), .05)); }
		  if (type == 4.) { vec2 m = vec2(fract(q.x / .14) - .5, fract((q.y - .2) / .58)); float hb = h2(vec2(floor(q.x / .14), floor((q.y - .2) / .58))); c = vec3(.15, .085, .05); if (q.y > 1.1 && q.y < 2.7) { c = mix(vec3(.50, .24, .10), vec3(.12, .06, .04), m.y) * 1.5; float bottle = step(abs(m.x), m.y < .48 ? .34 : .12) * step(m.y, .50 + .25 * hb) * step(.1, hb); c = mix(c, mix(vec3(.10, .24, .12), mix(vec3(.50, .24, .06), vec3(.52, .50, .44), step(.72, hb)), step(.42, hb)) * (1.5 - m.y), bottle); } } }
		if (d.y < 0.) { float f = (.16 - o.y) / d.y; if (f < t) { t = f; q = o + d * f; vec2 g = floor(q.xz / .45); c = mix(vec3(.46, .42, .36), mix(vec3(.17, .15, .14), vec3(.38, .16, .12), step(.6, a)), mod(g.x + g.y, 2.) * step(.35, b)) * mix(.85, 1.05, h2(g)); } }
		else { float f = (3.5 - o.y) / max(d.y, 1e-3); if (f < t) { t = f; q = o + d * f; c = vec3(.62, .60, .55); shade = 1. + 2.4 * uNight * step(abs(fract(q.x / 2.2) - .5), .16) * step(abs(fract(q.z / 1.7) - .5), .1); } }
		// Aisles: two rows of stands with stock on them
		for (int j = 0; j < 2; j++) { float z0 = 1.75 + float(j) * 1.75;
			for (int i = -1; i <= 1; i++) {
				float cell = floor((o.x + d.x * (z0 / d.z)) / 2.5) + float(i), h = h2(vec2(cell, shop + float(j) * 5.)); if (h < .2 || type == 4. && j == 0) continue;
				vec3 lo = vec3(cell * 2.5 + .35 + h * .3, .16, z0), hi = lo + vec3(1.45 + h * .3, .75 + .55 * h, .62), inv = 1. / (d + vec3(1e-4)), p0 = (lo - o) * inv, p1 = (hi - o) * inv, n0 = min(p0, p1), n1 = max(p0, p1);
				float e = max(n0.x, max(n0.y, n0.z)), x = min(n1.x, min(n1.y, n1.z));
				if (e > 0. && e < x && e < t) { t = e; q = o + d * e; bool top = e == n0.y; vec2 s = top ? q.xz / vec2(.36, .31) : vec2(q.x + q.z, q.y) / vec2(.24, .36); vec2 id = floor(s), f = fract(s);
					vec3 goods = stock(h2(vec2(floor(id.x / 3.), id.y) + h * 40.), b), frame = vec3(.23, .18, .13);
					c = top ? mix(frame * 1.3, goods, step(.55, h2(id + h * 17.)) * step(.14, f.x) * step(.14, f.y)) : mix(frame, goods, step(.08, f.x) * step(.16, f.y) * step(f.y, .86)); shade = top ? 1.15 : .72;
					if (type == 1.) { vec2 m = vec2(fract((q.x + q.z) / .72) - .5, q.y - .62) * vec2(.72, 1.); float r = length(m); c = top ? vec3(.66, .68, .68) : mix(mix(vec3(.60, .63, .63), vec3(.30, .33, .35), step(r, .24)), vec3(.10, .15, .19), step(r, .17)); }
					if (type == 2.) c = top ? vec3(.36, .24, .16) : mix(vec3(.24, .16, .11), goods * 1.2, step(.2, f.y));
					if (type == 3.) c = top ? vec3(.58, .54, .46) : mix(vec3(.50, .11, .10), vec3(.34, .07, .07), step(.5, fract((q.x + q.z) * 5.))) * (q.y > hi.y - .07 ? 1.6 : 1.);
					if (type == 4.) c = top ? vec3(.30, .16, .08) : vec3(.16, .085, .045) * (.7 + .5 * step(.08, fract((q.x + q.z) * 2.)));
				} } }
		float inside = q.z;
		// The display just behind the pane
		{ float f = .42 / d.z; vec3 w = o + d * f; if (type != 1. && type != 3. && f < t && w.y > .1) { float k = floor(w.x / .52), h = h2(vec2(k, shop + 2.)), tall = .78 + .70 * h * step(.38, h); vec2 l = vec2(fract(w.x / .52) - .5, w.y);
			if (w.y < .74) { c = mix(vec3(.30, .20, .12), vec3(.46, .43, .38), step(.5, b)) * (.8 + .2 * step(.03, abs(fract(w.x / 1.1) - .5))); inside = .42; shade = 1.; }
			else if (type == 2.) { float K = floor(w.x / 1.35), H = h2(vec2(K, shop + 6.)), X = (fract(w.x / 1.35) - .5) * 1.35, y1 = w.y - .74, body = y1 < .62 ? .085 + .05 * step(.5, H) * (1. - y1) : y1 < 1.08 ? .13 + .05 * smoothstep(.72, 1.02, y1) : y1 < 1.14 ? .04 : .07; if (H > .25 && abs(X) < body && y1 < 1.34) { c = y1 > 1.08 ? vec3(.74, .66, .56) : mix(vec3(.16, .17, .22), mix(vec3(.55, .16, .15), mix(vec3(.66, .60, .46), vec3(.20, .36, .34), step(.75, H)), step(.5, H)), step(.62, y1)) ; c *= .7 + .6 * smoothstep(body, -body, X); inside = .42; shade = 1.3; } }
			else if (type == 0. && w.y < tall && abs(l.x) < .36 - .16 * smoothstep(tall - .22, tall, w.y) * step(.5, h)) { c = stock(h2(vec2(k, 11.)), b) * 1.15 + .02; c *= .75 + .5 * smoothstep(.35, -.35, l.x); inside = .42; shade = 1.25; } } }
		// Daylight reaches in from the street; lamps do the rest
		vec3 warm = type == 1. ? vec3(.80, .96, 1.) : type == 2. ? vec3(1., .88, .70) : type == 4. ? vec3(1., .52, .22) * .8 : type == 3. ? vec3(1., .80, .52) : mix(vec3(1., .78, .48), vec3(.86, .95, 1.), step(.72, b));
		float pool = .5 + .7 * exp(-3.5 * pow(abs(fract(q.x / 2.2) - .5) * 2., 2.));
		vec3 lit = vec3(.80, .86, .95) * day * (.10 + .55 * exp(-inside * .85)) + warm * mix(.16, 1.15, uNight) * pool * open + vec3(.03, .04, .06);
		// Too far off to make things out: let it settle to the shop's overall tone
		float blur = smoothstep(.035, .13, (fwidth(u0) + fwidth(vWorld.y)) / min(1., face * 1.35)); c = mix(c, mix(vec3(.27, .22, .17), stock(.1, b), .35), .88 * blur); shade = mix(shade, 1., blur); inside = mix(inside, 1.6, blur);
		room = c * lit * shade;
		// Bills and cards stuck to the glass
		{ vec2 g = vec2(u0 / .62, (vWorld.y - .62) / .72), id = floor(g), f = fract(g) - .5; float h = h2(id + shop * 3.); if (h > .93 && id.y < 2.5 && abs(f.x) < .28 && abs(f.y) < .33) { float line = step(.5, fract(f.y * 9.)) * step(abs(f.x), .2) * step(f.y, .08); room = mix(vec3(.75, .70, .58), vec3(.68, .30, .20), step(.95, h)) * (1. - .55 * line) * (vec3(.55) * day + uNight * vec3(.32, .25, .17) + .02); } }
	} else {
		vec2 size = vec2(2.5, 2.1), uv = vec2(u0, vWorld.y) / size, dir = vec2(dot(look, T), look.y) / size;
		dir += step(abs(dir), vec2(1e-4)) * 1e-4;
		vec2 cell = floor(uv), side = (step(0., dir) + cell - uv) / dir;
		float back = 3. / face, d = min(back, min(side.x, side.y));
		vec2 hit = uv + dir * d - cell, who = cell + floor(vec2(wallAt * .3, wallAt * .7));
		float deep = face * d / 3., a = h2(who), b = h2(who + 31.7), c = h2(who + 71.3);
		vec3 paint = mix(mix(vec3(.95, .74, .50), vec3(.86, .56, .40), step(.5, b)), vec3(.60, .72, .80), step(.8, c)), lamp = mix(vec3(1., .70, .36), vec3(.78, .90, 1.), step(.86, b));
		if (d == side.y) paint = dir.y > 0. ? vec3(1.05) : vec3(.30, .19, .12);
		else if (d == back) { paint *= 1. - .72 * step(hit.y, .24 + .2 * c) * step(.12 + .3 * a, hit.x) * step(hit.x, .55 + .4 * b); paint = mix(paint, vec3(.25, .3, .4) + .4 * vec3(a, b, c), step(.55, hit.y) * step(hit.y, .8) * step(.3 + .3 * c, hit.x) * step(hit.x, .5 + .3 * c)); }
		vec3 bulb = vec3(hit.x - .5, (hit.y - .95) * .9, deep - .5); float fall = 1. / (.5 + 5. * dot(bulb, bulb)), on = step(.60, a) * smoothstep(0., .35, uNight);
		room = paint * mix(vec3(.05, .06, .08) + day * vec3(.11, .12, .14) * exp(-deep * 1.6), lamp * vec3(1., .86, .66) * (.12 + fall * .55) * mix(.5, 1.15, b), on);
		vec2 w = fract(uv); float cloth = min(1., step(.45, c) * (step(w.x, .2) + step(.8, w.x)) + step(.70, b) * step(.35 + .5 * a, w.y));
		room = mix(room, (vec3(.62, .54, .44) + .22 * vec3(b, a, c)) * (mix(.09, .6, on) + .34 * day) * (.8 + .2 * sin(w.x * 90.)), cloth);
	}
	vec3 R = reflect(look, normalize(N + (vec3(n2(vWorld.xz * .8 + vWorld.y), n2(vWorld.zy * .9), n2(vWorld.xy * .7)) - .5) * .035));
	float up = max(R.y, 0.);
	vec3 sky = mix(mix(uSkyLow, uSkyMid, smoothstep(0., .2, up)), uSkyTop, smoothstep(.15, .6, up));
	sky = mix(vec3(.20, .18, .16) * mix(1., .12, uNight) * (.6 + .8 * n2(vWorld.xy * .6 + vWorld.zz * .6)), sky, smoothstep(-.06, .1, R.y));
	if (uLive > .01) sky = mix(sky, min(textureLod(uStreet, R, 1.).rgb, vec3(6.)), .85 * uLive);
	sky += uSunCol * pow(max(dot(R, uSunDir), 0.), 260.) * 5. * (1. - uNight * .7);
	float glance = mix(.13, .07, uNight) + .87 * pow(1. - face, 4.);
	totalEmissiveRadiance += gGlass * mix(room, sky, min(.92, glance)) * mix(1., .72 + .4 * n2(vWorld.xy * 2.3 + vWorld.zz), .5);
	diffuseColor.rgb *= 1. - gGlass;
}`;
