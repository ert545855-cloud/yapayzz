import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// PANEL_BASE: panel bir alt yolda yayınlanırsa (ör. GitHub Pages: /sirket-paneli/).
export default defineConfig({ base: process.env.PANEL_BASE ?? "/", plugins: [react()] });
