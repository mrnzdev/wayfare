import { createFileRoute } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import { ContactPage } from "#/pages/AgencyPages";

export const Route = createFileRoute("/contacto")({
	head: () => ({ meta: [{ title: pageTitle("Contacto") }] }),
	component: ContactPage,
});
