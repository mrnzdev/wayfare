"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "#/lib/utils";

function Switch({
	className,
	size = "default",
	...props
}: SwitchPrimitive.Root.Props & {
	size?: "sm" | "default";
}) {
	return (
		<SwitchPrimitive.Root
			data-slot="switch"
			data-size={size}
			className={cn(
				"peer group/switch relative inline-flex shrink-0 cursor-pointer items-center rounded-pill border-[1.5px] border-input bg-muted p-0.5 transition-colors outline-none after:absolute after:-inset-x-0.5 after:-inset-y-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[size=default]:h-6 data-[size=default]:w-11 data-[size=sm]:h-5 data-[size=sm]:w-9 data-checked:border-foreground data-checked:bg-foreground data-disabled:cursor-not-allowed data-disabled:opacity-45",
				className,
			)}
			{...props}
		>
			<SwitchPrimitive.Thumb
				data-slot="switch-thumb"
				className="pointer-events-none block rounded-full bg-muted-foreground transition-[translate,background-color] duration-200 ease-wf group-data-[size=default]/switch:size-[17px] group-data-[size=sm]/switch:size-3.5 data-checked:bg-background group-data-[size=default]/switch:data-checked:translate-x-5 group-data-[size=sm]/switch:data-checked:translate-x-4"
			/>
		</SwitchPrimitive.Root>
	);
}

export { Switch };
