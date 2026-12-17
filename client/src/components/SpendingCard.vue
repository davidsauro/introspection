<script setup>
import { ref, watch } from 'vue';
import { parseMoney, moneyInputText } from '../utils/money.js';

// "Money spent" on the Day screen: one amount for the whole day.
const props = defineProps({
  cents: { type: Number, default: null }, // null (nothing entered), or the amount in cents
});
const emit = defineEmits(['set']);

// The box keeps exactly what she types ("12." on the way to "12.50"); only a valid amount is saved.
const text = ref('');
const invalid = ref(false);
watch(
  () => props.cents,
  (cents) => {
    if (parseMoney(text.value) !== cents) text.value = moneyInputText(cents);
  },
  { immediate: true }
);

function onInput(value) {
  text.value = value;
  const cents = parseMoney(value);
  invalid.value = cents === undefined;
  if (!invalid.value && cents !== props.cents) emit('set', cents);
}
</script>

<template>
  <div class="card spending-card">
    <label class="amount">
      <span class="label">Money spent</span>
      <span class="money-field" :class="{ invalid }">
        <span class="currency" aria-hidden="true">$</span>
        <input
          type="text"
          inputmode="decimal"
          placeholder="0.00"
          autocomplete="off"
          :value="text"
          :aria-invalid="invalid"
          @input="onInput($event.target.value)"
        />
      </span>
    </label>
    <p v-if="invalid" class="error-text hint">Enter an amount like 12 or 12.50.</p>
  </div>
</template>

<style scoped>
.spending-card {
  padding: 0;
  overflow: hidden;
}

.spending-card > .hint {
  margin: -6px 16px 10px;
}

.amount {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 16px;
}

.label {
  flex: 1;
  font-weight: 550;
}

.money-field {
  position: relative;
  display: flex;
  align-items: center;
}

.currency {
  position: absolute;
  left: 12px;
  color: var(--muted);
  pointer-events: none;
}

.money-field input {
  width: 130px;
  padding-left: 26px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.money-field.invalid input {
  border-color: var(--danger);
}
</style>
