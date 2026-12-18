// The agency running this site: brand, contact, policies and home page content. Everything that
// changes from one agency to another lives here, so re-skinning the site means editing this file.
// Later this comes from the database, looked up by domain (same shape).

import type { BrandTheme } from "#/lib/brand";

export type Agency = {
	/** Key on every database row that belongs to this agency. */
	id: string;
	/** Name in page titles, emails, the footer and calendar files. */
	name: string;
	/** Domain the site runs on; also makes calendar event ids unique. */
	domain: string;
	/** Logo image (and a light version for the dark footer); without `src`, `text` is drawn as a wordmark. */
	logo: { src?: string; srcOnDark?: string; text?: string };
	/** Colors and fonts (lib/brand.ts). Without it, the design system's palette and fonts. */
	theme?: BrandTheme;
	/** After the name in the home page title: "Wayfare · Tours en grupos chicos por Uruguay". */
	tagline: string;
	/** Footer blurb. */
	description: string;
	whatsapp: string;
	contact: {
		address?: string;
		phone?: string;
		email?: string;
		hours?: string;
		whatsapp?: string;
	};
	/**
	 * Booking emails. `from` must be on a domain set up for Cloudflare Email Sending; replies go to
	 * contact.email. `staff` gets a note for every new booking and payment.
	 */
	email: { from: string; staff: string };
	/** For times in emails and messages (the server runs in UTC). */
	timeZone: string;
	payments: string[];
	social: { label: string; href: string }[];
	registry: string;
	policy: Policy;
	/** Questions on every tour page. */
	faq: { title: string; content: string }[];
	/** Destination shortcuts in the footer. */
	footerDestinations: { label: string; href: string }[];
	home: Home;
};

/** The agency's rules. Copy that states them is built from these numbers, so it can't contradict itself. */
export type Policy = {
	/** Seats stay held this long while travellers fill in their details and pay (cash coupons keep
	 * them until the coupon expires instead). */
	holdMinutes: number;
	/** Cancel or change dates at no cost up to this many days before. */
	freeUntilDays: number;
	/**
	 * Card installments offered, up to (Mercado Pago's limit for the payment). Interest-free only if
	 * the agency's Mercado Pago account absorbs the interest: set it up there to match this promise.
	 */
	installments: number;
	cancellation: string;
	weather: string;
};

type Home = {
	eyebrow: string;
	/** "Uruguay, sin apuro.": the highlight is marked. */
	title: { text: string; highlight: string; end?: string };
	lead: string;
	/** Photo key in data/photos.ts. */
	heroPhoto: string;
	/** Tour featured on the hero photo. */
	heroTour: string;
	/** Eyebrow over "Próximas salidas". */
	season: string;
	/**
	 * The agency's overall rating, as published where it's collected (Google, TripAdvisor…), shown in
	 * the trust row and over the reviews. Leave it out until there is one: nothing is shown.
	 */
	rating?: { score: number; count: number; source?: string };
	trust: { icon: "users" | "shield" | "globe"; title: string; text: string }[];
	steps: { title: string; text: string }[];
	reviews: {
		quote: string;
		name: string;
		origin: string;
		date: string;
		/** The tour's id: the review names it and links to it. */
		tour: string;
	}[];
	/** Destination tiles: each opens /salidas with this search. */
	destinations: {
		name: string;
		photo: string;
		search: Record<string, string>;
	}[];
	groups: { title: string; lead: string; message: string };
};

const freeUntilDays = 15;
const policy: Policy = {
	holdMinutes: 30,
	freeUntilDays,
	installments: 6,
	cancellation: `Hasta ${freeUntilDays} días antes te devolvemos el 100%. Entre ${freeUntilDays - 1} y 7 días, el 50%.`,
	weather:
		"Salimos igual con un plan bajo techo. Si hay alerta meteorológica, reprogramamos sin costo.",
};

/** What to bring on any trip: on the confirmation page and in the reminder two days before. */
export const PACKING = [
	"Cédula o pasaporte vigente",
	"Calzado cómodo para caminar",
	"Abrigo liviano para la noche",
	"Protector solar y gorro",
];

export const AGENCY: Agency = {
	id: "wayfare",
	name: "Wayfare",
	domain: "ejemplo.com.uy",
	logo: { text: "wayfare" },
	tagline: "Tours en grupos chicos por Uruguay",
	description:
		"Tours en grupos chicos por Uruguay, con guías locales y sin apuro.",
	whatsapp: "+598 99 123 456",
	contact: {
		address: "Sarandí 600, Ciudad Vieja, Montevideo",
		phone: "+598 2915 0000",
		email: "hola@ejemplo.com.uy",
		hours: "Lun a vie 9 a 18 h · Sáb 10 a 13 h",
		whatsapp: "+598 99 123 456",
	},
	email: { from: "reservas@ejemplo.com.uy", staff: "hola@ejemplo.com.uy" },
	timeZone: "America/Montevideo",
	payments: ["Visa", "Mastercard", "OCA", "Mercado Pago", "Abitab", "Redpagos"],
	social: [
		{ label: "Instagram", href: "https://instagram.com" },
		{ label: "Facebook", href: "https://facebook.com" },
	],
	registry: "Agencia registrada en el Ministerio de Turismo · N.º 0000",
	policy,
	faq: [
		{ title: "¿Qué pasa si llueve?", content: policy.weather },
		{
			title: "¿Puedo pagar en pesos o en cuotas?",
			content: `Sí: los precios son en pesos y pagás con Mercado Pago, con tarjeta hasta ${policy.installments} cuotas sin recargo, saldo de Mercado Pago o efectivo en Abitab y Redpagos.`,
		},
		{
			title: "¿Cuál es la política de cancelación?",
			content: policy.cancellation,
		},
		{
			title: "¿Es accesible para personas con movilidad reducida?",
			content:
				"El minibús y los alojamientos sí. Algunos caminos son irregulares: escribinos y adaptamos el recorrido.",
		},
	],
	footerDestinations: [
		{ label: "Colonia", href: "/salidas?region=Colonia" },
		{ label: "Punta del Este", href: "/salidas?q=Punta%20del%20Este" },
		{ label: "Rocha", href: "/salidas?region=Rocha" },
		{ label: "Bodegas", href: "/salidas?tipo=vino" },
	],
	home: {
		eyebrow: "Tours en grupos chicos · Uruguay",
		title: { text: "Uruguay,", highlight: "sin apuro", end: "." },
		lead: "Escapadas de uno a cinco días por Colonia, la costa de Rocha, las bodegas y el norte. Guías de acá, grupos de hasta 14 personas, y reservás y pagás online en pesos.",
		heroPhoto: "hero",
		heroTour: "colonia",
		season: "Temporada de verano",
		rating: { score: 4.9, count: 1248, source: "Google" },
		trust: [
			{
				icon: "users",
				title: "Hasta 14 personas",
				text: "Grupos chicos, siempre",
			},
			{
				icon: "shield",
				title: "Pagás con Mercado Pago",
				text: `En pesos, hasta ${policy.installments} cuotas sin recargo`,
			},
			{
				icon: "globe",
				title: "Guías locales",
				text: "En español, inglés y portugués",
			},
		],
		steps: [
			{
				title: "Elegí tu salida",
				text: "Mirá fechas, lugares disponibles y el precio final por persona. Sin letra chica.",
			},
			{
				title: "Reservá y pagá",
				text: `Pagás con Mercado Pago: tarjeta hasta ${policy.installments} cuotas sin recargo, saldo o efectivo en Abitab y Redpagos. Al acreditarse, queda confirmada.`,
			},
			{
				title: "Viajá tranquilo",
				text: "48 h antes te escribimos por WhatsApp con el punto de encuentro y el nombre de tu guía.",
			},
		],
		reviews: [
			{
				quote:
					"Colonia en grupo chico fue otra cosa. Nadie corriendo y el guía conocía a todo el pueblo.",
				name: "Lucía Fernández",
				origin: "Buenos Aires",
				date: "Enero 2027",
				tour: "colonia",
			},
			{
				quote:
					"Fuimos por el Carnaval y volvimos por el Cabo. La organización, impecable.",
				name: "Rafael Souza",
				origin: "Porto Alegre",
				date: "Marzo 2027",
				tour: "polonio",
			},
			{
				quote:
					"Hice la Ruta del Tannat con mis padres. Nos trataron como en casa.",
				name: "Martina Pereira",
				origin: "Montevideo",
				date: "Abril 2027",
				tour: "tannat",
			},
		],
		destinations: [
			{ name: "Colonia", photo: "colonia", search: { region: "Colonia" } },
			{
				name: "Punta del Este",
				photo: "punta",
				search: { q: "Punta del Este" },
			},
			{ name: "Rocha", photo: "polonio", search: { region: "Rocha" } },
			{ name: "Canelones", photo: "tannat", search: { region: "Canelones" } },
			{ name: "El Norte", photo: "termas", search: { region: "Norte" } },
		],
		groups: {
			title: "¿Viajan en grupo o con tu empresa?",
			lead: "Armamos salidas a medida para colegios, equipos de trabajo y familias grandes, con fecha y recorrido a su gusto.",
			message: "Hola, quiero cotizar un viaje para un grupo.",
		},
	},
};

/** "Salidas · Wayfare": every page title ends with the agency's name. */
export const pageTitle = (title: string) => `${title} · ${AGENCY.name}`;

// What people accept when they book (checkout). Only what the site already promises elsewhere.
// ponytail: summary, not the legal text; link the agency's full conditions page once it exists.
export const TERMS = [
	{
		title: "Reserva",
		text: `Te guardamos los lugares ${policy.holdMinutes} minutos mientras completás tus datos y pagás. Si pagás en efectivo (Abitab o Redpagos), quedan guardados hasta que vence el cupón. La reserva queda confirmada cuando se acredita el pago.`,
	},
	{
		title: "Pago",
		text: `Pagás al reservar, en pesos, con Mercado Pago: tarjeta hasta ${policy.installments} cuotas sin recargo, saldo de Mercado Pago o efectivo en Abitab y Redpagos.`,
	},
	{ title: "Cancelación", text: policy.cancellation },
	{ title: "Clima", text: policy.weather },
];
