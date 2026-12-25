// Time of day. Each job picks one in data/jobs.json ("time_of_day"). Press T in game to cycle.
// night: 0 to 1, how much windows, lamps, beams and road reflections light up.
// sunDir points at the sun. It sits ahead and to the side of the main road, so things are lit from behind and across.
export const TIMES = {
	day: {
		skyTop: 0x3f8fe0, skyMid: 0x9ccdf2, horizon: 0xf4e3c4, fog: 0xbfd3dc, fogDensity: 0.0042,
		sun: 0xffe2b0, sunIntensity: 6.2, sunDir: [-24, 24, 13], skyLight: 0x86b4f2, groundLight: 0x8f9a52, fill: 0.95,
		env: 0.5, exposure: 1.02, shafts: 0.8, night: 0, reflect: 0.06, bloom: 0.14, grass: 0x6d9a4e, hills: 0x5f8a48,
	},
	dusk: {
		skyTop: 0x3f66b4, skyMid: 0xf0a878, horizon: 0xffd48a, fog: 0xbb9f90, fogDensity: 0.0038,
		sun: 0xffa652, sunIntensity: 9.5, sunDir: [-27, 14.5, 13], skyLight: 0x86a0e6, groundLight: 0x9a7a58, fill: 1.6,
		env: 0.6, exposure: 1.15, shafts: 1.5, night: 0.5, reflect: 0.26, bloom: 0.26, grass: 0x739c4c, hills: 0x6b6a5c,
	},
	night: {
		skyTop: 0x070c24, skyMid: 0x1e2458, horizon: 0x5a3f86, fog: 0x232a5c, fogDensity: 0.0068,
		sun: 0x86a4ff, sunIntensity: 1.5, sunDir: [-22, 24, 15], skyLight: 0x3a52a8, groundLight: 0x1c2038, fill: 0.85,
		env: 0.4, exposure: 1.3, shafts: 0.12, night: 1, reflect: 0.85, rain: true, bloom: 0.36, grass: 0x3f6f4c, hills: 0x27345a,
	},
};
