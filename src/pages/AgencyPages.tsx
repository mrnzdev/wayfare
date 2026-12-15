// The pages that say who the agency is, how to reach it and what it does with travellers' data.
// Everything comes from the agency's config (data/agency.ts), so each agency gets its own.
import type { ReactNode } from "react";
import { H1, Lead } from "#/components/page";
import { Page } from "#/components/site";
import { mapsHref, waHref } from "#/components/wayfare";
import { AGENCY } from "#/data/agency";

const link =
	"rounded-sm text-foreground underline decoration-line-strong underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Prose({
	title,
	lead,
	children,
}: {
	title: string;
	lead: string;
	children: ReactNode;
}) {
	return (
		<Page current="">
			<div className="container-page flex max-w-3xl flex-col gap-10 pt-12">
				<div className="flex flex-col gap-3">
					<H1>{title}</H1>
					<Lead>{lead}</Lead>
				</div>
				{children}
			</div>
		</Page>
	);
}

function Part({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex flex-col gap-3">
			<h2 className="font-display text-h3">{title}</h2>
			<div className="flex flex-col gap-3 text-body leading-relaxed">
				{children}
			</div>
		</section>
	);
}

export function AboutPage() {
	const h = AGENCY.home;
	return (
		<Prose title={`Sobre ${AGENCY.name}`} lead={AGENCY.description}>
			<Part title="Qué hacemos">
				<p>{h.lead}</p>
				<ul className="flex list-disc flex-col gap-1 pl-5">
					{h.trust.map((t) => (
						<li key={t.title}>
							<strong>{t.title}.</strong> {t.text}.
						</li>
					))}
				</ul>
			</Part>
			<Part title="Cómo se reserva">
				<ol className="flex list-decimal flex-col gap-2 pl-5">
					{h.steps.map((s) => (
						<li key={s.title}>
							<strong>{s.title}.</strong> {s.text}
						</li>
					))}
				</ol>
			</Part>
			<Part title="Cambios y cancelaciones">
				<p>{AGENCY.policy.cancellation}</p>
				<p>{AGENCY.policy.weather}</p>
			</Part>
			<Part title="La agencia">
				<p>{AGENCY.registry}.</p>
				{AGENCY.contact.address ? (
					<p>Oficina: {AGENCY.contact.address}.</p>
				) : null}
				<p>
					<a href="/contacto" className={link}>
						Cómo contactarnos
					</a>{" "}
					·{" "}
					<a href="/privacidad" className={link}>
						Qué hacemos con tus datos
					</a>
				</p>
			</Part>
		</Prose>
	);
}

export function ContactPage() {
	const c = AGENCY.contact;
	return (
		<Prose
			title="Contacto"
			lead="Para consultar por un tour, armar una salida para tu grupo o hacer un cambio en tu reserva."
		>
			<Part title="Escribinos o llamanos">
				<ul className="flex flex-col gap-2">
					{c.whatsapp ? (
						<li>
							WhatsApp:{" "}
							<a
								href={waHref(c.whatsapp)}
								target="_blank"
								rel="noopener noreferrer"
								className={link}
							>
								{c.whatsapp}
							</a>{" "}
							(la forma más rápida)
						</li>
					) : null}
					{c.email ? (
						<li>
							Email:{" "}
							<a href={`mailto:${c.email}`} className={link}>
								{c.email}
							</a>
						</li>
					) : null}
					{c.phone ? (
						<li>
							Teléfono:{" "}
							<a href={`tel:${c.phone.replace(/\s/g, "")}`} className={link}>
								{c.phone}
							</a>
						</li>
					) : null}
					{c.hours ? <li>Horario de atención: {c.hours}</li> : null}
				</ul>
			</Part>
			{c.address ? (
				<Part title="Oficina">
					<p>
						{c.address}.{" "}
						<a
							href={mapsHref(c.address)}
							target="_blank"
							rel="noopener noreferrer"
							className={link}
						>
							Abrir en el mapa
						</a>
					</p>
				</Part>
			) : null}
			<Part title="Si ya reservaste">
				<p>
					Tené a mano el código de tu reserva (empieza con WF-): está en el
					email de confirmación. Con ese código y tu email también ves la
					reserva en{" "}
					<a href="/mis-viajes" className={link}>
						Mis viajes
					</a>
					, desde cualquier dispositivo.
				</p>
				<p>
					48 horas antes de la salida te escribimos por WhatsApp con el punto de
					encuentro y el nombre de tu guía.
				</p>
			</Part>
			<Part title="Grupos y empresas">
				<p>{AGENCY.home.groups.lead}</p>
			</Part>
		</Prose>
	);
}

export function PrivacyPage() {
	const c = AGENCY.contact;
	return (
		<Prose
			title="Privacidad"
			lead={`Qué datos pide ${AGENCY.name} cuando reservás o te anotás en una lista de espera, para qué los usa y cómo pedir que los borremos.`}
		>
			<Part title="Qué datos pedimos">
				<p>
					Para una reserva: nombre, email y teléfono de quien reserva, y nombre
					y documento de cada viajero. Los necesitamos para confirmar los
					lugares, armar la lista de pasajeros del día y avisarte cambios.
				</p>
				<p>
					Para la lista de espera de un tour: tu email, y tu WhatsApp si lo
					dejás, para avisarte cuando haya lugar.
				</p>
				<p>
					No pedimos datos de tu tarjeta: el pago se hace en Mercado Pago, que
					nos informa solo si se acreditó, con qué medio y en cuántas cuotas.
				</p>
			</Part>
			<Part title="Con quién se comparten">
				<p>
					Con Mercado Pago, para cobrar. Con el servicio que envía nuestros
					emails de reserva (Cloudflare), que recibe tu email y el contenido del
					mensaje. Con el personal de la agencia y el guía de tu salida. No
					vendemos ni cedemos tus datos para publicidad.
				</p>
			</Part>
			<Part title="Qué queda en tu dispositivo">
				<p>
					El sitio no usa cookies de seguimiento ni herramientas de analítica.
					Guarda en tu navegador (almacenamiento local) las reservas hechas
					desde ese dispositivo, los tours que guardaste y si preferís el tema
					claro u oscuro. Podés borrarlos desde la configuración del navegador.
				</p>
				<p>
					Las tipografías se cargan de Google Fonts y los mapas de OpenFreeMap:
					esos servicios ven la dirección IP de tu conexión al cargarlas.
				</p>
			</Part>
			<Part title="Tus derechos">
				<p>
					Podés pedir ver, corregir o borrar tus datos en cualquier momento,
					según la Ley 18.331 de Protección de Datos Personales de Uruguay.
					Escribinos
					{c.email ? (
						<>
							{" "}
							a{" "}
							<a href={`mailto:${c.email}`} className={link}>
								{c.email}
							</a>
						</>
					) : null}{" "}
					con el código de tu reserva o el email con el que te anotaste.
				</p>
			</Part>
		</Prose>
	);
}
