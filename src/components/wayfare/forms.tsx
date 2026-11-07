import { Minus, Plus } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "#/components/ui/button";
import { cn } from "#/lib/utils";

// Guest counter: label + hint on the left, round −/+ buttons around the value.
// shadcn has no number stepper; this composes its Button.
export function Stepper(p: {
	label: string;
	hint?: string;
	unit?: string;
	min?: number;
	max?: number;
	value?: number;
	defaultValue?: number;
	onChange?: (n: number) => void;
	className?: string;
}) {
	const min = p.min ?? 0;
	const max = p.max ?? 20;
	const [inner, setInner] = useState(p.defaultValue ?? min);
	const controlled = p.value != null;
	const v = controlled ? (p.value as number) : inner;
	const id = useId();
	const unit = p.unit || p.label.toLowerCase();
	function set(n: number) {
		const next = Math.max(min, Math.min(max, n));
		if (next === v) return;
		if (!controlled) setInner(next);
		p.onChange?.(next);
	}
	// aria-disabled (not disabled) so focus stays on the button when a bound is reached.
	function btn(delta: number, label: string) {
		const off = delta < 0 ? v <= min : v >= max;
		return (
			<Button
				variant="outline"
				size="icon"
				className="border-input after:-inset-[3px] hover:border-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:border-input aria-disabled:hover:bg-transparent"
				aria-label={`${label} ${unit}`}
				aria-disabled={off || undefined}
				onClick={() => !off && set(v + delta)}
			>
				{delta < 0 ? <Minus strokeWidth={2.2} /> : <Plus strokeWidth={2.2} />}
			</Button>
		);
	}
	return (
		<fieldset
			className={cn(
				"m-0 flex min-w-0 items-center justify-between gap-4 border-0 p-0 py-3",
				p.className,
			)}
			aria-labelledby={id}
		>
			<div>
				<div id={id} className="font-semibold">
					{p.label}
				</div>
				{p.hint ? (
					<div className="text-small text-muted-foreground">{p.hint}</div>
				) : null}
			</div>
			<div className="flex items-center gap-2">
				{btn(-1, "Quitar")}
				<output
					className="min-w-8 text-center text-body-lg font-semibold tabular-nums"
					aria-live="polite"
				>
					{v}
				</output>
				{btn(1, "Agregar")}
			</div>
		</fieldset>
	);
}
