<script setup lang="ts">
import { computed } from "vue";

/**
 * Small count badge positioned at the corner of a control. See `notification.usage.ts`.
 * The caller sets the corner offset via `class`, and the parent element must be `relative`.
 * Screen readers skip the badge, so include the count in the control's accessible name.
 */
export interface NotificationBadgeProps {
  /** Number to display. Zero hides the badge. */
  count: number;
  /**
   * `neutral` renders the dark badge used on the notification bell and avatar.
   * `brand` uses the primary brand fill for the home filter button while a filter is active.
   */
  tone?: "neutral" | "brand";
}

/** Counts above this limit display as "99+" so the badge stays compact. */
const MAX_COUNT = 99;

const { count, tone = "neutral" } = defineProps<NotificationBadgeProps>();

const BADGE_TONE_CLASS: Record<NonNullable<NotificationBadgeProps["tone"]>, string> = {
  brand: "bg-base-bg-brand-solid text-base-text-primary-reverse",
  neutral: "bg-base-bg-primary-reverse text-base-text-primary-reverse",
};

const text = computed(() => (count > MAX_COUNT ? `${MAX_COUNT}+` : String(count)));
</script>

<template>
  <Transition name="badge">
    <span
      v-if="count > 0"
      aria-hidden="true"
      :class="[
        'pointer-events-none absolute flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold ring-2 ring-base-bg-secondary_alt',
        BADGE_TONE_CLASS[tone],
      ]"
    >
      {{ text }}
    </span>
  </Transition>
</template>

<style scoped>
.badge-enter-active {
  transition:
    transform var(--motion-duration-container) var(--motion-easing-pop),
    opacity var(--motion-duration-state) var(--motion-easing-standard);
}

.badge-leave-active {
  transition:
    transform var(--motion-duration-exit) var(--motion-easing-exit),
    opacity var(--motion-duration-exit) var(--motion-easing-exit);
}

.badge-enter-from,
.badge-leave-to {
  opacity: 0;
  transform: scale(0.4);
}
</style>
