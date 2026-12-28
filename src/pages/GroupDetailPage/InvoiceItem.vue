<script setup lang="ts">
import { PhFileText } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { RouterLink } from "vue-router";

import type { InvoiceReducedDto } from "@/backend";
import { InvoiceStatus } from "@/backend";
import InvoiceStatusPill from "@/components/InvoiceStatusPill/InvoiceStatusPill.vue";
import { LIST_ROW_CLASS } from "@/components/ListRow/list-row";
import ListRowContent from "@/components/ListRow/ListRowContent.vue";

const props = defineProps<{
  invoice: InvoiceReducedDto;
}>();

const { $t } = useFluent();

const formatDate = (date: Date) => {
  return new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

const isSettled = props.invoice.status === InvoiceStatus.Settled;
</script>

<template>
  <RouterLink
    :to="{ name: 'invoiceDetail', params: { groupId: invoice.groupId, invoiceId: invoice.invoiceId } }"
    :class="[LIST_ROW_CLASS, 'focus-visible:outline-offset-2']"
  >
    <ListRowContent>
      <template #leading>
        <div
          class="flex size-12 shrink-0 items-center justify-center rounded-xl"
          :class="isSettled ? 'bg-util-color-success-50' : 'bg-util-color-yellow-50'"
        >
          <PhFileText
            class="icon-7"
            :class="isSettled ? 'text-util-color-success-600' : 'text-util-color-yellow-600'"
          />
        </div>
      </template>
      <template #title>{{ invoice.name || $t("group-detail-invoice-unnamed") }}</template>
      <template #subtitle>
        {{ $t("group-detail-invoice-created-by", { name: invoice.createdBy.userName }) }}
        · {{ formatDate(invoice.createTime) }}
      </template>
      <template #trailing>
        <InvoiceStatusPill class="shrink-0" :status="invoice.status" />
      </template>
    </ListRowContent>
  </RouterLink>
</template>
