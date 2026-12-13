import { localIconPlugin } from "./scripts/local-icon-plugin";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig(({ command }) => ({
  base: "./",
  optimizeDeps: { entries: ["index.html", "player.html"] },
  plugins: [
    localIconPlugin(command),
    react(),
    VitePWA({
      registerType: "prompt",
      manifest: {
        name: "捡手机 FoundPhone Studio",
        short_name: "捡手机",
        theme_color: "#f5f4f0",
        background_color: "#f5f4f0",
        display: "standalone",
        icons: [
          {
            src: "icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg}"],
        maximumFileSizeToCacheInBytes: 4000000,
        // Dual-story site: the root story's service worker scope covers
        // subpath stories too, and its navigation fallback would serve
        // the root index.html for a subpath story's first visit. The
        // dual build sets PWA_NAV_DENY_SUBPATH for the root build only,
        // so subpath navigations fall through to the network (and then
        // to that story's own narrower-scoped service worker).
        navigateFallbackDenylist: process.env.PWA_NAV_DENY_SUBPATH
          ? [new RegExp(process.env.PWA_NAV_DENY_SUBPATH)]
          : [],
      },
    }),
  ],
}));
