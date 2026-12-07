<script setup lang="ts">
/**
 * Decorative status icon framed by three concentric fading rings, used at the top of a result screen.
 * Usage rules live in `status-badge.usage.ts`.
 *
 * Pass one icon in the default slot. Because the badge is decorative (`aria-hidden`), the screen heading
 * must communicate the result. The rings sit inside the component box, so the badge reserves its full
 * size in layout flow.
 */
export interface StatusBadgeProps {
  /** Color tone for the icon, core tint, and outer rings. */
  tone: "success" | "warning" | "error";
}

const { tone } = defineProps<StatusBadgeProps>();

// Write full Tailwind class strings so the CSS scanner picks them up.
// The core uses 15% opacity so it stays a light tint in dark mode.
const TONE_CLASSES: Record<StatusBadgeProps["tone"], { core: string; ring: string }> = {
  error: {
    core: "bg-comp-status-badge-error-core/15 text-comp-status-badge-error-icon",
    ring: "border-comp-status-badge-error-ring",
  },
  success: {
    core: "bg-comp-status-badge-success-core/15 text-comp-status-badge-success-icon",
    ring: "border-comp-status-badge-success-ring",
  },
  warning: {
    core: "bg-comp-status-badge-warning-core/15 text-comp-status-badge-warning-icon",
    ring: "border-comp-status-badge-warning-ring",
  },
};

// Concentric rings ordered from inner to outer, with even spacing and decreasing opacity so they fade into the page.
const RING_CLASSES = ["inset-8 opacity-50", "inset-4 opacity-31", "inset-0 opacity-12"] as const;
</script>

<template>
  <div class="relative flex size-42 shrink-0 items-center justify-center">
    <!-- Fade the rings toward the bottom so the lower half stays quiet above the screen title. -->
    <div class="absolute inset-0 mask-b-from-40%">
      <span
        v-for="ringClass in RING_CLASSES"
        :key="ringClass"
        aria-hidden="true"
        :class="['absolute rounded-full border', ringClass, TONE_CLASSES[tone].ring]"
      />
    </div>
    <div
      aria-hidden="true"
      :class="[
        'relative flex size-18 items-center justify-center rounded-full [&>svg]:size-8',
        TONE_CLASSES[tone].core,
      ]"
    >
      <slot />
    </div>
  </div>
</template>
