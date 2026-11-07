import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { cn } from "#/lib/utils";

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
	return (
		<RadioGroupPrimitive
			data-slot="radio-group"
			className={cn("grid w-full gap-2", className)}
			{...props}
		/>
	);
}

function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
	return (
		<RadioPrimitive.Root
			data-slot="radio-group-item"
			className={cn(
				"group/radio-group-item peer relative flex aspect-square size-5 shrink-0 cursor-pointer rounded-full border-[1.5px] border-input bg-card outline-none transition-colors after:absolute after:-inset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45 aria-invalid:border-destructive transition-[border-width,border-color] data-checked:border-[6px] data-checked:border-primary",
				className,
			)}
			{...props}
		>
			{/* Wayfare radio: the checked state is a thick ring (border-[6px]), no inner dot. */}
		</RadioPrimitive.Root>
	);
}

export { RadioGroup, RadioGroupItem };
