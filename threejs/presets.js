// Lighting presets, ported from main.gd. Change PRESET_ACTIVE to try the others.
export const PRESETS = {
	dusk_clear: {
		sky_top: "#1B2A4A",
		sky_horizon: "#E8934A",
		fill: "#4A5E8A",
		fog: "#C88A5A",
		key: "#F2B36B",
		sun_elevation: 18.0,
		fog_density: 0.008,
	},
	last_light: {
		sky_top: "#14213D",
		sky_horizon: "#E0956A",
		fill: "#33456B",
		fog: "#6B6F86",
		key: "#E0956A",
		sun_elevation: 8.0,
		fog_density: 0.014,
	},
	blue_hour: {
		sky_top: "#0B1426",
		sky_horizon: "#3A4E74",
		fill: "#1B2A4A",
		fog: "#2A3550",
		key: "#B8C4E0",
		sun_elevation: 3.0,
		fog_density: 0.02,
	},
};
export const PRESET_ACTIVE = "dusk_clear";
