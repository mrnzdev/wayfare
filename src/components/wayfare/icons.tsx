import {
	Banknote,
	Bus,
	CalendarDays,
	Clock,
	CreditCard,
	Globe,
	Landmark,
	Lock,
	type LucideIcon,
	type LucideProps,
	Mail,
	MapPin,
	Phone,
	Route,
	Search,
	ShieldCheck,
	Star,
	Store,
	Sun,
	Users,
	Wallet,
} from "lucide-react";

// Icon scale: 16 (size-4) beside small text and in small buttons, 18 in text buttons (Button's
// default), 20 (size-5) beside body text and in icon buttons, 24 (size-6) for feature icons. Stroke
// stays lucide's 2; only checkmarks inside small filled circles use 2.5, to hold up on colour.
//
// Icons are lucide-react (shadcn's icon set). Components import lucide directly; this registry
// only serves data that names an icon as a string (tour facts, payment options, trust points),
// so that data stays serializable when it comes from the backend.
export const ICON = {
	bank: Landmark,
	bus: Bus,
	calendar: CalendarDays,
	card: CreditCard,
	cash: Banknote,
	clock: Clock,
	globe: Globe,
	lock: Lock,
	mail: Mail,
	phone: Phone,
	pin: MapPin,
	route: Route,
	search: Search,
	shield: ShieldCheck,
	star: Star,
	store: Store,
	sun: Sun,
	users: Users,
	wallet: Wallet,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICON;

export function Icon({ name, ...props }: { name: IconName } & LucideProps) {
	const Component = ICON[name];
	return <Component aria-hidden {...props} />;
}

// lucide has no brand marks; WhatsApp's glyph is drawn here.
export function WhatsAppIcon(props: React.SVGProps<SVGSVGElement>) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="currentColor"
			aria-hidden="true"
			width={18}
			height={18}
			{...props}
		>
			<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2Z" />
		</svg>
	);
}
