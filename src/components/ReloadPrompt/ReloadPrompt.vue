<script setup lang="ts">
// The prompt for a new app version. The app mounts one instance in App.vue.
import { useIntervalFn, useSessionStorage } from "@vueuse/core";
import { useFluent } from "fluent-vue";
import { useRegisterSW } from "virtual:pwa-register/vue";
import { watch } from "vue";
import { toast } from "vue-sonner";

/**
 * Shows a toast when a new app version is ready. It renders nothing.
 * Usage rules live in `reload-prompt.usage.ts`.
 */

/** Interval between background service worker update checks. */
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;
/** Script path of the old dev service worker registered before dev PWA support was turned off. */
const DEV_SW_PATH = "/dev-sw.js";
/** Session storage key tracking whether the user closed the update prompt in this browser session. */
const DISMISSED_STORAGE_KEY = "reloadPromptDismissed";

/**
 * Unregisters any leftover dev service worker from earlier dev server runs.
 * Without cleanup, an old worker can keep serving a stale `index.html` from cache.
 */
async function removeDevServiceWorker(): Promise<void> {
  const registrations = await navigator.serviceWorker.getRegistrations();
  const devRegistrations = registrations.filter((reg) =>
    [reg.installing, reg.waiting, reg.active].some(
      (worker) => worker && new URL(worker.scriptURL).pathname === DEV_SW_PATH
    )
  );
  await Promise.all(devRegistrations.map((reg) => reg.unregister()));
}

if (import.meta.env.DEV && "serviceWorker" in navigator) {
  void removeDevServiceWorker();
}

const { $t } = useFluent();

let registration: ServiceWorkerRegistration | undefined;
const { resume: startUpdateChecks } = useIntervalFn(() => void registration?.update(), UPDATE_CHECK_INTERVAL_MS, {
  immediate: false,
});

const { needRefresh, updateServiceWorker } = useRegisterSW({
  onRegistered(swRegistration) {
    if (swRegistration) {
      registration = swRegistration;
      startUpdateChecks();
    }
  },
});

/**
 * Stays true after the user closes the prompt with the X button or a swipe.
 * The waiting service worker sets `needRefresh` again on each open or hourly check,
 * so this flag keeps the prompt hidden until the next session.
 */
const isDismissedForSession = useSessionStorage(DISMISSED_STORAGE_KEY, false);

/** Shows the update toast at the bottom center so it never covers the page title. */
function showUpdateToast(): void {
  toast.info($t("reload-prompt-new-version"), {
    action: {
      label: $t("reload-prompt-update"),
      onClick: () => updateServiceWorker(true),
    },
    closeButton: true,
    duration: Infinity,
    // Only the X button and swipe gestures trigger onDismiss; tapping Update does not.
    onDismiss: () => {
      isDismissedForSession.value = true;
    },
    position: "bottom-center",
  });
}

watch(needRefresh, (hasUpdate) => {
  if (hasUpdate && !isDismissedForSession.value) {
    showUpdateToast();
  }
});
</script>

<template></template>
