import { createCn } from "cn/config";

// Teach the class merger the Wayfare theme keys from tokens.json, so it knows `text-small` is a
// font size (not a color) and `h-control-md` a height. Without this, `text-on-whatsapp` and
// `text-small` look like the same utility and one of them gets dropped.
export const cn = createCn({
	extend: {
		theme: {
			text: [
				"display-xl",
				"display",
				"h1",
				"h2",
				"h3",
				"body-lg",
				"body",
				"small",
				"label",
			],
			shadow: ["raised", "lift"],
			radius: ["pill"],
			spacing: [
				"control-sm",
				"control-md",
				"control-lg",
				"header",
				"aside",
				"sidebar",
			],
			container: ["page"],
		},
	},
});
