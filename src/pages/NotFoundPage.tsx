import { useNavigate } from "@tanstack/react-router";
import {
	Eyebrow,
	H1,
	Lead,
	Rail,
	Section,
	SectionHeader,
} from "#/components/page";
import { Page, TourCardFor, useCatalog } from "#/components/site";
import { ButtonLink, SearchBar } from "#/components/wayfare";
import { suggestions } from "#/lib/catalog";
import { toFilters, toSearch, whenInfo } from "#/lib/search";

export default function NotFoundPage() {
	const navigate = useNavigate();
	const { tours } = useCatalog();
	return (
		<Page current="">
			<div className="container-page">
				<section
					aria-labelledby="nf-h"
					className="grid items-center gap-8 pt-12 lg:grid-cols-2 lg:gap-16"
				>
					<div className="flex flex-col gap-6">
						<Eyebrow>Error 404</Eyebrow>
						<H1 id="nf-h">Este camino no lleva a ningún lado.</H1>
						<Lead>
							La página que buscás no existe o cambió de lugar. Puede que el
							tour ya no esté publicado.
						</Lead>
						<div className="flex flex-wrap items-center gap-3">
							<ButtonLink href="/" variant="secondary">
								Ir al inicio
							</ButtonLink>
							<ButtonLink href="/salidas" variant="outline">
								Ver todas las salidas
							</ButtonLink>
						</div>
					</div>
					{/* A route that ends in an X */}
					<div
						aria-hidden
						className="relative aspect-video overflow-hidden rounded-lg bg-sky text-on-sky lg:aspect-4/3"
					>
						<svg
							viewBox="0 0 400 300"
							preserveAspectRatio="xMidYMid slice"
							aria-hidden="true"
							className="absolute inset-0 size-full"
						>
							<path
								d="M48 228 C 120 120, 180 250, 240 160 S 300 90, 318 104"
								fill="none"
								stroke="currentColor"
								strokeWidth={3}
								strokeDasharray="2 10"
								strokeLinecap="round"
							/>
							<circle cx={48} cy={228} r={8} fill="currentColor" />
							<circle cx={240} cy={160} r={8} fill="currentColor" />
							<path
								d="M326 84l24 24M350 84l-24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth={5}
								strokeLinecap="round"
							/>
						</svg>
					</div>
				</section>
				<div className="mt-12">
					<Eyebrow className="mb-3 block">Buscá una salida</Eyebrow>
					<SearchBar
						suggestions={suggestions(tours)}
						when={whenInfo(toFilters({}), tours)}
						onSearch={(v) =>
							navigate({
								to: "/salidas",
								search: toSearch({
									...toFilters({}),
									q: v.where,
									month: v.month,
									from: v.from,
									to: v.to,
									who: Number(v.who) || 2,
								}),
							})
						}
						onSelectSuggestion={(o) =>
							o.value &&
							navigate({ to: "/tours/$slug", params: { slug: o.value } })
						}
					/>
				</div>
				<Section aria-labelledby="pop-h">
					<SectionHeader id="pop-h" title="Salidas más elegidas" />
					<Rail>
						{tours
							.filter((t) => !t.soldOut)
							.slice(0, 3)
							.map((t) => (
								<TourCardFor key={t.id} tour={t} />
							))}
					</Rail>
				</Section>
			</div>
		</Page>
	);
}
