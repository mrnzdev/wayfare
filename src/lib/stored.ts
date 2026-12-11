// Small lists kept on this device (localStorage): the traveller's own bookings and saved tours.
// No account needed; a booking found by code + email is added here too.
import { useCallback, useSyncExternalStore } from "react";

const EVENT = "wf:stored";
const MAX = 50;

function read(key: string): string[] {
	try {
		const v = JSON.parse(localStorage.getItem(key) ?? "[]");
		return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
	} catch {
		return [];
	}
}

function write(key: string, list: string[]) {
	try {
		localStorage.setItem(key, JSON.stringify(list.slice(0, MAX)));
	} catch {
		// Private mode or full storage: the list just isn't kept.
	}
	window.dispatchEvent(new Event(EVENT));
}

/** Put `id` first in the list (newest first, no repeats). */
export function remember(key: string, id: string) {
	write(key, [id, ...read(key).filter((x) => x !== id)]);
}

export function forget(key: string, id: string) {
	write(
		key,
		read(key).filter((x) => x !== id),
	);
}

export const TRIPS = "wf:trips";
export const SAVED = "wf:saved";

const subscribe = (cb: () => void) => {
	window.addEventListener(EVENT, cb);
	// Other tabs.
	window.addEventListener("storage", cb);
	return () => {
		window.removeEventListener(EVENT, cb);
		window.removeEventListener("storage", cb);
	};
};

// Snapshots must be stable between changes: cache by the raw string.
const cache = new Map<string, { raw: string | null; list: string[] }>();
function snapshot(key: string) {
	const raw = localStorage.getItem(key);
	const hit = cache.get(key);
	if (hit && hit.raw === raw) return hit.list;
	const list = read(key);
	cache.set(key, { raw, list });
	return list;
}

/** The list, or null while rendering on the server / before hydration (the device isn't known yet). */
export function useStored(key: string): string[] | null {
	return useSyncExternalStore(
		subscribe,
		useCallback(() => snapshot(key), [key]),
		() => null,
	);
}
