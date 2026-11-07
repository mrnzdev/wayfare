// Copies MapLibre's (self-contained) web worker into public/, so it is served as a plain file in dev
// and production. Vite would otherwise transform it and inject client code that crashes in a worker.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";

const pkg = new URL("../node_modules/maplibre-gl/", import.meta.url);
const { version } = JSON.parse(readFileSync(new URL("package.json", pkg)));
mkdirSync(new URL("../public/maplibre/", import.meta.url), { recursive: true });
copyFileSync(
	new URL("dist/maplibre-gl-worker.mjs", pkg),
	new URL(`../public/maplibre/maplibre-gl-worker-${version}.mjs`, import.meta.url),
);
console.log(`maplibre worker ${version} copied`);
