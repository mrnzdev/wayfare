import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import ConfirmationPage, {
	type ConfirmationSearch,
} from "#/pages/ConfirmationPage";
import { getTourDetail } from "#/server/catalog";

export const Route = createFileRoute("/confirmacion")({
	validateSearch: (s: Record<string, unknown>): ConfirmationSearch => ({
		tour: String(s.tour ?? ""),
		salida: String(s.salida ?? ""),
		adultos: Math.max(1, Number(s.adultos) || 1),
		menores: Math.max(0, Number(s.menores) || 0),
		codigo: String(s.codigo ?? ""),
		nombre: s.nombre ? String(s.nombre) : undefined,
		email: s.email ? String(s.email) : undefined,
		pago: s.pago ? String(s.pago) : undefined,
		cuotas: Number(s.cuotas) || undefined,
	}),
	loaderDeps: ({ search }) => ({ tour: search.tour, codigo: search.codigo }),
	loader: async ({ deps }) => {
		const detail = await getTourDetail({ data: deps.tour });
		if (!detail || !deps.codigo) throw redirect({ to: "/mis-viajes" });
		return detail;
	},
	head: () => ({
		meta: [
			{ title: pageTitle("Reserva recibida") },
			{ name: "robots", content: "noindex" },
		],
	}),
	component: function Confirmacion() {
		return (
			<ConfirmationPage
				detail={Route.useLoaderData()}
				search={Route.useSearch()}
			/>
		);
	},
});
