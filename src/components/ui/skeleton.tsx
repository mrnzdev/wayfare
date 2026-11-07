import { cn } from "#/lib/utils";

// Wayfare shimmer: a light sweep over paper-sunk (still under reduced motion).
// Size it with utilities so it takes the exact box of the content it stands in for.
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="skeleton"
			aria-hidden
			className={cn(
				"rounded-pill bg-muted bg-[linear-gradient(90deg,transparent_0,var(--paper-raised)_50%,transparent_100%)] bg-size-[200%_100%] bg-no-repeat animate-shimmer motion-reduce:animate-none motion-reduce:bg-none",
				className,
			)}
			{...props}
		/>
	);
}

export { Skeleton };
