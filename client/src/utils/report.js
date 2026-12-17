import { normalizeDay, isEmptyDay } from '../stores/day.js';
import { compareSkills } from './skills.js';
import { addDays, weekStart } from './dates.js';

// Builds everything History and the PDF report need for a date range.
// `rawDays` is the /api/days?from&to response; `dates` is every date in the range.
// Days that exist but hold nothing (e.g. everything was cleared) count as no entry.
export function buildReport(catalog, rawDays, dates) {
  const days = Object.fromEntries(
    rawDays
      .map(normalizeDay)
      .filter((d) => !isEmptyDay(d))
      .map((d) => [d.date, d])
  );

  // Archived items only appear if they have data in this range.
  const hasRating = (t) => dates.some((d) => days[d]?.ratings[t.id]);
  const hasMed = (m) => dates.some((d) => days[d]?.medications[m.id] !== undefined);
  const emotions = catalog.emotions.filter((t) => !t.archived || hasRating(t));
  const urges = catalog.urges.filter((t) => !t.archived || hasRating(t));
  const medications = catalog.medications.filter((m) => !m.archived || hasMed(m));

  const trackerStats = (t) => {
    const points = dates.map((date) => {
      const r = days[date]?.ratings[t.id];
      return { date, value: r?.value ?? null, scaleMax: r?.scaleMax ?? t.scaleMax, actedOn: r?.actedOn ?? null };
    });
    const rated = points.filter((p) => p.value !== null);
    return {
      tracker: t,
      points,
      // The chart's y-axis spans the largest scale used in the range.
      scaleMax: Math.max(t.scaleMax, ...rated.map((p) => p.scaleMax)),
      daysRated: rated.length,
      average: rated.length ? rated.reduce((s, p) => s + p.value, 0) / rated.length : null,
      max: rated.length ? Math.max(...rated.map((p) => p.value)) : null,
      daysActed: points.filter((p) => p.actedOn === true).length,
    };
  };

  const medStats = (m) => {
    const taken = dates.map((date) => days[date]?.medications[m.id] ?? null);
    const recorded = taken.filter((v) => v !== null).length;
    const yes = taken.filter((v) => v === true).length;
    return { medication: m, taken, recorded, yes, percent: recorded ? Math.round((yes / recorded) * 100) : null };
  };

  // Skills: only those used in the range (32 rows of mostly blanks would bury the rest).
  const skills = (catalog.skills ?? [])
    .map((skill) => {
      const used = dates.map((date) => !!days[date]?.skills[skill.id]);
      return { skill, used, days: used.filter(Boolean).length };
    })
    .filter((s) => s.days)
    .sort((a, b) => compareSkills(a.skill, b.skill));

  return {
    dates,
    days,
    // Per date: null, or { flow } when she marked bleeding that day.
    period: dates.map((date) => days[date]?.period ?? null),
    // Per date: true when she marked ovulating that day.
    ovulation: dates.map((date) => !!days[date]?.ovulating),
    sleep: sleepStats(dates.map((date) => days[date]?.sleep ?? null)),
    spending: spendingStats(dates.map((date) => days[date]?.spentCents ?? null)),
    emotions: emotions.map(trackerStats),
    urges: urges.map(trackerStats),
    medications: medications.map(medStats),
    skills,
    skillTicks: skills.reduce((n, s) => n + s.days, 0),
    daysWithEntries: dates.filter((d) => days[d]).length,
  };
}

// Per date: null or { hours, fellAsleepQuickly, stayedAsleep }, plus the average hours over
// nights that have hours entered, and how often each box was ticked on nights with an entry.
function sleepStats(nights) {
  const hours = nights.map((n) => n?.hours ?? null).filter((h) => h !== null);
  const recorded = nights.filter(Boolean);
  return {
    nights,
    average: hours.length ? hours.reduce((s, h) => s + h, 0) / hours.length : null,
    nightsWithHours: hours.length,
    nightsRecorded: recorded.length,
    fellAsleepQuickly: recorded.filter((n) => n.fellAsleepQuickly).length,
    stayedAsleep: recorded.filter((n) => n.stayedAsleep).length,
  };
}

// Per date: null (nothing entered) or cents spent, plus the total, the number of days with an
// amount entered (including $0 days), the average over those days, and the largest day.
function spendingStats(amounts) {
  const entered = amounts.filter((c) => c !== null);
  const total = entered.reduce((s, c) => s + c, 0);
  return {
    amounts,
    total,
    daysRecorded: entered.length,
    average: entered.length ? Math.round(total / entered.length) : null,
    max: entered.length ? Math.max(...entered) : null,
  };
}

// What a single day shows: active items, plus archived ones that have data on that day.
export function visibleForDay(catalog, day) {
  const ratings = day?.ratings ?? {};
  const meds = day?.medications ?? {};
  const notes = day?.trackerNotes ?? {};
  const tracker = (t) => !t.archived || ratings[t.id] || notes[t.id]?.trim();
  return {
    emotions: catalog.emotions.filter(tracker),
    urges: catalog.urges.filter(tracker),
    medications: catalog.medications.filter((m) => !m.archived || meds[m.id] !== undefined),
  };
}

export const formatNumber = (n) => (n === null ? '–' : Number.isInteger(n) ? String(n) : n.toFixed(1));

/*
 * Money spent per week, for the `weeks` weeks (Sunday to Saturday) up to and including the
 * week `end` falls in, oldest first. The last week stops at `end`, so it may be partial.
 * `rawDays` is the /api/days response covering at least weeklySpendingRange(end, weeks).
 * Each week: { start, end, total (cents), daysRecorded, partial }. total is null when no amount
 * was entered that week ($0 days count as entered).
 */
export function weeklySpending(rawDays, end, weeks) {
  const cents = new Map(rawDays.filter((d) => d.spentCents != null).map((d) => [d.date, d.spentCents]));
  const first = addDays(weekStart(end), -7 * (weeks - 1));
  const out = [];
  for (let i = 0; i < weeks; i++) {
    const start = addDays(first, 7 * i);
    const last = i === weeks - 1 ? end : addDays(start, 6);
    let total = 0;
    let daysRecorded = 0;
    for (let d = start; d <= last; d = addDays(d, 1)) {
      if (!cents.has(d)) continue;
      total += cents.get(d);
      daysRecorded++;
    }
    out.push({ start, end: last, total: daysRecorded ? total : null, daysRecorded, partial: last < addDays(start, 6) });
  }
  return out;
}

// The dates weeklySpending() needs: { from, to }.
export function weeklySpendingRange(end, weeks) {
  return { from: addDays(weekStart(end), -7 * (weeks - 1)), to: end };
}
