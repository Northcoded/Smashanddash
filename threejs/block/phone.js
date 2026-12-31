// Is this a phone? Phones get smaller pictures (assets/phone, made by tools/phone/shrink.mjs), the light settings and touch controls.
// ?phone=1 or ?phone=0 decides it by hand.
const here = typeof location !== 'undefined' && typeof matchMedia !== 'undefined', asked = here ? new URLSearchParams(location.search).get('phone') : null;
export const phone = here && (asked !== null ? asked !== '0' : matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0);
export const asset = (path) => new URL((phone ? './assets/phone/' : './assets/') + path, import.meta.url).href;

// How far the camera has to step back so an upright screen still shows the whole street
export const zoomFor = (aspect) => Math.max(.5, Math.min(1, aspect / .92));

// "E / A  GET OUT   •   G / Y  SEND CREW" says what the two buttons do. On a phone that belongs on the buttons
export function prompts(text) {
	const out = { act: '', send: '', rest: [] };
	for (const part of text.split('•').map((s) => s.trim()).filter(Boolean)) { const m = /^(E \/ A|G \/ Y)\s+(.+)$/.exec(part); if (!m) out.rest.push(part); else out[m[1][0] === 'E' ? 'act' : 'send'] = m[2]; }
	return { ...out, rest: out.rest.join('  •  ') };
}
