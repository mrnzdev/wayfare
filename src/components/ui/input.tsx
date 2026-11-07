import { Input as InputPrimitive } from "@base-ui/react/input";
import type * as React from "react";
import { cn } from "#/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
	return (
		<InputPrimitive
			type={type}
			data-slot="input"
			className={cn(
				"h-control-md px-4 w-full min-w-0 rounded-md border-[1.5px] border-input bg-card text-body text-foreground transition-colors outline-none placeholder:text-muted-foreground hover:border-foreground focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45 aria-invalid:border-destructive",
				className,
			)}
			{...props}
		/>
	);
}

export { Input };
