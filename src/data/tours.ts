import type {
	ComboboxOption,
	Departure,
	ItineraryDay,
	RouteStop,
	Tone,
} from "../components/wayfare/index.ts";
import { normalize } from "../components/wayfare/lib.ts";
import { AGENCY } from "./agency.ts";
import { PHOTOS, type StockPhoto } from "./photos.ts";

// Sample data standing in for the database. Shapes match what the backend will return.
export type TourType =
	| "playa"
	| "vino"
	| "naturaleza"
	| "ciudad"
	| "estancias"
	| "carnaval";
export type Tour = {
	id: string;
	title: string;
	place: string;
	region: string;
	keywords: string;
	coords: string;
	lat: number;
	lng: number;
	days: number;
	groupSize: number;
	pace?: string;
	price: number;
	rating: string;
	reviews: number;
	tone: Tone;
	types: TourType[];
	badge?: "new" | "guaranteed" | "few";
	soldOut?: boolean;
	months: string[];
	spots: number;
};

const ALL_MONTHS = [
	"2026-11",
	"2026-12",
	"2027-01",
	"2027-02",
	"2027-03",
	"2027-04",
	"2027-05",
	"2027-06",
	"2027-07",
	"2027-08",
	"2027-09",
	"2027-10",
];
const SUMMER = ["2026-12", "2027-01", "2027-02", "2027-03"];

type Raw = Omit<Tour, "lat" | "lng">;
const RAW: Raw[] = [
	{
		id: "colonia",
		title: "Colonia y Carmelo, entre viñedos",
		place: "Colonia",
		region: "Colonia",
		keywords: "Colonia del Sacramento Carmelo Barrio Histórico",
		coords: "34.47° S 57.84° W",
		days: 3,
		groupSize: 14,
		price: 490,
		rating: "4.9",
		reviews: 128,
		tone: "brand",
		types: ["vino", "ciudad"],
		badge: "new",
		months: SUMMER,
		spots: 3,
	},
	{
		id: "polonio",
		title: "Cabo Polonio sin apuro",
		place: "Rocha",
		region: "Rocha",
		keywords: "Cabo Polonio Valizas",
		coords: "34.40° S 53.78° W",
		days: 2,
		groupSize: 12,
		price: 320,
		rating: "4.8",
		reviews: 211,
		tone: "lagoon",
		types: ["playa", "naturaleza"],
		badge: "guaranteed",
		months: [...SUMMER, "2027-04"],
		spots: 8,
	},
	{
		id: "tannat",
		title: "Ruta del Tannat",
		place: "Canelones",
		region: "Canelones",
		keywords: "bodegas Canelones Progreso",
		coords: "34.52° S 56.28° W",
		days: 1,
		groupSize: 16,
		price: 95,
		rating: "5.0",
		reviews: 64,
		tone: "sky",
		types: ["vino"],
		months: ALL_MONTHS,
		spots: 12,
	},
	{
		id: "punta",
		title: "Punta del Este y José Ignacio",
		place: "Maldonado",
		region: "Maldonado",
		keywords: "Punta del Este José Ignacio Casapueblo",
		coords: "34.96° S 54.95° W",
		days: 2,
		groupSize: 14,
		price: 380,
		rating: "4.7",
		reviews: 97,
		tone: "citron",
		types: ["playa", "ciudad"],
		badge: "few",
		months: ["2026-12", "2027-01", "2027-02"],
		spots: 2,
	},
	{
		id: "cuervos",
		title: "Quebrada de los Cuervos",
		place: "Treinta y Tres",
		region: "Sierras",
		keywords: "Treinta y Tres quebrada senderismo",
		coords: "32.93° S 54.45° W",
		days: 2,
		groupSize: 10,
		pace: "Activo",
		price: 280,
		rating: "4.9",
		reviews: 52,
		tone: "lagoon",
		types: ["naturaleza"],
		months: ["2027-03", "2027-04", "2027-05"],
		spots: 6,
	},
	{
		id: "mvd",
		title: "Montevideo a pie: Ciudad Vieja y Mercado",
		place: "Montevideo",
		region: "Montevideo",
		keywords: "Montevideo Ciudad Vieja Mercado del Puerto rambla",
		coords: "34.91° S 56.21° W",
		days: 1,
		groupSize: 16,
		price: 45,
		rating: "4.8",
		reviews: 340,
		tone: "ink",
		types: ["ciudad"],
		months: ALL_MONTHS,
		spots: 14,
	},
	{
		id: "termas",
		title: "Termas de Salto en familia",
		place: "Salto",
		region: "Norte",
		keywords: "Salto Daymán Arapey termas",
		coords: "31.38° S 57.96° W",
		days: 3,
		groupSize: 14,
		price: 410,
		rating: "4.6",
		reviews: 88,
		tone: "sky",
		types: ["naturaleza"],
		months: ["2027-05", "2027-06", "2027-07"],
		spots: 9,
	},
	{
		id: "estancia",
		title: "Una estancia en Tacuarembó",
		place: "Tacuarembó",
		region: "Norte",
		keywords: "Tacuarembó estancia gaucho",
		coords: "31.71° S 55.98° W",
		days: 2,
		groupSize: 10,
		price: 350,
		rating: "4.9",
		reviews: 41,
		tone: "brand",
		types: ["estancias", "naturaleza"],
		soldOut: true,
		months: ["2027-01", "2027-02"],
		spots: 0,
	},
	{
		id: "llamadas",
		title: "Carnaval y Llamadas en Barrio Sur",
		place: "Montevideo",
		region: "Montevideo",
		keywords: "Montevideo carnaval candombe Barrio Sur Palermo",
		coords: "34.91° S 56.19° W",
		days: 1,
		groupSize: 16,
		price: 60,
		rating: "5.0",
		reviews: 76,
		tone: "citron",
		types: ["carnaval", "ciudad"],
		badge: "few",
		months: ["2027-01", "2027-02"],
		spots: 2,
	},
	{
		id: "piriapolis",
		title: "Piriápolis y el Cerro San Antonio",
		place: "Maldonado",
		region: "Maldonado",
		keywords: "Piriápolis",
		coords: "34.86° S 55.27° W",
		days: 1,
		groupSize: 14,
		price: 70,
		rating: "4.6",
		reviews: 58,
		tone: "sky",
		types: ["playa", "ciudad"],
		months: SUMMER,
		spots: 10,
	},
	{
		id: "garzon",
		title: "Laguna Garzón y bodegas de Garzón",
		place: "Maldonado",
		region: "Maldonado",
		keywords: "Garzón José Ignacio laguna",
		coords: "34.78° S 54.57° W",
		days: 1,
		groupSize: 12,
		price: 180,
		rating: "4.9",
		reviews: 44,
		tone: "lagoon",
		types: ["vino", "naturaleza"],
		months: ALL_MONTHS,
		spots: 8,
	},
	{
		id: "santateresa",
		title: "Santa Teresa y Punta del Diablo",
		place: "Rocha",
		region: "Rocha",
		keywords: "Santa Teresa Punta del Diablo fortaleza",
		coords: "33.97° S 53.55° W",
		days: 3,
		groupSize: 14,
		price: 420,
		rating: "4.8",
		reviews: 73,
		tone: "citron",
		types: ["playa", "naturaleza"],
		months: ["2026-12", "2027-01", "2027-02"],
		spots: 5,
	},
	{
		id: "lunarejo",
		title: "Valle del Lunarejo",
		place: "Rivera",
		region: "Norte",
		keywords: "Rivera Lunarejo senderismo",
		coords: "31.15° S 55.90° W",
		days: 3,
		groupSize: 10,
		pace: "Activo",
		price: 390,
		rating: "4.9",
		reviews: 29,
		tone: "ink",
		types: ["naturaleza"],
		badge: "guaranteed",
		months: ["2027-03", "2027-04", "2027-05"],
		spots: 7,
	},
	{
		id: "minas",
		title: "Minas y el Cerro Arequita",
		place: "Lavalleja",
		region: "Sierras",
		keywords: "Minas Lavalleja Arequita sierras",
		coords: "34.37° S 55.24° W",
		days: 2,
		groupSize: 12,
		price: 260,
		rating: "4.7",
		reviews: 35,
		tone: "sky",
		types: ["naturaleza"],
		months: ["2027-03", "2027-04", "2027-05", "2027-06"],
		spots: 10,
	},
	{
		id: "costaeste",
		title: "Costa Este completa, de Punta a Polonio",
		place: "Rocha",
		region: "Rocha",
		keywords: "Punta del Este José Ignacio La Paloma Cabo Polonio",
		coords: "34.50° S 54.30° W",
		days: 5,
		groupSize: 12,
		price: 890,
		rating: "4.9",
		reviews: 61,
		tone: "brand",
		types: ["playa", "naturaleza"],
		months: ["2027-01", "2027-02"],
		spots: 4,
	},
];

// Positions come from the coords label ("34.47° S 57.84° W") so the map and the cards never disagree.
export const TOURS: Tour[] = RAW.map((t) => {
	const m = t.coords.match(/([\d.]+)° S ([\d.]+)° W/) as RegExpMatchArray;
	return { ...t, lat: -Number.parseFloat(m[1]), lng: -Number.parseFloat(m[2]) };
});

export const TYPES: { value: TourType; label: string }[] = [
	{ value: "playa", label: "Playa" },
	{ value: "vino", label: "Vino y bodegas" },
	{ value: "naturaleza", label: "Naturaleza" },
	{ value: "ciudad", label: "Ciudad" },
	{ value: "estancias", label: "Estancias" },
	{ value: "carnaval", label: "Carnaval" },
];
export const REGIONS = [
	"Montevideo",
	"Canelones",
	"Colonia",
	"Maldonado",
	"Rocha",
	"Sierras",
	"Norte",
];

export function tourText(t: Tour) {
	return normalize(`${t.title} ${t.place} ${t.region} ${t.keywords}`);
}

const DESTINOS = [
	"Montevideo",
	"Colonia del Sacramento",
	"Carmelo",
	"Punta del Este",
	"José Ignacio",
	"Piriápolis",
	"Cabo Polonio",
	"Punta del Diablo",
	"Santa Teresa",
	"Minas",
	"Termas de Salto",
	"Tacuarembó",
	"Valle del Lunarejo",
];

// Suggestions for the destination search: places that have tours (with counts), then tours.
export const SUGGEST: ComboboxOption[] = [
	...DESTINOS.map((d) => ({
		d,
		n: TOURS.filter((t) => tourText(t).includes(normalize(d))).length,
	}))
		.filter((x) => x.n > 0)
		.map((x) => ({
			label: x.d,
			group: "Destinos",
			icon: "pin" as const,
			hint: x.n === 1 ? "1 tour" : `${x.n} tours`,
		})),
	...TOURS.map((t) => ({
		label: t.title,
		group: "Tours",
		icon: "route" as const,
		hint: t.place,
		keywords: t.keywords,
		value: t.id,
	})),
];

export function getTour(id: string) {
	return TOURS.find((t) => t.id === id);
}

// ---- Tour detail ----
export type TourDetail = {
	tour: Tour;
	intro: string;
	facts: { icon: "clock" | "users" | "bus" | "globe" | "sun"; text: string }[];
	departures: Departure[];
	stops: RouteStop[];
	itinerary: (ItineraryDay & { stop: number })[];
	photos: StockPhoto[];
	included: string[];
	excluded: string[];
	/** `map`: what to search on the map ("Abrir en el mapa"). */
	meeting: { title: string; text: string; map: string };
	faq: { title: string; content: string }[];
	reviews: {
		quote: string;
		name: string;
		origin: string;
		date: string;
		rating: number;
	}[];
	childPrice: number;
	installments: number;
	waitingCount?: number;
};

const MVD: RouteStop = {
	name: "Montevideo",
	lat: -34.906,
	lng: -56.191,
	day: "Salida",
};
const FAQ = [
	{
		title: "¿Qué pasa si llueve?",
		content: AGENCY.policy.weather,
	},
	{
		title: "¿Puedo pagar en pesos o en cuotas?",
		content: `Sí: pesos o dólares, hasta ${AGENCY.policy.installments} cuotas sin recargo con tarjeta, Mercado Pago, transferencia o efectivo en Abitab y Redpagos.`,
	},
	{
		title: "¿Cuál es la política de cancelación?",
		content: AGENCY.policy.cancellation,
	},
	{
		title: "¿Es accesible para personas con movilidad reducida?",
		content:
			"El minibús y los alojamientos sí. Algunos caminos son irregulares: escribinos y adaptamos el recorrido.",
	},
];
const pad = (n: number) => String(n).padStart(2, "0");
function addDays(iso: string, n: number) {
	const [y, m, d] = iso.split("-").map(Number);
	const dt = new Date(y, m - 1, d + n);
	return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

// One departure per month the tour runs (from this month on). Dates and statuses are sample data.
function departuresFor(t: Tour): Departure[] {
	const months = t.months.filter((m) => m >= "2026-11");
	return months.map((m, i) => {
		const date = `${m}-${pad(8 + 7 * (i % 3))}`;
		const status: Departure["status"] = t.soldOut
			? "soldout"
			: i === 0 && t.badge === "guaranteed"
				? "guaranteed"
				: i === 0 && t.badge === "few"
					? "few"
					: "available";
		return {
			id: `${t.id}-${i + 1}`,
			date,
			endDate: t.days > 1 ? addDays(date, t.days - 1) : undefined,
			price: t.price + (i === 1 ? 30 : 0),
			status,
			spotsLeft: status === "few" ? t.spots : undefined,
		};
	});
}

const COLONIA: Partial<TourDetail> = {
	intro:
		"Tres días por el oeste: el Barrio Histórico de Colonia cuando se van los paseos del día, y Carmelo entre bodegas familiares, el río y bicicletas. Vamos en minibús desde Montevideo con un guía de la zona.",
	departures: [
		{
			id: "colonia-1",
			date: "2027-01-08",
			endDate: "2027-01-10",
			price: 490,
			status: "guaranteed",
		},
		{
			id: "colonia-2",
			date: "2027-01-15",
			endDate: "2027-01-17",
			price: 520,
			status: "few",
			spotsLeft: 3,
		},
		{ id: "colonia-3", date: "2027-01-22", endDate: "2027-01-24", price: 490 },
		{
			id: "colonia-4",
			date: "2027-02-12",
			endDate: "2027-02-14",
			price: 560,
			status: "soldout",
		},
	],
	stops: [
		MVD,
		{
			name: "Colonia del Sacramento",
			lat: -34.471,
			lng: -57.844,
			day: "Día 1",
		},
		{ name: "Carmelo", lat: -34.0, lng: -58.284, day: "Días 2–3" },
	],
	itinerary: [
		{
			stop: 1,
			place: "Colonia del Sacramento",
			title: "El Barrio Histórico al atardecer",
			text: "Salimos a las 7:30 h desde Tres Cruces. Caminata por las calles de piedra, el faro y la puesta de sol en el río.",
			stay: "Posada en el Barrio Histórico",
		},
		{
			stop: 2,
			place: "Carmelo",
			title: "Bodegas y almuerzo entre viñedos",
			text: "Dos bodegas familiares con degustación de Tannat y almuerzo largo en el campo.",
			stay: "Hotel de campo en Carmelo",
		},
		{
			stop: 2,
			place: "Carmelo → Montevideo",
			title: "Puerto de yates y regreso",
			text: "Mañana libre en bici por la costa. Llegamos a Montevideo cerca de las 19 h.",
		},
	],
	photos: PHOTOS.colonia,
	included: [
		"Traslados en minibús desde Montevideo",
		"2 noches con desayuno",
		"Guía en español, inglés y portugués",
		"Degustación en dos bodegas",
		"Almuerzo del día 2",
	],
	excluded: ["Cenas", "Seguro de viaje", "Alquiler de bicicletas (U$S 10)"],
	reviews: [
		{
			rating: 5,
			quote:
				"Colonia en grupo chico fue otra cosa. Nadie corriendo y el guía conocía a todo el pueblo.",
			name: "Lucía Fernández",
			origin: "Buenos Aires",
			date: "Enero 2027",
		},
		{
			rating: 5,
			quote:
				"Las bodegas de Carmelo fueron lo mejor. Volvimos con vino y ganas de repetir.",
			name: "Ana Rodríguez",
			origin: "Montevideo",
			date: "Febrero 2027",
		},
	],
};

/** A tour's scheduled departures. Cards, search filters and the booking panel all read this list. */
export function departuresOf(t: Tour): Departure[] {
	return t.id === "colonia" && COLONIA.departures
		? COLONIA.departures
		: departuresFor(t);
}

export function getTourDetail(id: string): TourDetail | undefined {
	const t = getTour(id);
	if (!t) return undefined;
	const base: TourDetail = {
		tour: t,
		intro: `${t.days === 1 ? "Un día" : `${t.days} días`} en ${t.place} con un guía de la zona, en grupo de hasta ${t.groupSize} personas. Salimos desde Montevideo en minibús.`,
		facts: [
			{
				icon: "clock",
				text:
					t.days === 1
						? "1 día"
						: `${t.days} días, ${t.days - 1} ${t.days - 1 === 1 ? "noche" : "noches"}`,
			},
			{ icon: "users", text: `Hasta ${t.groupSize} personas` },
			{ icon: "bus", text: "Traslado en minibús" },
			{ icon: "globe", text: "Guía en español, inglés y portugués" },
			{
				icon: "sun",
				text: t.pace === "Activo" ? "Ritmo activo" : "Ritmo tranquilo",
			},
		],
		departures: departuresOf(t),
		stops: [
			MVD,
			{
				name: t.place,
				lat: t.lat,
				lng: t.lng,
				day: t.days === 1 ? "Día 1" : `Días 1–${t.days}`,
			},
		],
		itinerary: Array.from({ length: t.days }, (_, i) => ({
			stop: 1,
			place: t.place,
			title:
				i === 0
					? `Llegada a ${t.place}`
					: i === t.days - 1
						? "Último paseo y regreso"
						: `Un día completo en ${t.place}`,
			text:
				i === 0
					? "Salimos a las 7:30 h desde Tres Cruces y llegamos para el almuerzo."
					: i === t.days - 1
						? "Mañana libre y regreso a Montevideo por la tarde."
						: "Recorrido con el guía y tarde libre.",
			stay: i < t.days - 1 ? `Alojamiento en ${t.place}` : undefined,
		})),
		photos: PHOTOS[t.id],
		included: [
			"Traslados en minibús desde Montevideo",
			...(t.days > 1
				? [
						`${t.days - 1} ${t.days - 1 === 1 ? "noche" : "noches"} con desayuno`,
					]
				: []),
			"Guía en español, inglés y portugués",
		],
		excluded: ["Comidas no indicadas", "Seguro de viaje"],
		meeting: {
			title: "Terminal Tres Cruces, puerta 2 · 7:30 h",
			text: "Bv. Artigas 1825, Montevideo. Llegá 15 minutos antes.",
			map: "Terminal Tres Cruces, Montevideo",
		},
		faq: FAQ,
		reviews: [
			{
				rating: 5,
				quote: `${t.place} con un grupo chico fue la mejor decisión. Todo muy bien organizado.`,
				name: "Martina Pereira",
				origin: "Montevideo",
				date: "Abril 2027",
			},
		],
		childPrice: Math.round(t.price * 0.7),
		installments: AGENCY.policy.installments,
		waitingCount: t.soldOut ? 12 : undefined,
	};
	if (id === "colonia")
		return {
			...base,
			...COLONIA,
			meeting: {
				title: "Terminal Tres Cruces, puerta 2 · 7:30 h",
				text: "Bv. Artigas 1825, Montevideo. Si venís del interior, te esperamos en Colonia a las 10:00 h.",
				map: "Terminal Tres Cruces, Montevideo",
			},
			childPrice: 350,
		} as TourDetail;
	return base;
}

export function related(t: Tour, n = 3) {
	return TOURS.filter(
		(x) =>
			x.id !== t.id &&
			!x.soldOut &&
			(x.region === t.region || x.types.some((y) => t.types.includes(y))),
	).slice(0, n);
}
