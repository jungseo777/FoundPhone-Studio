import { localIconPlugin } from "./scripts/local-icon-plugin";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig(({ command }) => ({
  base: "./",
  optimizeDeps: { entries: ["index.html"] },
  plugins: [
    localIconPlugin(command),
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // work.json (the story, now >10 MB with its embedded media)
      // is too large to precache: warn and leave it out instead of
      // failing the build. It loads from the network at runtime, so
      // online play is unaffected; only offline play is limited.
      showMaximumFileSizeToCacheInBytesWarning: true,
      manifest: {
        name: "捡手机",
        short_name: "捡手机",
        display: "standalone",
        background_color: "#000000",
        theme_color: "#000000",
        icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml" }],
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ["**/*.{js,css,html,svg,json,txt,png,jpg}"],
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
