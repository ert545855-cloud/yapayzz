import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// "vite build --mode demo" tek dosyalık, internetsiz çalışan tanıtım sürümü üretir.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === "demo" ? [viteSingleFile()] : [])],
  build: mode === "demo" ? { outDir: "dist-demo", assetsInlineLimit: 100_000_000 } : {
    // PDF okuyucu .mjs olarak çıkmasın: bazı sunucular bu uzantıyı betik diye göndermez
    rolldownOptions: { output: { assetFileNames: (a) => (a.names?.[0]?.endsWith(".mjs") ? "assets/[name]-[hash].js" : "assets/[name]-[hash][extname]") } },
  },
}));
