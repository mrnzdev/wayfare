import { H1, Lead, Section } from "#/components/page";
import { Page } from "#/components/site";
import { PHOTOS, type StockPhoto } from "#/data/photos";
import { TOURS } from "#/data/tours";

const GROUPS = [
	{ id: "hero", title: "Portada" },
	...TOURS.map((t) => ({ id: t.id, title: t.title })),
];

const link = "text-inherit underline underline-offset-3";

function Credit({ p }: { p: StockPhoto }) {
	return (
		<li className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-4">
			<img
				src={p.thumb}
				alt=""
				loading="lazy"
				decoding="async"
				className="aspect-4/3 w-24 rounded-md object-cover"
			/>
			<div>
				<p>{p.alt}</p>
				<p className="text-small wrap-anywhere text-muted-foreground">
					<a
						href={p.credit.page}
						target="_blank"
						rel="noopener noreferrer"
						className={link}
					>
						{p.credit.title}
					</a>{" "}
					· {p.credit.artist} ·{" "}
					<a
						href={p.credit.licenseUrl}
						target="_blank"
						rel="noopener noreferrer"
						className={link}
					>
						{p.credit.license}
					</a>
				</p>
			</div>
		</li>
	);
}

export default function CreditsPage() {
	return (
		<Page current="">
			<div className="container-page">
				<div className="flex flex-col gap-2 pt-12">
					<H1>Créditos de fotos</H1>
					<Lead>
						Las fotos son de Wikimedia Commons, publicadas por sus autores con
						licencias Creative Commons. Las versiones del sitio están
						redimensionadas.
					</Lead>
				</div>
				{GROUPS.map((g) => (
					<Section key={g.id} aria-labelledby={`cr-${g.id}`}>
						<h2 id={`cr-${g.id}`} className="font-display text-h3">
							{g.title}
						</h2>
						<ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-x-6 gap-y-4">
							{PHOTOS[g.id].map((p) => (
								<Credit key={p.src} p={p} />
							))}
						</ul>
					</Section>
				))}
			</div>
		</Page>
	);
}
