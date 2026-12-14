<script setup lang="ts">
import { useElementSize } from "@vueuse/core";
import { computed, useTemplateRef } from "vue";

import { BACKDROP_COLORS, backdropShapes, clamp01, type BackdropConfig, type BackdropFade } from "./brand-backdrop";

/**
 * Renders a decorative Splitz brand backdrop sized to its container.
 * See `brand-backdrop.usage.ts` for placement and usage rules.
 *
 * The SVG `viewBox` tracks the element's CSS pixel dimensions so shapes keep a consistent physical size when the
 * container resizes (larger boxes show more shapes instead of scaling them up).
 */
export interface BrandBackdropProps {
  /** Backdrop preset to render, such as `SIGN_IN_BACKDROP`. */
  config: BackdropConfig;
}

const { config } = defineProps<BrandBackdropProps>();

/**
 * CSS mask gradients for each supported fade mode.
 * Applied to the wrapper element so the fade scales with the container rather than SVG coordinates.
 */
const FADE_MASKS: Record<BackdropFade, string | undefined> = {
  corner: "radial-gradient(circle at 100% 0%, black 12%, transparent 70%)",
  none: undefined,
};

const container = useTemplateRef<HTMLElement>("container");
const { width, height } = useElementSize(container);

const hasMeasuredSize = computed(() => width.value > 0 && height.value > 0);
const boxSize = computed(() => ({
  height: Math.max(1, Math.round(height.value)),
  width: Math.max(1, Math.round(width.value)),
}));
const shapes = computed(() => backdropShapes(config, boxSize.value.width, boxSize.value.height));

const maskStyle = computed(() => {
  const mask = FADE_MASKS[config.fade];
  return mask ? { WebkitMaskImage: mask, maskImage: mask } : undefined;
});

/**
 * Blends between the dot token (0) and the diamond token (1) in OKLCH space.
 * Applied via inline CSS style because CSS variables inside `color-mix()` do not resolve reliably in SVG presentation
 * attributes across browsers.
 */
function blendShapeColor(mix: number): string {
  const diamondPercent = Math.round(clamp01(mix) * 100);
  return `color-mix(in oklch, ${BACKDROP_COLORS.diamond} ${diamondPercent}%, ${BACKDROP_COLORS.dot})`;
}
</script>

<template>
  <div ref="container" aria-hidden="true" class="pointer-events-none overflow-hidden" :style="maskStyle">
    <svg
      v-if="hasMeasuredSize"
      :viewBox="`0 0 ${boxSize.width} ${boxSize.height}`"
      class="block size-full"
      preserveAspectRatio="xMidYMid slice"
    >
      <g :style="{ opacity: config.opacity }">
        <rect
          v-for="(shape, index) in shapes"
          :key="index"
          :x="shape.cx - shape.size / 2"
          :y="shape.cy - shape.size / 2"
          :width="shape.size"
          :height="shape.size"
          :rx="shape.rx"
          :transform="`rotate(45 ${shape.cx} ${shape.cy})`"
          :style="{ fill: blendShapeColor(shape.mix) }"
        />
      </g>
    </svg>
  </div>
</template>
