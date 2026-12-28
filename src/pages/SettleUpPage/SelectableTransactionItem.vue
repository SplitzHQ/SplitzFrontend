<script setup lang="ts">
import type { TransactionDto } from "@/backend";
import SelectableRow from "@/components/SelectableRow/SelectableRow.vue";
import TransactionItemContent from "@/components/TransactionItem/TransactionItemContent.vue";

/** Props for `SelectableTransactionItem`. */
export interface SelectableTransactionItemProps {
  /** Transaction shown in the row. */
  transaction: TransactionDto;
  /** Whether this transaction is included in the settlement selection. */
  selected: boolean;
}

/** Transaction row used on `SelectTransactionsPage`. `SelectableRow` handles selection state and the check mark. */
defineProps<SelectableTransactionItemProps>();

const emit = defineEmits<{
  /** Fired when the user toggles this transaction. */
  toggle: [];
}>();
</script>

<template>
  <SelectableRow :selected="selected" @toggle="emit('toggle')">
    <TransactionItemContent :transaction="transaction" />
  </SelectableRow>
</template>
