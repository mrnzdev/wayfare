import { createFileRoute } from "@tanstack/react-router";
import AdminToursPage from "#/pages/admin/AdminToursPage";
import { adminTours } from "#/server/admin";

export const Route = createFileRoute("/admin/")({
	loader: () => adminTours(),
	component: function Tours() {
		return <AdminToursPage tours={Route.useLoaderData()} />;
	},
});
