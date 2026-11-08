import { ExternalLink, Menu, Monitor, Moon, Sun, User } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
} from "#/components/ui/navigation-menu";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "#/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/ui/tooltip";
import { THEME_OPTIONS, type ThemePref, useTheme } from "#/lib/theme";
import { cn } from "#/lib/utils";
import { Logo, WhatsAppButton } from "./brand";
import { Icon } from "./icons";
import { WfLink } from "./link";

export type NavLink = { label: string; href: string; current?: boolean };

const THEME_ICON = { system: Monitor, light: Sun, dark: Moon } satisfies Record<
	ThemePref,
	unknown
>;

/** Header theme control: an icon showing the current choice, opening a Sistema/Claro/Oscuro menu. */
export function ThemeMenu(p: { className?: string }) {
	const [pref, setPref] = useTheme();
	const Current = THEME_ICON[pref];
	const label = THEME_OPTIONS.find((o) => o.value === pref)?.label;
	return (
		<DropdownMenu>
			<Tooltip>
				<TooltipTrigger
					render={
						<DropdownMenuTrigger
							render={
								<Button
									variant="ghost"
									size="icon"
									aria-label={`Tema: ${label}`}
									className={p.className}
								/>
							}
						/>
					}
				>
					<Current className="size-5" />
				</TooltipTrigger>
				<TooltipContent>Tema</TooltipContent>
			</Tooltip>
			<DropdownMenuContent align="end" className="w-44">
				<DropdownMenuGroup>
					<DropdownMenuLabel>Tema</DropdownMenuLabel>
					<DropdownMenuRadioGroup
						value={pref}
						onValueChange={(v) => setPref(v as ThemePref)}
					>
						{THEME_OPTIONS.map((o) => {
							const I = THEME_ICON[o.value];
							return (
								<DropdownMenuRadioItem
									key={o.value}
									value={o.value}
									closeOnClick
								>
									<I className="text-muted-foreground" />
									{o.label}
								</DropdownMenuRadioItem>
							);
						})}
					</DropdownMenuRadioGroup>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** The same choice as a segmented control (phone menu, style guide). */
export function ThemeSwitch(p: { className?: string }) {
	const [pref, setPref] = useTheme();
	return (
		<ToggleGroup
			variant="segment"
			aria-label="Tema"
			className={cn("w-full", p.className)}
			value={[pref]}
			onValueChange={(v) => v[0] && setPref(v[0] as ThemePref)}
		>
			{THEME_OPTIONS.map((o) => {
				const I = THEME_ICON[o.value];
				return (
					<ToggleGroupItem key={o.value} value={o.value}>
						<I /> {o.label}
					</ToggleGroupItem>
				);
			})}
		</ToggleGroup>
	);
}

// Same breakpoint as the page layouts (lg = 1024px), so header and content switch together.
export function Header(p: {
	links: NavLink[];
	agencyName?: string;
	logo?: ReactNode;
	homeHref?: string;
	account?: { label?: string; href: string; current?: boolean };
	cta?: { label: string; href: string };
	skipTo?: string;
	className?: string;
}) {
	const [open, setOpen] = useState(false);
	const accountLabel = p.account?.label || "Mis viajes";
	const menuLinks = p.account
		? [
				...p.links,
				{
					label: accountLabel,
					href: p.account.href,
					current: p.account.current,
				},
			]
		: p.links;
	return (
		<div className={cn("relative border-b bg-background", p.className)}>
			<a
				href={p.skipTo || "#main"}
				className="absolute top-2 left-2 z-60 -translate-y-[200%] rounded-sm bg-foreground px-4 py-3 text-small font-semibold text-background focus:translate-y-0 focus:outline-2 focus:outline-offset-2 focus:outline-ring"
			>
				Saltar al contenido
			</a>
			<header className="container-page flex h-header items-center gap-6">
				<WfLink
					href={p.homeHref || "/"}
					className="inline-flex rounded-sm no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
					aria-label={`${p.agencyName || "Wayfare"}, inicio`}
				>
					{p.logo || <Logo size={24} name={p.agencyName} />}
				</WfLink>

				<NavigationMenu
					aria-label="Principal"
					className="hidden max-w-none flex-1 justify-start lg:flex"
				>
					<NavigationMenuList className="gap-1">
						{p.links.map((l) => (
							<NavigationMenuItem key={l.href + l.label}>
								<NavigationMenuLink
									active={l.current}
									className="h-control-sm rounded-pill px-4 text-body font-medium text-foreground no-underline hover:bg-muted focus:bg-transparent data-active:bg-foreground data-active:text-background data-active:hover:bg-foreground data-active:focus:bg-foreground"
									render={<WfLink href={l.href} />}
								>
									{l.label}
								</NavigationMenuLink>
							</NavigationMenuItem>
						))}
					</NavigationMenuList>
				</NavigationMenu>

				<div className="ml-auto flex items-center gap-2">
					<ThemeMenu className="hidden lg:inline-flex" />
					{p.account ? (
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										variant="ghost"
										size="icon"
										nativeButton={false}
										aria-current={p.account.current ? "page" : undefined}
										// Desktop has the room: icon and label, so it reads as the account entry.
										className="aria-[current=page]:bg-foreground aria-[current=page]:text-background lg:w-auto lg:px-4"
										render={<WfLink href={p.account.href} />}
									/>
								}
							>
								<User className="size-5" aria-hidden />
								<span className="max-lg:sr-only">{accountLabel}</span>
							</TooltipTrigger>
							<TooltipContent className="lg:hidden">
								{accountLabel}
							</TooltipContent>
						</Tooltip>
					) : null}
					{p.cta ? (
						<Button
							variant="secondary"
							size="sm"
							nativeButton={false}
							className="hidden lg:inline-flex"
							render={<WfLink href={p.cta.href} />}
						>
							{p.cta.label}
						</Button>
					) : null}
					<Sheet open={open} onOpenChange={setOpen}>
						<SheetTrigger
							render={
								<Button
									variant="ghost"
									size="icon"
									className="lg:hidden"
									aria-label="Abrir menú"
								/>
							}
						>
							<Menu className="size-[22px]" />
						</SheetTrigger>
						<SheetContent side="top" className="pt-2">
							<SheetHeader className="border-b-0">
								<SheetTitle className="sr-only">Menú</SheetTitle>
							</SheetHeader>
							<nav aria-label="Principal" className="container-page pb-6">
								<ul className="flex flex-col gap-1">
									{menuLinks.map((l) => (
										<li key={l.href + l.label}>
											<WfLink
												href={l.href}
												aria-current={l.current ? "page" : undefined}
												onClick={() => setOpen(false)}
												className="-mx-4 flex h-control-lg items-center rounded-md px-4 font-display text-h3 text-foreground no-underline hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-foreground aria-[current=page]:text-background"
											>
												{l.label}
											</WfLink>
										</li>
									))}
								</ul>
								<div className="mt-6 flex flex-col gap-2 border-t pt-6">
									<span className="type-label text-muted-foreground">Tema</span>
									<ThemeSwitch />
								</div>
								{p.cta ? (
									<Button
										variant="secondary"
										nativeButton={false}
										className="mt-4 w-full"
										render={<WfLink href={p.cta.href} />}
										onClick={() => setOpen(false)}
									>
										{p.cta.label}
									</Button>
								) : null}
							</nav>
						</SheetContent>
					</Sheet>
				</div>
			</header>
		</div>
	);
}

const footerLink =
	"rounded-sm text-on-inverse no-underline hover:underline hover:underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-citron";

export function Footer(p: {
	agencyName?: string;
	logo?: ReactNode;
	description?: string;
	columns?: { title: string; links: { label: string; href: string }[] }[];
	contact?: {
		address?: string;
		phone?: string;
		email?: string;
		hours?: string;
		whatsapp?: string;
	};
	payments?: string[];
	social?: { label: string; href: string }[];
	registry?: string;
	legal?: { label: string; href: string }[];
	year?: number;
	className?: string;
}) {
	const c = p.contact || {};
	const line = (
		icon: "pin" | "phone" | "mail" | "clock",
		content: ReactNode,
	) => (
		<p className="flex gap-2">
			<Icon
				name={icon}
				className="mt-0.5 size-4 shrink-0 text-on-inverse-muted"
			/>
			<span>{content}</span>
		</p>
	);
	return (
		<footer
			className={cn(
				"bg-inverse pt-12 pb-6 text-small text-on-inverse [--ring:var(--citron)] md:pt-16",
				p.className,
			)}
		>
			<div className="container-page">
				<div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-8 lg:grid-cols-[1.6fr_1fr_1fr_1.4fr]">
					<div className="flex max-w-[360px] flex-col items-start gap-4">
						{p.logo || <Logo size={26} name={p.agencyName} inverse />}
						{p.description ? (
							<p className="text-on-inverse-muted">{p.description}</p>
						) : null}
						{c.whatsapp ? (
							<WhatsAppButton phone={c.whatsapp} size="sm">
								Consultar por WhatsApp
							</WhatsAppButton>
						) : null}
					</div>
					{(p.columns || []).map((col) => (
						<nav key={col.title} aria-label={col.title}>
							<h2 className="type-label mb-4 text-on-inverse-muted">
								{col.title}
							</h2>
							<ul className="flex flex-col gap-3">
								{col.links.map((l) => (
									<li key={l.label}>
										<WfLink href={l.href} className={footerLink}>
											{l.label}
										</WfLink>
									</li>
								))}
							</ul>
						</nav>
					))}
					<div>
						<h2 className="type-label mb-4 text-on-inverse-muted">Contacto</h2>
						<address className="flex flex-col gap-3 not-italic">
							{c.address ? line("pin", c.address) : null}
							{c.phone
								? line(
										"phone",
										<a
											className={footerLink}
											href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}
										>
											{c.phone}
										</a>,
									)
								: null}
							{c.email
								? line(
										"mail",
										<a className={footerLink} href={`mailto:${c.email}`}>
											{c.email}
										</a>,
									)
								: null}
							{c.hours ? line("clock", c.hours) : null}
						</address>
					</div>
				</div>

				{p.payments || p.social ? (
					<div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-inverse-line py-6">
						{p.payments ? (
							<div className="flex flex-wrap items-center gap-3">
								<span className="type-label text-on-inverse-muted">
									Medios de pago
								</span>
								<ul className="flex flex-wrap gap-2">
									{p.payments.map((x) => (
										<li
											key={x}
											className="inline-flex h-6 items-center rounded-sm px-2 text-xs font-medium shadow-[inset_0_0_0_1px_var(--inverse-line)]"
										>
											{x}
										</li>
									))}
								</ul>
							</div>
						) : null}
						{p.social ? (
							<ul className="flex flex-wrap gap-2" aria-label="Redes sociales">
								{p.social.map((s) => (
									<li key={s.label}>
										<Button
											variant="outline"
											size="sm"
											nativeButton={false}
											className="border-inverse-line font-medium text-on-inverse hover:border-on-inverse hover:bg-transparent"
											render={
												<a
													href={s.href}
													target="_blank"
													rel="noopener noreferrer"
												/>
											}
										>
											{s.label}
											<ExternalLink className="size-4" data-icon="inline-end" />
										</Button>
									</li>
								))}
							</ul>
						) : null}
					</div>
				) : null}

				<div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-inverse-line pt-6 text-on-inverse-muted">
					<span>
						© {p.year || new Date().getFullYear()} {p.agencyName || "Wayfare"}
					</span>
					{p.registry ? <span>{p.registry}</span> : null}
					{(p.legal || []).map((l) => (
						<WfLink
							key={l.label}
							href={l.href}
							className="rounded-sm text-on-inverse-muted underline underline-offset-3"
						>
							{l.label}
						</WfLink>
					))}
				</div>
			</div>
		</footer>
	);
}
