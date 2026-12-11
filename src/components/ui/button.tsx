import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "#/lib/utils.ts";

// Wayfare: pill buttons at the three control heights (40/48/56), one 2px focus ring.
// Icons: put `data-icon="inline-start" | "inline-end"` on a lucide icon child.
// Links: `<Button render={<AppLink href="…" />} nativeButton={false}>`.
const buttonVariants = cva(
	"group/button relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-pill border-[1.5px] border-transparent font-semibold whitespace-nowrap no-underline transition-[background-color,border-color,transform,filter] duration-150 ease-wf outline-none select-none touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:not-aria-[haspopup]:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 aria-busy:cursor-progress aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px] [&_svg[data-icon=inline-end]]:transition-transform [&_svg[data-icon=inline-end]]:duration-200 hover:[&_svg[data-icon=inline-end].lucide-arrow-right]:translate-x-1",
	{
		variants: {
			variant: {
				default:
					"bg-primary text-primary-foreground hover:bg-brand-press aria-expanded:bg-brand-press",
				secondary:
					"bg-secondary text-secondary-foreground hover:bg-secondary/90",
				outline:
					"border-line-strong bg-transparent text-foreground hover:bg-muted aria-expanded:bg-muted",
				ghost:
					"bg-transparent text-foreground hover:bg-muted aria-expanded:bg-muted aria-pressed:text-brand-text",
				destructive: "bg-destructive text-paper-raised hover:bg-destructive/90",
				whatsapp: "bg-whatsapp text-on-whatsapp hover:brightness-95",
				link: "h-auto! rounded-sm px-0! text-foreground underline decoration-line-strong decoration-1 underline-offset-3 hover:decoration-2",
			},
			size: {
				// xs / icon-xs serve shadcn internals (combobox clear, calendar nav); pages use sm and up.
				xs: "h-8 gap-1.5 px-3 text-small [&_svg:not([class*='size-'])]:size-4",
				sm: "h-control-sm px-4 text-small [&_svg:not([class*='size-'])]:size-4",
				default: "h-control-md px-6 text-body",
				lg: "h-control-lg px-8 text-body",
				"icon-xs":
					"size-6 after:absolute after:-inset-2.5 [&_svg:not([class*='size-'])]:size-3.5",
				"icon-sm":
					"size-8 after:absolute after:-inset-1.5 [&_svg:not([class*='size-'])]:size-4",
				icon: "size-control-sm after:absolute after:-inset-0.5 [&_svg:not([class*='size-'])]:size-5",
				"icon-lg": "size-control-md [&_svg:not([class*='size-'])]:size-5",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

function Button({
	className,
	variant = "default",
	size = "default",
	...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
	return (
		<ButtonPrimitive
			data-slot="button"
			className={cn(buttonVariants({ variant, size, className }))}
			{...props}
		/>
	);
}

export { Button, buttonVariants };
