<script setup>
import { ref, computed, watch } from 'vue';
import { Bar } from 'vue-chartjs';
import { api } from '../api.js';
import { weeklySpendingChartConfig, themeColors } from '../utils/charts.js';
import { weeklySpending, weeklySpendingRange } from '../utils/report.js';
import { formatMoney } from '../utils/money.js';

// Bars: money spent per week (Sunday to Saturday) for the 12 weeks up to `end`. History's
// range is at most 30 days, so this loads its own longer stretch of days.
const WEEKS = 12;

const props = defineProps({
  end: { type: String, required: true }, // the last date History is showing
});

const weeks = ref(null);
const error = ref('');

watch(
  () => props.end,
  async (end, _old, onCleanup) => {
    let stale = false;
    onCleanup(() => (stale = true));
    error.value = '';
    try {
      const { from, to } = weeklySpendingRange(end, WEEKS);
      const raw = await api.get(`/days?from=${from}&to=${to}`);
      if (!stale) weeks.value = weeklySpending(raw, end, WEEKS);
    } catch (e) {
      if (!stale) error.value = e.message;
    }
  },
  { immediate: true }
);

const config = computed(() => weeks.value && weeklySpendingChartConfig(weeks.value, themeColors()));
// Average over full weeks that have something entered (a week still in progress would drag it down).
const full = computed(() => (weeks.value ?? []).filter((w) => !w.partial && w.total !== null));
const average = computed(() => (full.value.length ? Math.round(full.value.reduce((s, w) => s + w.total, 0) / full.value.length) : null));
</script>

<template>
  <figure class="card weekly-chart">
    <figcaption>
      <h3>Weekly totals <span class="muted small sub">last {{ WEEKS }} weeks, Sunday to Saturday</span></h3>
      <span v-if="weeks" class="muted small">
        <template v-if="average !== null">avg {{ formatMoney(average) }} a week</template>
        <template v-else-if="weeks.some((w) => w.total !== null)">No full weeks entered yet</template>
        <template v-else>No amounts entered</template>
      </span>
    </figcaption>
    <p v-if="error" class="error-text small">{{ error }}</p>
    <div v-else class="canvas-box">
      <Bar v-if="config" :data="config.data" :options="config.options" aria-label="Money spent per week" role="img" />
    </div>
  </figure>
</template>

<style scoped>
.weekly-chart {
  margin: 0;
  display: grid;
  gap: 8px;
}

.sub {
  font-weight: 400;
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
