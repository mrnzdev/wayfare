import { createFileRoute, notFound } from "@tanstack/react-router";
import AdminTourPage from "#/pages/admin/AdminTourPage";
import { adminTour } from "#/server/admin";

// "/admin/tours/nuevo" creates a tour; any other id edits it.
export const Route = createFileRoute("/admin/tours/$id")({
	loader: async ({ params }) => {
		if (params.id === "nuevo") return null;
		const detail = await adminTour({ data: params.id });
		if (!detail) throw notFound();
		return detail;
	},
	component: function Tour() {
		const detail = Route.useLoaderData();
		return <AdminTourPage key={detail?.tour.id ?? "nuevo"} detail={detail} />;
	},
});
