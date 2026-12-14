<script setup lang="ts">
import { useElementSize } from "@vueuse/core";
import { computed, useTemplateRef } from "vue";

import {
  clamp01,
  PATTERN_COLORS,
  patternShapes,
  type AppPattern,
  type AppPatternFade,
  type PatternShape,
} from "./brand-pattern";

/**
 * Renders a decorative Splitz brand pattern sized to its container.
 * See `brand-pattern.usage.ts` for placement and usage rules.
 *
 * The SVG `viewBox` tracks the element's CSS pixel dimensions so shapes keep a consistent physical size when the
 * container resizes (larger boxes show more shapes instead of scaling them up).
 */
export interface BrandPatternProps {
  /** Pattern preset to render, such as `SIGN_IN_PATTERN`. */
  pattern: AppPattern;
}

const { pattern } = defineProps<BrandPatternProps>();

/**
 * CSS mask gradients for each supported fade mode.
 * Applied to the wrapper element so the fade scales with the container rather than SVG coordinates.
 */
const FADE_MASKS: Record<AppPatternFade, string | undefined> = {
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
const shapes = computed(() => patternShapes(pattern.kind, pattern.settings, boxSize.value.width, boxSize.value.height));

const maskStyle = computed(() => {
  const mask = FADE_MASKS[pattern.fade];
  return mask ? { WebkitMaskImage: mask, maskImage: mask } : undefined;
});

/** Blends between the dot token (0) and the diamond token (1) in OKLCH space. */
function blendShapeColor(mix: number): string {
  const diamondPercent = Math.round(clamp01(mix) * 100);
  return `color-mix(in oklch, ${PATTERN_COLORS.diamond} ${diamondPercent}%, ${PATTERN_COLORS.dot})`;
}

/**
 * Returns inline fill or stroke CSS properties for one shape.
 * Inline styles are used instead of SVG presentation attributes because CSS custom properties in `color-mix()` do not
 * resolve reliably in presentation attributes across browsers.
 */
function shapePaintStyle(shape: PatternShape): Record<string, string | number> {
  const color = blendShapeColor(shape.mix);
  return shape.outline ? { fill: "none", stroke: color, strokeWidth: shape.outline } : { fill: color };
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
      <g :style="{ opacity: pattern.settings.opacity }">
        <rect
          v-for="(shape, index) in shapes"
          :key="index"
          :x="shape.cx - shape.size / 2"
          :y="shape.cy - shape.size / 2"
          :width="shape.size"
          :height="shape.size"
          :rx="shape.rx"
          :transform="`rotate(${shape.rotate} ${shape.cx} ${shape.cy})`"
          :style="shapePaintStyle(shape)"
        />
      </g>
    </svg>
  </div>
</template>
