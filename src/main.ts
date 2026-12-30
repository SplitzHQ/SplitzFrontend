// sort-imports-ignore
/* eslint-disable @typescript-eslint/no-unsafe-argument */
import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";

import "./assets/base.css";
import "./assets/color.css";
import { createApp } from "vue";

import { createAppFluent } from "@/libs/fluent";

import App from "./App.vue";
import router from "./router";

const app = createApp(App);

app.use(createPinia());
app.use(PiniaColada, {});
app.use(router);
app.use(createAppFluent());

// Avoid an initial page transition while the router resolves its first navigation.
// https://router.vuejs.org/guide/advanced/transitions.html#initial-navigation-and-transitions
void router.isReady().finally(() => app.mount("#app"));
