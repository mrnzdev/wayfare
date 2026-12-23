import { createFileRoute, notFound } from "@tanstack/react-router";
import AdminTourPage, { TABS, type Tab } from "#/pages/admin/AdminTourPage";
import { adminTour } from "#/server/admin";

// "/admin/tours/nuevo" creates a tour; any other id edits it.
export const Route = createFileRoute("/admin/tours/$id")({
	// The open tab ("?ver=datos"); departures when there's none.
	validateSearch: (s: Record<string, unknown>): { ver?: Tab } =>
		TABS.some((t) => t.value === s.ver) ? { ver: s.ver as Tab } : {},
	loader: async ({ params }) => {
		if (params.id === "nuevo") return null;
		const detail = await adminTour({ data: params.id });
		if (!detail) throw notFound();
		return detail;
	},
	component: function Tour() {
		const detail = Route.useLoaderData();
		const { ver } = Route.useSearch();
		return (
			<AdminTourPage
				key={detail?.tour.id ?? "nuevo"}
				detail={detail}
				tab={ver ?? (detail ? "salidas" : "datos")}
			/>
		);
	},
});
