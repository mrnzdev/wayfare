import { Button } from "#/components/ui/button";
import { cn } from "#/lib/utils";
import { WhatsAppIcon } from "./icons";
import { waHref } from "./lib";

export function Logo(p: {
	size?: number;
	mark?: boolean;
	name?: string;
	src?: string;
	// On the dark footer band the notches take the band's color.
	inverse?: boolean;
	className?: string;
}) {
	const size = p.size || 28;
	const name = p.name || "wayfare";
	if (p.src)
		return (
			<img
				src={p.src}
				alt={name}
				height={Math.round(size * 1.1)}
				className={cn("block w-auto", p.className)}
			/>
		);
	const notch = p.inverse ? "var(--inverse)" : "var(--paper)";
	return (
		<span
			className={cn(
				"inline-flex items-center gap-[0.32em] font-display leading-none font-extrabold tracking-[-0.045em]",
				p.inverse ? "text-on-inverse" : "text-foreground",
				p.className,
			)}
			style={{ fontSize: size }}
			role="img"
			aria-label={name}
		>
			<svg
				width={size * 1.1}
				height={size * 1.1}
				viewBox="0 0 32 32"
				aria-hidden
			>
				<rect x={1} y={3} width={30} height={26} rx={8} fill="var(--brand)" />
				<circle cx={1} cy={16} r={4} fill={notch} />
				<circle cx={31} cy={16} r={4} fill={notch} />
				<path
					d="M22 7.5V24.5"
					stroke="var(--on-brand)"
					strokeWidth={2.4}
					strokeLinecap="round"
					strokeDasharray="0.1 4.2"
				/>
				<rect
					x={7}
					y={11}
					width={9}
					height={2.6}
					rx={1.3}
					fill="var(--on-brand)"
				/>
				<rect
					x={7}
					y={17}
					width={6}
					height={2.6}
					rx={1.3}
					fill="var(--on-brand)"
				/>
			</svg>
			{p.mark ? null : <span aria-hidden>{name}</span>}
		</span>
	);
}

export function WhatsAppButton(p: {
	phone: string;
	message?: string;
	children?: React.ReactNode;
	size?: "sm" | "default";
	block?: boolean;
	floating?: boolean;
	className?: string;
}) {
	return (
		<Button
			variant="whatsapp"
			// Floating: a round icon, so it covers as little of the page under it as possible.
			size={p.floating ? "icon-lg" : p.size}
			nativeButton={false}
			className={cn(
				p.block && "w-full",
				p.floating &&
					"fixed right-[max(--spacing(4),env(safe-area-inset-right))] bottom-[max(--spacing(4),env(safe-area-inset-bottom))] z-50 shadow-lift",
				p.className,
			)}
			render={
				<a
					href={waHref(p.phone, p.message)}
					target="_blank"
					rel="noopener noreferrer"
				/>
			}
		>
			<WhatsAppIcon className={p.floating ? "size-6" : undefined} />
			<span className={p.floating ? "sr-only" : undefined}>
				{p.children || "Consultar por WhatsApp"}
			</span>
			<span className="sr-only"> (se abre en una pestaña nueva)</span>
		</Button>
	);
}
