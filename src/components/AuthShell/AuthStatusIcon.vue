<script setup lang="ts">
/**
 * Small status icon shown at the top of an `AuthShell` result page. Usage rules live in `auth-shell.usage.ts`.
 * Pass one icon in the default slot. Because the icon is decorative (`aria-hidden`), the page title must give the result.
 */
export interface AuthStatusIconProps {
  /**
   * Color theme for the icon and its background circle.
   * `pending` omits the circle and uses a muted color for a loading spinner while keeping the same box size,
   * so the title below does not shift once the result arrives.
   */
  tone: "pending" | "success" | "warning" | "error";
}

const { tone } = defineProps<AuthStatusIconProps>();

// Write full Tailwind class strings so the CSS scanner picks them up.
const TONE_CLASSES: Record<AuthStatusIconProps["tone"], string> = {
  error: "bg-util-color-error-50 text-util-color-error-600",
  pending: "text-base-text-tertiary",
  success: "bg-util-color-success-50 text-util-color-success-600",
  warning: "bg-util-color-warning-50 text-util-color-warning-600",
};
</script>

<template>
  <div
    aria-hidden="true"
    :class="['flex size-12 items-center justify-center rounded-full [&>svg]:size-6', TONE_CLASSES[tone]]"
  >
    <slot />
  </div>
</template>
