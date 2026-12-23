// The reviews a tour's page shows, in order.
import { Plus } from "lucide-react";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Textarea } from "#/components/ui/textarea";
import { plural } from "#/components/wayfare";
import type { TourContent } from "#/lib/catalog";
import type { Errors } from "#/lib/tour-input";
import { F, Item, move } from "./parts";

// The id keeps each review's fields together while the order changes.
type Quote = TourContent["reviews"][number] & { id: string };

export const quotesFrom = (c?: TourContent): Quote[] =>
	(c?.reviews ?? []).map((r, i) => ({ ...r, id: `r${i}` }));
export const quotesInput = (quotes: Quote[]) =>
	quotes.map(({ id: _, ...q }) => q);

const RATINGS = [5, 4, 3, 2, 1].map((n) => ({
	value: String(n),
	label: plural(n, "estrella", "estrellas"),
}));
const FIELDS = [
	["name", "Nombre", "Lucía Fernández"],
	["origin", "De dónde es", "Buenos Aires"],
	["date", "Cuándo viajó", "Enero 2027"],
] as const;

export function ReviewsEditor(p: {
	value: Quote[];
	/** `restructured`: reviews were added, moved or removed, so errors no longer match their rows. */
	onChange: (quotes: Quote[], restructured?: boolean) => void;
	errors: Errors;
}) {
	const patch = (id: string, x: Partial<Quote>) =>
		p.onChange(p.value.map((q) => (q.id === id ? { ...q, ...x } : q)));
	return (
		<div className="col-span-2 flex min-w-0 flex-col gap-3">
			{p.errors.quotes ? (
				<p className="text-small text-danger">{p.errors.quotes}</p>
			) : null}
			{p.value.length ? (
				<ol className="flex flex-col gap-3">
					{p.value.map((q, i) => {
						const err = (k: string) => p.errors[`quotes.${i}.${k}`];
						return (
							<Item
								key={q.id}
								label={`Opinión ${i + 1}`}
								index={i}
								count={p.value.length}
								onMove={(to) => p.onChange(move(p.value, i, to), true)}
								onRemove={() =>
									p.onChange(
										p.value.filter((x) => x !== q),
										true,
									)
								}
							>
								<F label="Opinión" error={err("quote")} className="col-span-2">
									{(id, d) => (
										<Textarea
											id={id}
											rows={3}
											className="min-h-20"
											aria-describedby={d}
											aria-invalid={!!err("quote") || undefined}
											value={q.quote}
											onChange={(e) => patch(q.id, { quote: e.target.value })}
										/>
									)}
								</F>
								{FIELDS.map(([k, label, ph]) => (
									<F
										key={k}
										label={label}
										error={err(k)}
										className="max-sm:col-span-2"
									>
										{(id, d) => (
											<Input
												id={id}
												aria-describedby={d}
												aria-invalid={!!err(k) || undefined}
												placeholder={ph}
												value={q[k]}
												onChange={(e) => patch(q.id, { [k]: e.target.value })}
											/>
										)}
									</F>
								))}
								<F
									label="Puntaje"
									error={err("rating")}
									className="max-sm:col-span-2"
								>
									{(id, d) => (
										<Select
											items={RATINGS}
											value={String(q.rating)}
											onValueChange={(x) =>
												x && patch(q.id, { rating: Number(x) })
											}
										>
											<SelectTrigger
												id={id}
												aria-describedby={d}
												aria-invalid={!!err("rating") || undefined}
												className="w-full"
											>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												{RATINGS.map((o) => (
													<SelectItem key={o.value} value={o.value}>
														{o.label}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									)}
								</F>
							</Item>
						);
					})}
				</ol>
			) : (
				<p className="text-small text-muted-foreground">
					Todavía no hay ninguna: la página del tour no muestra la sección.
				</p>
			)}
			<Button
				type="button"
				size="sm"
				variant="outline"
				className="w-fit"
				disabled={p.value.length >= 12}
				onClick={() =>
					p.onChange(
						[
							...p.value,
							{
								id: crypto.randomUUID(),
								quote: "",
								name: "",
								origin: "",
								date: "",
								rating: 5,
							},
						],
						true,
					)
				}
			>
				<Plus data-icon="inline-start" />
				Agregar opinión
			</Button>
		</div>
	);
}
