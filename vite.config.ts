import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import wasm from "vite-plugin-wasm"
import { VitePWA } from "vite-plugin-pwa"

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    // Automerge is a WebAssembly module loaded with top-level await.
    wasm(),
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "favicon-96.png", "icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "14 menus",
        short_name: "14 menus",
        description: "Sept jours, deux repas par jour : le planificateur de menus de la semaine.",
        lang: "fr",
        // Relative, so an install served from a sub-path still opens itself.
        start_url: ".",
        display: "standalone",
        orientation: "portrait-primary",
        background_color: "#faf7f2",
        theme_color: "#b4531f",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // The app is entirely local-first, so the whole shell is precached —
        // including Automerge's ~3.5 MB wasm, which is well over the default cap.
        globPatterns: ["**/*.{js,css,html,svg,png,wasm}"],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: { target: "esnext" },
  worker: { format: "es" },
})
