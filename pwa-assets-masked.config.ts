import { defineConfig, minimal2023Preset } from "@vite-pwa/assets-generator/config";

import { PNG_OPTIONS } from "./pwa-assets.config";

/**
 * Generates the Android maskable icon from `public/app-icon-android.svg`.
 *
 * Android applies different masks by device and launcher. The source is an opaque square with no outer margin and no
 * decoration tied to a particular mask. The glyph needs no padding: its farthest point is at 71% of the radius, and
 * the maskable safe zone ends at 80%.
 */
export default defineConfig({
  images: ["public/app-icon-android.svg"],
  preset: {
    apple: { sizes: [] },
    maskable: { ...minimal2023Preset.maskable, padding: 0 },
    png: PNG_OPTIONS,
    transparent: { sizes: [] },
  },
});
