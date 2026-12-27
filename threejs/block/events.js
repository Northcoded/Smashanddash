// One-way gameplay notifications. Consumers can subscribe before the scene loads.
export const events = new EventTarget();
export function emit(type, detail) {
	events.dispatchEvent(new CustomEvent(type, { detail }));
}
export const point = ({ x, y, z }) => ({ x, y, z });
