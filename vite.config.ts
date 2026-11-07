import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const config = defineConfig({
	resolve: { tsconfigPaths: true },
	// Pre-bundle the map at startup; discovering it on first visit re-optimizes deps mid-session
	// and briefly serves two copies of React ("Invalid hook call").
	optimizeDeps: {
		include: ["maplibre-gl", "react-map-gl/maplibre", "supercluster"],
	},
	plugins: [
		cloudflare({ viteEnvironment: { name: "ssr" } }),

		tailwindcss(),
		tanstackStart(),
		viteReact(),
	],
});

export default config;
