<script setup>
import { computed } from 'vue';
import { Bar } from 'vue-chartjs';
import { spendingChartConfig, themeColors } from '../utils/charts.js';
import { formatMoney } from '../utils/money.js';

// Bars: money spent each day in the range (see spendingChartConfig).
const props = defineProps({
  spending: { type: Object, required: true }, // buildReport().spending
  dates: { type: Array, required: true },
});

const config = computed(() => spendingChartConfig(props.spending, props.dates, themeColors()));
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
</script>

<template>
  <figure class="card spending-chart">
    <figcaption>
      <h3>Money spent</h3>
      <span class="muted small">
        <template v-if="spending.daysRecorded">
          {{ formatMoney(spending.total) }} total · avg {{ formatMoney(spending.average) }} a day · {{ days(spending.daysRecorded) }}
        </template>
        <template v-else>No amounts entered</template>
      </span>
    </figcaption>
    <div class="canvas-box">
      <Bar :data="config.data" :options="config.options" aria-label="Money spent per day" role="img" />
    </div>
  </figure>
</template>

<style scoped>
.spending-chart {
  margin: 0;
  display: grid;
  gap: 8px;
}

figcaption {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.canvas-box {
  position: relative;
  height: 180px;
}
</style>
