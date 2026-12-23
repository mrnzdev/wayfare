import { Link, useRouter } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Switch } from "#/components/ui/switch";
import {
	ButtonLink,
	cap,
	formatDate,
	formatMoney,
	normalize,
	plural,
} from "#/components/wayfare";
import { PHOTOS } from "#/data/photos";
import { type AdminTour, setPublished } from "#/server/admin";
import { PageHeader, SearchBox } from "./parts";

// ponytail: "today" in UTC, like the public catalog.
const today = () => new Date().toISOString().slice(0, 10);

export default function AdminToursPage({ tours }: { tours: AdminTour[] }) {
	const router = useRouter();
	const [busy, setBusy] = useState<string | null>(null);
	const [query, setQuery] = useState("");
	async function publish(id: string, published: boolean) {
		setBusy(id);
		try {
			await setPublished({ data: { id, published } });
			toast(
				published ? "Publicado: ya se ve en el sitio." : "Oculto del sitio.",
			);
			await router.invalidate();
		} catch (e) {
			toast.error((e as Error).message);
		} finally {
			setBusy(null);
		}
	}
	const q = normalize(query.trim());
	const shown = tours.filter(({ tour: t }) =>
		normalize(`${t.title} ${t.place} ${t.region}`).includes(q),
	);
	return (
		<>
			<PageHeader
				title="Tours"
				lead="Los publicados se ven en el sitio; los borradores, solo acá."
				actions={
					<ButtonLink href="/admin/tours/nuevo" size="sm">
						<Plus data-icon="inline-start" />
						Nuevo tour
					</ButtonLink>
				}
			/>
			{tours.length ? (
				<>
					<SearchBox
						className="mt-6"
						label="Buscar tours"
						placeholder="Nombre o lugar"
						value={query}
						onChange={setQuery}
					/>
					{shown.length ? (
						<ul className="mt-4 divide-y overflow-hidden rounded-lg border bg-card">
							{shown.map(({ tour: t, published }) => {
								const upcoming = t.departures.filter((d) => d.date >= today());
								const next = upcoming.find((d) => d.status !== "soldout");
								const photo = PHOTOS[t.id]?.[0];
								return (
									// The name's link covers the row; the switch sits above it.
									<li
										key={t.id}
										className="relative grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors duration-150 hover:bg-muted/60 md:grid-cols-[3.5rem_minmax(0,1fr)_13rem_8.5rem]"
									>
										<span className="row-span-2 size-14 overflow-hidden rounded-md bg-muted md:row-span-1">
											{photo ? (
												<img
													src={photo.thumb}
													alt=""
													loading="lazy"
													className="size-full object-cover"
												/>
											) : null}
										</span>
										<span className="flex min-w-0 flex-col">
											<Link
												to="/admin/tours/$id"
												params={{ id: t.id }}
												className="font-semibold text-foreground no-underline outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
											>
												{t.title}
											</Link>
											<span className="text-small text-muted-foreground">
												{/* The region only when it says more than the place ("Rocha, Rocha"). */}
												{t.place === t.region
													? t.place
													: `${t.place}, ${t.region}`}
												,{" "}
												<span className="whitespace-nowrap">
													desde {formatMoney(t.price)}
												</span>
											</span>
										</span>
										<span className="flex flex-col text-small max-md:col-span-2 max-md:col-start-2">
											{next ? (
												<>
													<span>
														<span className="md:hidden">Próxima: </span>
														{cap(formatDate(next.date))}
													</span>
													<span className="text-muted-foreground max-md:hidden">
														{plural(
															upcoming.length,
															"salida por delante",
															"salidas por delante",
														)}
													</span>
												</>
											) : (
												// Published with nothing to book is a dead end on the site.
												<span
													className={
														published
															? "font-medium text-danger"
															: "text-muted-foreground"
													}
												>
													Sin fechas abiertas
												</span>
											)}
										</span>
										<span className="z-1 flex items-center gap-3 max-md:col-start-3 max-md:row-start-1">
											<Switch
												checked={published}
												disabled={busy === t.id}
												onCheckedChange={(v) => publish(t.id, v)}
												aria-label={`${t.title}: publicado en el sitio`}
											/>
											<span
												aria-hidden
												className={`text-small max-md:hidden ${published ? "" : "text-muted-foreground"}`}
											>
												{published ? "Publicado" : "Borrador"}
											</span>
										</span>
									</li>
								);
							})}
						</ul>
					) : (
						<p className="mt-4 rounded-lg border border-dashed p-8 text-center text-muted-foreground">
							Ningún tour coincide con «{query.trim()}».
						</p>
					)}
				</>
			) : (
				<p className="mt-8 rounded-lg border border-dashed p-8 text-center text-muted-foreground">
					Todavía no hay tours. Empezá por «Nuevo tour».
				</p>
			)}
		</>
	);
}
