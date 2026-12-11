// Sample catalog (prices in pesos) standing in for an agency's own tours: scripts/seed.ts writes it to the local D1
// database, and the tests run on it. Never seeded in production.

import type { Departure } from "../components/wayfare/booking.tsx";
import type { RouteStop } from "../components/wayfare/tour.tsx";
import {
	assembleTour,
	parseCoords,
	type TourContent,
	type TourData,
} from "../lib/catalog.ts";

// The sample's own shorthand: a badge and months it runs, from which departures are generated.
type Raw = Omit<TourData, "isNew"> & {
	id: string;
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
		price: 19600,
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
		price: 12800,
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
		price: 3800,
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
		price: 15200,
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
		price: 11200,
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
		price: 1800,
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
		price: 16400,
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
		price: 14000,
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
		price: 2400,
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
		price: 2800,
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
		price: 7200,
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
		price: 16800,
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
		price: 15600,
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
		price: 10400,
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
		price: 35600,
		rating: "4.9",
		reviews: 61,
		tone: "brand",
		types: ["playa", "naturaleza"],
		months: ["2027-01", "2027-02"],
		spots: 4,
	},
];

const MVD: RouteStop = {
	name: "Montevideo",
	lat: -34.906,
	lng: -56.191,
	day: "Salida",
};
const pad = (n: number) => String(n).padStart(2, "0");
function addDays(iso: string, n: number) {
	const [y, m, d] = iso.split("-").map(Number);
	const dt = new Date(y, m - 1, d + n);
	return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

// One departure per month the tour runs (from this month on). Dates and statuses are sample data.
function departuresFor(t: Raw): Departure[] {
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
			price: t.price + (i === 1 ? 1200 : 0),
			status,
			spotsLeft: status === "few" ? t.spots : undefined,
		};
	});
}

const COLONIA: Partial<TourContent> & { departures: Departure[] } = {
	intro:
		"Tres días por el oeste: el Barrio Histórico de Colonia cuando se van los paseos del día, y Carmelo entre bodegas familiares, el río y bicicletas. Vamos en minibús desde Montevideo con un guía de la zona.",
	departures: [
		{
			id: "colonia-1",
			date: "2027-01-08",
			endDate: "2027-01-10",
			price: 19600,
			status: "guaranteed",
		},
		{
			id: "colonia-2",
			date: "2027-01-15",
			endDate: "2027-01-17",
			price: 20800,
			status: "few",
			spotsLeft: 3,
		},
		{
			id: "colonia-3",
			date: "2027-01-22",
			endDate: "2027-01-24",
			price: 19600,
		},
		{
			id: "colonia-4",
			date: "2027-02-12",
			endDate: "2027-02-14",
			price: 22400,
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
	included: [
		"Traslados en minibús desde Montevideo",
		"2 noches con desayuno",
		"Guía en español, inglés y portugués",
		"Degustación en dos bodegas",
		"Almuerzo del día 2",
	],
	excluded: ["Cenas", "Seguro de viaje", "Alquiler de bicicletas ($ 400)"],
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

function contentFor(t: Raw): TourContent {
	const pos = parseCoords(t.coords) ?? { lat: -34.9, lng: -56.2 };
	const base: TourContent = {
		intro: `${t.days === 1 ? "Un día" : `${t.days} días`} en ${t.place} con un guía de la zona, en grupo de hasta ${t.groupSize} personas. Salimos desde Montevideo en minibús.`,
		stops: [
			MVD,
			{
				name: t.place,
				...pos,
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
		waitingCount: t.soldOut ? 12 : undefined,
	};
	if (t.id !== "colonia") return base;
	const { departures: _, ...colonia } = COLONIA;
	return {
		...base,
		...colonia,
		meeting: {
			title: "Terminal Tres Cruces, puerta 2 · 7:30 h",
			text: "Bv. Artigas 1825, Montevideo. Si venís del interior, te esperamos en Colonia a las 10:00 h.",
			map: "Terminal Tres Cruces, Montevideo",
		},
		childPrice: 14000,
	};
}

/** The sample catalog as database rows. */
export const SAMPLE = RAW.map((r) => {
	const { id, badge, soldOut: _s, months: _m, spots: _p, ...rest } = r;
	const data: TourData = {
		...rest,
		...(badge === "new" ? { isNew: true } : {}),
	};
	const departures = (
		id === "colonia" ? COLONIA.departures : departuresFor(r)
	).map((d) => ({ ...d, status: d.status ?? "available" }));
	return { id, data, content: contentFor(r), departures };
});

/** The sample catalog as the site sees it (tests). */
export const SAMPLE_TOURS = SAMPLE.map((r) =>
	assembleTour(r.id, r.data, r.departures),
);
