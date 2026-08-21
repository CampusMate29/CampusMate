import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

export default defineConfig({
  plugins: [
    tsConfigPaths(),
    tailwindcss(),
    tanstackStart(),
    // react's vite plugin must come after start's vite plugin
    viteReact(),
    // Build-only production server. Auto-detects Vercel (which sets the
    // VERCEL env var during every build there, including Git-integration
    // builds that never touch package.json scripts) so `vercel deploy`
    // works with zero extra project-settings configuration. Falls back to
    // Cloudflare otherwise; override either with NITRO_PRESET for other
    // hosts (e.g. NITRO_PRESET=node-server).
    nitro({
      preset:
        process.env["NITRO_PRESET"] ?? (process.env["VERCEL"] ? "vercel" : "cloudflare-module"),
    }),
  ],
  environments: {
    ssr: {
      build: {
        // Use our SSR error-wrapper (src/server.ts) as the server entry
        // instead of TanStack Start's default bundled entry.
        rollupOptions: { input: "./src/server.ts" },
      },
    },
  },
});
