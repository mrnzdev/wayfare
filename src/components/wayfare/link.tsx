import type { Button as ButtonPrimitive } from "@base-ui/react/button";
import type { VariantProps } from "class-variance-authority";
import { createContext, useContext } from "react";
import { Button, type buttonVariants } from "#/components/ui/button";

export type LinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
	href: string;
};

// Wayfare components render links through this context, so the app can plug in its router
// (client-side navigation for internal paths) without the design system depending on it.
const LinkContext = createContext<React.ComponentType<LinkProps>>((p) => (
	<a {...p} />
));

export const LinkProvider = LinkContext.Provider;

export function WfLink(props: LinkProps) {
	const Component = useContext(LinkContext);
	return <Component {...props} />;
}

/** shadcn Button rendered as a link (router-aware through WfLink). */
export function ButtonLink({
	href,
	download,
	...props
}: Omit<ButtonPrimitive.Props, "render" | "nativeButton"> &
	VariantProps<typeof buttonVariants> & { href: string; download?: string }) {
	return (
		<Button
			nativeButton={false}
			render={<WfLink href={href} download={download} />}
			{...props}
		/>
	);
}
