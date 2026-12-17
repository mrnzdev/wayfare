export type Currency = "USD" | "UYU";

// A departure can take a group of n: not sold out, and enough spots left (no count means plenty).
export function hasRoom(d: { status?: string; spotsLeft?: number }, n: number) {
	return (
		d.status !== "soldout" && (d.spotsLeft ?? Number.POSITIVE_INFINITY) >= n
	);
}

// Uruguayan conventions: $ for pesos (the site's currency), U$S for dollars, dot as thousands separator.
export function formatMoney(n: number | string, currency?: Currency) {
	if (typeof n !== "number") return n;
	return (currency === "USD" ? "U$S " : "$ ") + formatNumber(n);
}

/** "1.248": dot thousands, also for 4 digits (Intl's es locales leave those ungrouped). */
export function formatNumber(n: number) {
	return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

const dateFmt = new Intl.DateTimeFormat("es-UY", {
	weekday: "short",
	day: "numeric",
	month: "short",
});
export function formatDate(iso: string) {
	const [y, m, d] = iso.split("-").map(Number);
	return dateFmt.format(new Date(y, m - 1, d)).replace(/[.,]/g, "");
}

/** A trip's dates, the month said once when it's the same: "vie 8 – dom 10 ene", "sáb 30 ene – lun 1 feb". */
export function formatDates(from: string, to?: string) {
	const a = formatDate(from);
	if (!to) return a;
	const b = formatDate(to);
	return `${from.slice(0, 7) === to.slice(0, 7) ? a.replace(/ \S+$/, "") : a} – ${b}`;
}

export const isoToDate = (iso: string) => {
	const [y, m, d] = iso.split("-").map(Number);
	return new Date(y, m - 1, d);
};
export const dateToIso = (d: Date) =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const shortFmt = new Intl.DateTimeFormat("es-UY", {
	day: "numeric",
	month: "short",
});
/** "2–6 ene", "28 ene – 3 feb", or one day ("8 ene"). */
export function formatRange(from: string, to?: string) {
	return shortFmt
		.formatRange(isoToDate(from), isoToDate(to || from))
		.replace(/\./g, "")
		.replace(/ de /g, " ")
		.replace(/\s*–\s*/, " – "); // Intl uses thin spaces, which vary by ICU version
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function plural(n: number, one: string, many: string) {
	return `${n} ${n === 1 ? one : many}`;
}

export function decimal(n: number | string) {
	return String(n).replace(".", ",");
}

// Accent- and case-insensitive text for matching ("jose ignacio" finds "José Ignacio").
export function normalize(s?: string) {
	return String(s || "")
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase();
}

/** A map search for a place (meeting points). */
export function mapsHref(query: string) {
	return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function waHref(phone?: string, message?: string) {
	return `https://wa.me/${String(phone || "").replace(/\D/g, "")}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
