import { createFileRoute } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import { AboutPage } from "#/pages/AgencyPages";

export const Route = createFileRoute("/nosotros")({
	head: () => ({ meta: [{ title: pageTitle("Sobre la agencia") }] }),
	component: AboutPage,
});
