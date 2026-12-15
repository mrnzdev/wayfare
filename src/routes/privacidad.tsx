import { createFileRoute } from "@tanstack/react-router";
import { pageTitle } from "#/data/agency";
import { PrivacyPage } from "#/pages/AgencyPages";

export const Route = createFileRoute("/privacidad")({
	head: () => ({ meta: [{ title: pageTitle("Privacidad") }] }),
	component: PrivacyPage,
});
