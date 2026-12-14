"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "#/lib/utils";

const toggleVariants = cva(
	"group/toggle relative inline-flex cursor-pointer items-center justify-center gap-2 rounded-pill font-medium whitespace-nowrap transition-[background-color,color,border-color,box-shadow,scale] duration-150 ease-wf outline-none active:scale-[0.97] touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
	{
		variants: {
			variant: {
				default:
					"bg-transparent text-foreground hover:bg-muted data-pressed:bg-muted",
				// Filter chip: outlined pill, solid ink when on.
				chip: "border-[1.5px] border-input bg-card text-foreground after:absolute after:-inset-[3px] hover:not-data-pressed:border-foreground data-pressed:border-foreground data-pressed:bg-foreground data-pressed:text-background",
				// Segmented control option: sits in a muted track, lifts when on.
				segment:
					"flex-1 text-muted-foreground hover:text-foreground data-pressed:bg-card data-pressed:font-semibold data-pressed:text-foreground data-pressed:shadow-raised",
			},
			size: {
				default: "h-control-sm px-4 text-small",
				sm: "h-8 px-3 text-small",
			},
		},
		compoundVariants: [{ variant: "segment", className: "h-full px-2" }],
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

function Toggle({
	className,
	variant = "default",
	size = "default",
	...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
	return (
		<TogglePrimitive
			data-slot="toggle"
			className={cn(toggleVariants({ variant, size, className }))}
			{...props}
		/>
	);
}

export { Toggle, toggleVariants };
