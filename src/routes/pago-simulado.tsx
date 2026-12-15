import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { H1, Lead } from "#/components/page";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { formatMoney } from "#/components/wayfare";
import { getBooking } from "#/server/bookings";
import { simulatePayment } from "#/server/payments";

// Local dev without Mercado Pago credentials: stands in for Mercado Pago's checkout, and applies the
// payment through the same code a real one goes through. Not there in production builds.
export const Route = createFileRoute("/pago-simulado")({
	validateSearch: (s: Record<string, unknown>) => ({
		reserva: String(s.reserva ?? ""),
	}),
	loaderDeps: ({ search }) => search,
	loader: async ({ deps }) => {
		if (!import.meta.env.DEV) throw notFound();
		const view = await getBooking({ data: deps.reserva });
		if (!view) throw notFound();
		return view;
	},
	head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
	component: SimulatedCheckout,
});

function SimulatedCheckout() {
	const { booking, detail } = Route.useLoaderData();
	const navigate = useNavigate();
	const [busy, setBusy] = useState(false);
	async function pay(outcome: "approved" | "cash" | "rejected") {
		setBusy(true);
		try {
			await simulatePayment({ data: { id: booking.id, outcome } });
			await navigate({ to: "/confirmacion", search: { reserva: booking.id } });
		} catch (e) {
			toast.error((e as Error).message);
			setBusy(false);
		}
	}
	return (
		<main
			id="main"
			className="container-page flex max-w-xl flex-col gap-6 py-16"
		>
			<span className="type-label text-muted-foreground">
				Mercado Pago · simulado
			</span>
			<H1 className="text-h1">Pagar {formatMoney(booking.total)}</H1>
			<Lead>
				{detail.tour.title}, reserva {booking.code}. Solo en el servidor local:
				con credenciales de Mercado Pago, acá se abre su checkout.
			</Lead>
			<Card className="gap-3 px-6">
				<Button disabled={busy} onClick={() => pay("approved")}>
					Pagar con tarjeta (aprobado)
				</Button>
				<Button variant="outline" disabled={busy} onClick={() => pay("cash")}>
					Sacar cupón de Abitab (queda pendiente)
				</Button>
				<Button variant="ghost" disabled={busy} onClick={() => pay("rejected")}>
					Tarjeta rechazada
				</Button>
			</Card>
		</main>
	);
}
