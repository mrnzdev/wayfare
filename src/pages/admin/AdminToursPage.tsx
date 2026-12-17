import { Link, useRouter } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { H1, Lead } from "#/components/page";
import { Badge } from "#/components/ui/badge";
import { Switch } from "#/components/ui/switch";
import { ButtonLink, cap, formatDate, formatMoney } from "#/components/wayfare";
import { type AdminTour, setPublished } from "#/server/admin";

// ponytail: "today" in UTC, like the public catalog.
const today = () => new Date().toISOString().slice(0, 10);

export default function AdminToursPage({ tours }: { tours: AdminTour[] }) {
	const router = useRouter();
	const [busy, setBusy] = useState<string | null>(null);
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
	return (
		<>
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div className="flex flex-col gap-2">
					<H1 className="text-h1">Tours</H1>
					<Lead>
						Los publicados se ven en el sitio con sus salidas desde hoy. Los
						borradores, solo acá.
					</Lead>
				</div>
				<ButtonLink href="/admin/tours/nuevo">
					<Plus data-icon="inline-start" />
					Nuevo tour
				</ButtonLink>
			</div>
			{tours.length ? (
				<div className="mt-8 overflow-x-auto rounded-lg border">
					<table className="w-full min-w-[720px] text-left text-small">
						<thead className="border-b bg-muted/50 text-muted-foreground">
							<tr>
								<th className="px-4 py-3 font-medium">Tour</th>
								<th className="px-4 py-3 font-medium">Desde</th>
								<th className="px-4 py-3 font-medium">Próxima salida</th>
								<th className="px-4 py-3 font-medium">Salidas por delante</th>
								<th className="px-4 py-3 font-medium">En el sitio</th>
							</tr>
						</thead>
						<tbody>
							{tours.map(({ tour: t, published }) => {
								const upcoming = t.departures.filter((d) => d.date >= today());
								const next = upcoming.find((d) => d.status !== "soldout");
								return (
									<tr key={t.id} className="border-b last:border-b-0">
										<td className="px-4 py-3">
											<Link
												to="/admin/tours/$id"
												params={{ id: t.id }}
												className="rounded-sm font-semibold text-foreground underline decoration-line-strong underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
											>
												{t.title}
											</Link>
											<span className="block text-muted-foreground">
												{/* The region only when it says more than the place ("Rocha · Rocha"). */}
												{t.place === t.region
													? t.place
													: `${t.place} · ${t.region}`}
											</span>
										</td>
										<td className="px-4 py-3 tabular-nums">
											{formatMoney(t.price)}
										</td>
										<td className="px-4 py-3">
											{next ? (
												cap(formatDate(next.date))
											) : (
												<span className="text-muted-foreground">
													Sin fechas abiertas
												</span>
											)}
										</td>
										<td className="px-4 py-3 tabular-nums">
											{upcoming.length}
										</td>
										<td className="px-4 py-3">
											<div className="flex items-center gap-3">
												<Switch
													checked={published}
													disabled={busy === t.id}
													onCheckedChange={(v) => publish(t.id, v)}
													aria-label={`${t.title}: publicado en el sitio`}
												/>
												{published ? (
													<Badge variant="lagoon">Publicado</Badge>
												) : (
													<Badge variant="outline">Borrador</Badge>
												)}
											</div>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			) : (
				<p className="mt-8 rounded-lg border border-dashed p-8 text-center text-muted-foreground">
					Todavía no hay tours. Empezá por «Nuevo tour».
				</p>
			)}
		</>
	);
}
