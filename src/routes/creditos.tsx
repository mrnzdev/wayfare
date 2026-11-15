import { createFileRoute } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import CreditsPage from "#/pages/CreditsPage";

export const Route = createFileRoute("/creditos")({
	head: () => ({ meta: [{ title: pageTitle("Créditos de fotos") }] }),
	component: CreditsPage,
});
