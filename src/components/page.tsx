import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "#/lib/utils";

// Page layout primitives. Every page is built from these, so spacing, headings and
// breakpoints stay identical across the site (Consistency rules in the design system).

type Div = React.ComponentProps<"div">;

/** A titled band of the page: 64px apart on desktop, 48px on phones. */
export function Section({
	className,
	...props
}: React.ComponentProps<"section">) {
	return <section className={cn("mt-12 md:mt-16", className)} {...props} />;
}

/** Title block above a section's content, with optional actions on the right. */
export function SectionHeader(p: {
	title: ReactNode;
	id?: string;
	lead?: ReactNode;
	actions?: ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8",
				p.className,
			)}
		>
			<div className="flex flex-col gap-2">
				<H2 id={p.id}>{p.title}</H2>
				{p.lead ? <Lead>{p.lead}</Lead> : null}
			</div>
			{p.actions}
		</div>
	);
}

// Heading scale: H1 = display (page title), H2 = section, H3 = sub-section, H4 = card/item.
export function H1({ className, ...props }: React.ComponentProps<"h1">) {
	return (
		<h1 className={cn("font-display text-display", className)} {...props} />
	);
}
export function H2({ className, ...props }: React.ComponentProps<"h2">) {
	return <h2 className={cn("font-display text-h1", className)} {...props} />;
}
export function H3({ className, ...props }: React.ComponentProps<"h2">) {
	return <h2 className={cn("font-display text-h2", className)} {...props} />;
}
export function H4({ className, ...props }: React.ComponentProps<"h3">) {
	return <h3 className={cn("font-display text-h3", className)} {...props} />;
}

/** Intro paragraph under a title. */
export function Lead({ className, ...props }: React.ComponentProps<"p">) {
	return (
		<p
			className={cn(
				"max-w-[56ch] text-body-lg text-muted-foreground",
				className,
			)}
			{...props}
		/>
	);
}

/** Mono uppercase eyebrow / meta label. */
export function Eyebrow({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			className={cn("type-label text-muted-foreground", className)}
			{...props}
		/>
	);
}

/** Card grid: 3 columns on desktop, 2 on tablets, 1 on phones. `two` caps it at 2. */
export function Grid({ className, two, ...props }: Div & { two?: boolean }) {
	return (
		<div
			className={cn(
				"grid grid-cols-1 gap-6 md:grid-cols-2",
				!two && "lg:grid-cols-3",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * A row of exactly three (reviews, related tours): a grid on desktop, a sideways-scrolling
 * rail below it instead of leaving an orphan. Focusable when it holds no links, so keyboard
 * users can scroll it.
 */
export function Rail({
	className,
	label,
	focusable,
	...props
}: React.ComponentProps<"section"> & { label?: string; focusable?: boolean }) {
	return (
		<section
			aria-label={label}
			tabIndex={focusable ? 0 : undefined}
			className={cn(
				"-mx-(--gutter-page) flex snap-x snap-mandatory scroll-px-(--gutter-page) gap-6 overflow-x-auto px-(--gutter-page) py-1 [scrollbar-width:none] *:shrink-0 *:basis-[min(320px,80%)] *:snap-start",
				"lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:p-0 lg:*:basis-auto",
				"focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
				className,
			)}
			{...props}
		/>
	);
}

/** Main content + sticky aside (booking box, order summary). Stacks below desktop. */
export function Split({ className, ...props }: Div) {
	return (
		<div
			className={cn(
				"mt-12 grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,1fr)_var(--spacing-aside)] lg:gap-16",
				className,
			)}
			{...props}
		/>
	);
}
export function Aside({
	className,
	style,
	...props
}: React.ComponentProps<"aside">) {
	// Taller than the window (booking box on a laptop): it scrolls until its main action shows.
	const [ref, top] = useStickySide();
	return (
		<aside
			ref={ref}
			className={cn("flex min-w-0 flex-col gap-4 lg:sticky", className)}
			style={{ top, ...style }}
			{...props}
		/>
	);
}

/**
 * A sidebar that never scrolls on its own: pinned at the top while it fits the window; when it is
 * taller, it scrolls with the page until its bottom shows, then stays pinned there.
 */
export function useStickySide(gap = 24) {
	const ref = useRef<HTMLElement>(null);
	const [top, setTop] = useState(gap);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const update = () =>
			setTop(Math.min(gap, window.innerHeight - el.offsetHeight - gap));
		update();
		const ro = new ResizeObserver(update);
		ro.observe(el);
		window.addEventListener("resize", update);
		return () => {
			ro.disconnect();
			window.removeEventListener("resize", update);
		};
	}, [gap]);
	return [ref, top] as const;
}

/** Vertical rhythm inside a column: 48px between blocks (`sub`: 24px). */
export function Stack({ className, sub, ...props }: Div & { sub?: boolean }) {
	return (
		<div
			className={cn(
				"flex min-w-0 flex-col",
				sub ? "gap-6" : "gap-12",
				className,
			)}
			{...props}
		/>
	);
}

/** 48px round icon tile (confirmation steps, contact rows). */
export function IconTile({ className, ok, ...props }: Div & { ok?: boolean }) {
	return (
		<div
			aria-hidden
			className={cn(
				"grid size-12 shrink-0 place-items-center rounded-full",
				ok ? "bg-lagoon text-on-lagoon" : "bg-muted text-foreground",
				className,
			)}
			{...props}
		/>
	);
}
