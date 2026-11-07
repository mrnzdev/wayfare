import {
	ArrowRight,
	CalendarDays,
	Check,
	Heart,
	Info,
	MapPin,
	Search,
	Share2,
	TriangleAlert,
	X,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "#/components/ui/accordion";
import {
	Alert,
	AlertAction,
	AlertDescription,
	AlertTitle,
} from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "#/components/ui/dialog";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
	FieldTitle,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "#/components/ui/sheet";
import { Skeleton } from "#/components/ui/skeleton";
import { Slider } from "#/components/ui/slider";
import { Switch } from "#/components/ui/switch";
import { Textarea } from "#/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/ui/tooltip";
import { ThemeSwitch } from "#/components/wayfare";

// Living style guide: every shadcn/ui component in the Wayfare skin, in both themes.
// It is the reference for how each component is meant to be used on the site.

const COLORS = [
	["paper", "Fondo de página"],
	["paper-raised", "Tarjetas, menús"],
	["paper-sunk", "Pozos, chips neutros"],
	["ink", "Texto"],
	["ink-muted", "Texto secundario, bordes de campos"],
	["line", "Divisores, bordes de tarjetas"],
	["brand", "Acción principal"],
	["brand-text", "Texto de marca sobre papel"],
	["citron", "Novedades"],
	["lagoon", "Confirmado, garantizado"],
	["sky", "Información"],
	["danger", "Errores"],
	["whatsapp", "WhatsApp"],
	["inverse", "Superficies oscuras"],
] as const;

const TYPE = [
	["display-xl", "Uruguay, sin apuro.", "font-display text-display-xl"],
	["display", "Colonia y Carmelo", "font-display text-display"],
	["h1", "Próximas salidas", "font-display text-h1"],
	["h2", "Qué incluye", "font-display text-h2"],
	["h3", "Cabo Polonio sin apuro", "font-display text-h3"],
	["body-lg", "Tres días por el oeste, sin correr.", "text-body-lg"],
	["body", "Salimos 7:30 h desde Tres Cruces.", "text-body"],
	["small", "Hasta 15 días antes te devolvemos el 100%.", "text-small"],
	["label", "Día 03 · 34.47° S", "font-mono text-label uppercase"],
] as const;

function Section(p: { id: string; title: string; children: ReactNode }) {
	return (
		<section
			id={p.id}
			aria-labelledby={`${p.id}-h`}
			className="scroll-mt-24 border-t py-12"
		>
			<h2 id={`${p.id}-h`} className="mb-6 font-display text-h2">
				{p.title}
			</h2>
			{p.children}
		</section>
	);
}

function Row(p: { children: ReactNode; label?: string }) {
	return (
		<div className="flex flex-col gap-3">
			{p.label ? (
				<span className="type-label text-muted-foreground">{p.label}</span>
			) : null}
			<div className="flex flex-wrap items-center gap-3">{p.children}</div>
		</div>
	);
}

export default function SystemPage() {
	const [types, setTypes] = useState<string[]>(["playa"]);
	const [days, setDays] = useState([3]);
	const [view, setView] = useState(["lista"]);
	return (
		<main id="main" className="container-page pb-24">
			<header className="flex flex-wrap items-end justify-between gap-6 pt-12 pb-8">
				<div className="flex flex-col gap-2">
					<span className="type-label text-muted-foreground">
						Wayfare · shadcn/ui · Base UI
					</span>
					<h1 className="font-display text-display">Sistema de diseño</h1>
					<p className="max-w-[60ch] text-body-lg text-muted-foreground">
						Componentes de shadcn/ui con el estilo de Wayfare. Los tokens viven
						en <code className="font-mono text-small">tokens.json</code>; los
						componentes, en{" "}
						<code className="font-mono text-small">components/ui</code>.
					</p>
				</div>
				<ThemeSwitch className="w-80" />
			</header>

			<Section id="color" title="Color">
				<ul className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-4">
					{COLORS.map(([name, use]) => (
						<li key={name} className="flex flex-col gap-2">
							<span
								className="h-16 rounded-md ring-1 ring-line"
								style={{ background: `var(--${name})` }}
							/>
							<span className="type-label">{name}</span>
							<span className="text-small text-muted-foreground">{use}</span>
						</li>
					))}
				</ul>
			</Section>

			<Section id="tipografia" title="Tipografía">
				<ul className="flex flex-col gap-4">
					{TYPE.map(([name, sample, cls]) => (
						<li
							key={name}
							className="grid items-baseline gap-2 md:grid-cols-[140px_1fr]"
						>
							<span className="type-label text-muted-foreground">
								text-{name}
							</span>
							<span className={cls}>{sample}</span>
						</li>
					))}
				</ul>
			</Section>

			<Section id="button" title="Button">
				<div className="flex flex-col gap-6">
					<Row label="Variantes">
						<Button>
							Reservar <ArrowRight data-icon="inline-end" />
						</Button>
						<Button variant="secondary">Ver salidas</Button>
						<Button variant="outline">Ver detalle</Button>
						<Button variant="ghost">Cancelar</Button>
						<Button variant="whatsapp">
							<WhatsAppMark /> Consultar por WhatsApp
						</Button>
						<Button variant="link">Ver política</Button>
					</Row>
					<Row label="Tamaños · 40 / 48 / 56">
						<Button size="sm">Chico</Button>
						<Button>Mediano</Button>
						<Button size="lg">Grande</Button>
					</Row>
					<Row label="Íconos y estados">
						<Tooltip>
							<TooltipTrigger
								render={
									<Button variant="ghost" size="icon" aria-label="Compartir" />
								}
							>
								<Share2 />
							</TooltipTrigger>
							<TooltipContent>Compartir</TooltipContent>
						</Tooltip>
						<Button
							variant="ghost"
							size="icon"
							aria-label="Guardar"
							aria-pressed
						>
							<Heart className="fill-current" />
						</Button>
						<Button variant="outline">
							<MapPin data-icon="inline-start" /> Ver en el mapa
						</Button>
						<Button disabled>Agotado</Button>
						<Button onClick={() => toast.success("Enlace copiado")}>
							Mostrar aviso
						</Button>
					</Row>
				</div>
			</Section>

			<Section id="badge" title="Badge">
				<Row>
					<Badge>Neutro</Badge>
					<Badge variant="citron">Nueva ruta</Badge>
					<Badge variant="lagoon">
						<span data-slot="badge-dot" /> Salida garantizada
					</Badge>
					<Badge variant="brand">Últimos lugares</Badge>
					<Badge variant="outline">3 días</Badge>
					<Badge variant="destructive">Agotado</Badge>
				</Row>
			</Section>

			<Section id="alert" title="Alert">
				<div className="grid gap-4 md:grid-cols-2">
					<Alert>
						<Info />
						<AlertTitle>Te guardamos el lugar</AlertTitle>
						<AlertDescription>
							Confirmamos en menos de 24 h. No pagás nada todavía.
						</AlertDescription>
					</Alert>
					<Alert variant="success">
						<Check />
						<AlertTitle>Reserva confirmada</AlertTitle>
						<AlertDescription>
							Te enviamos los detalles por email.
						</AlertDescription>
					</Alert>
					<Alert variant="warning">
						<TriangleAlert />
						<AlertTitle>Quedan 3 lugares</AlertTitle>
						<AlertDescription>
							La salida del 15 de enero se llena rápido.
						</AlertDescription>
					</Alert>
					<Alert variant="destructive">
						<TriangleAlert />
						<AlertTitle>No pudimos procesar el pago</AlertTitle>
						<AlertDescription>
							Probá con otra tarjeta o pagá en Abitab.
						</AlertDescription>
						<AlertAction>
							<Button variant="ghost" size="icon-sm" aria-label="Cerrar aviso">
								<X />
							</Button>
						</AlertAction>
					</Alert>
				</div>
			</Section>

			<Section id="card" title="Card">
				<div className="grid gap-6 md:grid-cols-2">
					<Card>
						<CardHeader>
							<CardTitle>Colonia y Carmelo</CardTitle>
							<CardDescription>3 días · hasta 14 personas</CardDescription>
						</CardHeader>
						<CardContent>
							Tres días por el oeste: el Barrio Histórico, bodegas y el río.
						</CardContent>
						<CardFooter className="justify-between">
							<span className="font-display text-h3">U$S 490</span>
							<Button size="sm">Reservar</Button>
						</CardFooter>
					</Card>
					<Card aria-hidden>
						<CardHeader>
							<Skeleton className="h-6 w-3/4" />
							<Skeleton className="h-4 w-1/2" />
						</CardHeader>
						<CardContent className="flex flex-col gap-2">
							<Skeleton className="h-4 w-full" />
							<Skeleton className="h-4 w-5/6" />
						</CardContent>
					</Card>
				</div>
			</Section>

			<Section id="field" title="Field · Input · Select · Textarea">
				<FieldGroup className="max-w-xl">
					<Field>
						<FieldLabel htmlFor="sd-name">Nombre y apellido</FieldLabel>
						<Input id="sd-name" placeholder="Como figura en tu documento" />
					</Field>
					<Field data-invalid>
						<FieldLabel htmlFor="sd-email">Email</FieldLabel>
						<Input
							id="sd-email"
							type="email"
							defaultValue="lucia@"
							aria-invalid
						/>
						<FieldError>
							<TriangleAlert className="mt-0.5 size-4 shrink-0" />
							Revisá el email: le falta el dominio.
						</FieldError>
					</Field>
					<Field>
						<FieldLabel htmlFor="sd-source">Cómo nos conociste</FieldLabel>
						<Select
							items={[
								{ value: "instagram", label: "Instagram" },
								{ value: "amigos", label: "Amigos o familia" },
								{ value: "google", label: "Google" },
							]}
							defaultValue="instagram"
						>
							<SelectTrigger id="sd-source" className="w-full">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="instagram">Instagram</SelectItem>
								<SelectItem value="amigos">Amigos o familia</SelectItem>
								<SelectItem value="google">Google</SelectItem>
							</SelectContent>
						</Select>
					</Field>
					<Field>
						<FieldLabel htmlFor="sd-notes">Algo que debamos saber</FieldLabel>
						<Textarea
							id="sd-notes"
							placeholder="Alergias, movilidad, celebraciones…"
						/>
						<FieldDescription>Opcional. Solo lo ve el guía.</FieldDescription>
					</Field>
					<Row label="Select chico (orden, idioma)">
						<Select
							items={[
								{ value: "fecha", label: "Próxima salida" },
								{ value: "precio", label: "Menor precio" },
							]}
							defaultValue="fecha"
						>
							<SelectTrigger size="sm" aria-label="Ordenar por">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="fecha">Próxima salida</SelectItem>
								<SelectItem value="precio">Menor precio</SelectItem>
							</SelectContent>
						</Select>
					</Row>
				</FieldGroup>
			</Section>

			<Section id="choice" title="Checkbox · Radio · Switch">
				<div className="grid max-w-3xl gap-10 md:grid-cols-2">
					<FieldSet>
						<FieldLegend variant="label">Servicios</FieldLegend>
						<Field orientation="horizontal">
							<Checkbox id="sd-c1" defaultChecked />
							<FieldLabel htmlFor="sd-c1" className="font-normal">
								Traslado desde Montevideo
							</FieldLabel>
						</Field>
						<Field orientation="horizontal">
							<Checkbox id="sd-c2" />
							<FieldLabel htmlFor="sd-c2" className="font-normal">
								Acepto los <a href="#choice">términos y condiciones</a>
							</FieldLabel>
						</Field>
						<Field orientation="horizontal">
							<FieldContent>
								<FieldLabel htmlFor="sd-sw">
									Solo salidas garantizadas
								</FieldLabel>
								<FieldDescription>
									Ya alcanzaron el mínimo de viajeros.
								</FieldDescription>
							</FieldContent>
							<Switch id="sd-sw" defaultChecked />
						</Field>
					</FieldSet>
					<FieldSet>
						<FieldLegend variant="label">Forma de pago</FieldLegend>
						<RadioGroup defaultValue="card">
							<FieldLabel htmlFor="sd-r1">
								<Field orientation="horizontal">
									<RadioGroupItem value="card" id="sd-r1" />
									<FieldContent>
										<FieldTitle>Tarjeta</FieldTitle>
										<FieldDescription>
											Hasta 6 cuotas sin recargo
										</FieldDescription>
									</FieldContent>
								</Field>
							</FieldLabel>
							<FieldLabel htmlFor="sd-r2">
								<Field orientation="horizontal">
									<RadioGroupItem value="abitab" id="sd-r2" />
									<FieldContent>
										<FieldTitle>Abitab o Redpagos</FieldTitle>
										<FieldDescription>
											Pagás en efectivo en 48 h
										</FieldDescription>
									</FieldContent>
								</Field>
							</FieldLabel>
						</RadioGroup>
					</FieldSet>
				</div>
			</Section>

			<Section id="toggle" title="ToggleGroup · Slider">
				<div className="flex max-w-xl flex-col gap-8">
					<Row label="Chips de filtro (múltiple)">
						<ToggleGroup
							variant="chip"
							multiple
							value={types}
							onValueChange={setTypes}
							aria-label="Tipo de viaje"
							className="flex-wrap"
						>
							{["playa", "vino", "naturaleza", "ciudad"].map((t) => (
								<ToggleGroupItem key={t} value={t}>
									{types.includes(t) ? <Check /> : null}
									{t[0].toUpperCase() + t.slice(1)}
								</ToggleGroupItem>
							))}
						</ToggleGroup>
					</Row>
					<Row label="Control segmentado (uno)">
						<ToggleGroup
							variant="segment"
							value={view}
							onValueChange={(v) => v[0] && setView(v)}
							aria-label="Vista"
						>
							<ToggleGroupItem value="lista">Lista</ToggleGroupItem>
							<ToggleGroupItem value="mapa">Mapa</ToggleGroupItem>
						</ToggleGroup>
					</Row>
					<Field>
						<div className="flex items-baseline justify-between">
							<FieldLabel>Duración máxima</FieldLabel>
							<output className="font-semibold tabular-nums">
								{days[0]} {days[0] === 1 ? "día" : "días"}
							</output>
						</div>
						<Slider
							min={1}
							max={5}
							value={days}
							onValueChange={(v) => setDays(v as number[])}
							aria-label="Duración máxima"
						/>
					</Field>
				</div>
			</Section>

			<Section id="overlays" title="Dialog · Sheet · Popover · Tooltip">
				<Row>
					<Dialog>
						<DialogTrigger render={<Button variant="outline" />}>
							Abrir diálogo
						</DialogTrigger>
						<DialogContent>
							<DialogHeader>
								<DialogTitle>¿Cancelar la reserva?</DialogTitle>
								<DialogDescription>
									Hasta 15 días antes te devolvemos el 100%.
								</DialogDescription>
							</DialogHeader>
							<DialogFooter>
								<DialogClose render={<Button variant="ghost" />}>
									Volver
								</DialogClose>
								<Button variant="destructive">Cancelar reserva</Button>
							</DialogFooter>
						</DialogContent>
					</Dialog>
					<Sheet>
						<SheetTrigger render={<Button variant="outline" />}>
							Abrir filtros
						</SheetTrigger>
						<SheetContent side="bottom">
							<SheetHeader>
								<SheetTitle>Filtros</SheetTitle>
								<SheetDescription>12 salidas</SheetDescription>
							</SheetHeader>
							<div className="px-6 py-4">Contenido</div>
							<SheetFooter>
								<Button>Ver 12 salidas</Button>
							</SheetFooter>
						</SheetContent>
					</Sheet>
					<Popover>
						<PopoverTrigger render={<Button variant="outline" />}>
							<CalendarDays data-icon="inline-start" /> Cuándo
						</PopoverTrigger>
						<PopoverContent>Elegí un mes</PopoverContent>
					</Popover>
				</Row>
			</Section>

			<Section id="accordion" title="Accordion">
				<Accordion className="max-w-3xl">
					<AccordionItem value="lluvia">
						<AccordionTrigger>¿Qué pasa si llueve?</AccordionTrigger>
						<AccordionContent>
							Salimos igual con un plan bajo techo. Si hay alerta meteorológica,
							reprogramamos sin costo.
						</AccordionContent>
					</AccordionItem>
					<AccordionItem value="cuotas">
						<AccordionTrigger>¿Puedo pagar en cuotas?</AccordionTrigger>
						<AccordionContent>
							Hasta 6 cuotas sin recargo con tarjeta.
						</AccordionContent>
					</AccordionItem>
				</Accordion>
			</Section>

			<Section id="empty" title="Empty">
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<Search />
						</EmptyMedia>
						<EmptyTitle>No hay salidas con estos filtros</EmptyTitle>
						<EmptyDescription>
							Probá con otras fechas o sacá algún filtro.
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button variant="outline">Limpiar filtros</Button>
					</EmptyContent>
				</Empty>
			</Section>
		</main>
	);
}

function WhatsAppMark() {
	return (
		<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
			<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2Z" />
		</svg>
	);
}
