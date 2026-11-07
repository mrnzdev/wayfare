import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "#/lib/utils";

// Wayfare tag: 24px, mono uppercase label, non-interactive. Add a status dot with
// `<span data-slot="badge-dot" />` as the first child.
const badgeVariants = cva(
	"group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-2 overflow-hidden rounded-pill px-3 font-mono text-label whitespace-nowrap uppercase [&>[data-slot=badge-dot]]:size-1.5 [&>[data-slot=badge-dot]]:rounded-full [&>[data-slot=badge-dot]]:bg-current [&>svg]:pointer-events-none [&>svg]:size-3.5!",
	{
		variants: {
			variant: {
				default: "bg-muted text-muted-foreground",
				citron: "bg-citron text-on-citron",
				lagoon: "bg-lagoon text-on-lagoon",
				brand: "bg-brand text-on-brand",
				outline: "text-foreground shadow-[inset_0_0_0_1px_var(--line-strong)]",
				raised: "bg-card text-card-foreground",
				destructive: "bg-danger-soft text-danger",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

function Badge({
	className,
	variant = "default",
	render,
	...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
	return useRender({
		defaultTagName: "span",
		props: mergeProps<"span">(
			{
				className: cn(badgeVariants({ variant }), className),
			},
			props,
		),
		render,
		state: {
			slot: "badge",
			variant,
		},
	});
}

export { Badge, badgeVariants };
