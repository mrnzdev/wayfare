import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhook } from "#/lib/payments";
import { applyPayment, fetchPayment } from "#/server/payments";

// Mercado Pago's payment notifications (the payment link's notification_url). Only a signed
// notification is acted on, and then the payment is read from Mercado Pago itself: the body only says
// which payment to look at. Answering 200 tells Mercado Pago to stop retrying, so it's sent only once
// the payment is applied (or there's nothing to do).
export const Route = createFileRoute("/api/pagos/mercadopago")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				const { env } = await import("cloudflare:workers");
				const url = new URL(request.url);
				const body = (await request.json().catch(() => ({}))) as {
					type?: string;
					data?: { id?: string | number };
				};
				const dataId =
					url.searchParams.get("data.id") ?? String(body.data?.id ?? "");
				const signed = await verifyWebhook({
					signature: request.headers.get("x-signature"),
					requestId: request.headers.get("x-request-id"),
					dataId,
					secret: env.MP_WEBHOOK_SECRET ?? "",
				});
				if (!signed) return new Response("Firma inválida", { status: 401 });
				const type = url.searchParams.get("type") ?? body.type;
				if (type !== "payment") return new Response("OK");
				const payment = await fetchPayment(dataId);
				if (payment) await applyPayment(payment);
				return new Response("OK");
			},
		},
	},
});
