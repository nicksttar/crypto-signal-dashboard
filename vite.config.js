import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { api } from "./server/api.js";

const plugin = { name: "signal-api", configureServer: (s) => { s.middlewares.use(api); }, configurePreviewServer: (s) => { s.middlewares.use(api); } };
const port = 3200;
export default defineConfig({ plugins: [react(), plugin], server: { port, host: "localhost" }, preview: { port, host: "localhost" } });
