// Time of day. Each job picks one in data/jobs.json ("time_of_day"). Press T in game to cycle.
// night: 0 to 1, how much windows, lamps, beams and road reflections light up.
export const TIMES = {
	day: {
		skyTop: 0x5aa6ea, skyMid: 0xa9d6f5, horizon: 0xf2dfc0, fog: 0xe0dccb, fogDensity: 0.005,
		sun: 0xffd9a0, sunIntensity: 3.9, sunDir: [-20, 19, -16], skyLight: 0xbcd8ff, groundLight: 0x9ab070, fill: 1.35,
		env: 0.35, exposure: 1.0, night: 0, reflect: 0.05, bloom: 0.12, grass: 0x6f9f55,
	},
	dusk: {
		skyTop: 0x3a5aa8, skyMid: 0xf09a7a, horizon: 0xffcf85, fog: 0xe3a681, fogDensity: 0.0042,
		sun: 0xffa254, sunIntensity: 4.6, sunDir: [-26, 12, -12], skyLight: 0x9db0ee, groundLight: 0x8a7a60, fill: 1.25,
		env: 0.25, exposure: 1.1, night: 0.65, reflect: 0.3, bloom: 0.25, grass: 0x7fae5c,
	},
	night: {
		skyTop: 0x0b1234, skyMid: 0x2b2a66, horizon: 0x7a4a8c, fog: 0x33306a, fogDensity: 0.0062,
		sun: 0x8fa6ff, sunIntensity: 1.0, sunDir: [-20, 22, -14], skyLight: 0x4a62b8, groundLight: 0x262c4c, fill: 0.9,
		env: 0.15, exposure: 1.2, night: 1, reflect: 0.85, rain: true, bloom: 0.34, grass: 0x34704f,
	},
};
