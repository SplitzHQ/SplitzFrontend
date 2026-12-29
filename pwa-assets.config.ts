import { defineConfig, minimal2023Preset } from "@vite-pwa/assets-generator/config";

/**
 * Shared PNG encoder options for all generated icons. Uses `quality: 100` because the default (`60`) quantizes into a
 * palette PNG that introduces banding in the plate gradient and alpha edges.
 */
export const PNG_OPTIONS = { compressionLevel: 9, quality: 100 } as const;

/**
 * Generates the transparent-background icons in `public/` (`pwa-*` PNGs and `favicon.ico`) from `public/favicon.svg`.
 * The platform configs generate the iOS and Android masked icons from their dedicated SVG sources.
 * Run `bun run generate-pwa-assets` after a logo change to run all three configs.
 * See `src/components/BrandWordmark/brand.usage.ts` for icon rules.
 */
export default defineConfig({
  images: ["public/favicon.svg"],
  preset: {
    ...minimal2023Preset,
    apple: { sizes: [] },
    maskable: { sizes: [] },
    png: PNG_OPTIONS,
  },
});
