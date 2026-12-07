import { defineConfig, minimal2023Preset } from "@vite-pwa/assets-generator/config";

import { PNG_OPTIONS } from "./pwa-assets.config";

/**
 * Generates the iOS home-screen icon from `public/app-icon-masked.svg`.
 *
 * The source contains decoration shaped for the iOS rounded-square mask, so this pass must not produce Android icons.
 */
export default defineConfig({
  images: ["public/app-icon-masked.svg"],
  preset: {
    apple: { ...minimal2023Preset.apple, padding: 0 },
    maskable: { sizes: [] },
    png: PNG_OPTIONS,
    transparent: { sizes: [] },
  },
});
