// The agency running this site. Later this comes from the database, looked up by domain.
export const AGENCY = {
	name: "wayfare",
	whatsapp: "+598 99 123 456",
	description:
		"Tours en grupos chicos por Uruguay, con guías locales y sin apuro.",
	contact: {
		address: "Sarandí 600, Ciudad Vieja, Montevideo",
		phone: "+598 2915 0000",
		email: "hola@ejemplo.com.uy",
		hours: "Lun a vie 9 a 18 h · Sáb 10 a 13 h",
		whatsapp: "+598 99 123 456",
	},
	payments: [
		"Visa",
		"Mastercard",
		"OCA",
		"Mercado Pago",
		"Abitab",
		"Redpagos",
		"Transferencia",
	],
	social: [
		{ label: "Instagram", href: "https://instagram.com" },
		{ label: "Facebook", href: "https://facebook.com" },
	],
	registry: "Agencia registrada en el Ministerio de Turismo · N.º 0000",
	cancellation:
		"Hasta 15 días antes te devolvemos el 100%. Entre 14 y 7 días, el 50%.",
	weather:
		"Salimos igual con un plan bajo techo. Si hay alerta meteorológica, reprogramamos sin costo.",
};

// What people accept when they book (checkout). Only what the site already promises elsewhere.
// ponytail: summary, not the legal text; link the full conditions page once it exists.
export const TERMS = [
	{
		title: "Reserva",
		text: "Te guardamos los lugares 30 minutos mientras completás tus datos. Después te confirmamos la reserva en menos de 24 h por email y WhatsApp.",
	},
	{
		title: "Pago",
		text: "No se cobra nada hasta que confirmemos la salida. Pagás en pesos o dólares, hasta 6 cuotas sin recargo con tarjeta, Mercado Pago, transferencia o efectivo en Abitab y Redpagos.",
	},
	{ title: "Cancelación", text: AGENCY.cancellation },
	{ title: "Clima", text: AGENCY.weather },
];
