import { createFileRoute } from "@tanstack/react-router";
import CreditsPage from "#/pages/CreditsPage";

export const Route = createFileRoute("/creditos")({
	head: () => ({ meta: [{ title: "Créditos de fotos · Wayfare" }] }),
	component: CreditsPage,
});
