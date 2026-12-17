import { describe, it, expect } from 'vitest';
import { buildReport, formatNumber, visibleForDay, weeklySpending, weeklySpendingRange } from '../src/utils/report.js';
import { dateRange, weekStart } from '../src/utils/dates.js';

const trackers = [
  { id: 1, kind: 'emotion', name: 'Sadness', scaleMax: 5, trackActed: false, archived: false },
  { id: 2, kind: 'emotion', name: 'Old feeling', scaleMax: 5, trackActed: false, archived: true },
  { id: 3, kind: 'emotion', name: 'Unused archived', scaleMax: 5, trackActed: false, archived: true },
  { id: 4, kind: 'urge', name: 'Self-harm', scaleMax: 5, trackActed: true, archived: false },
  { id: 5, kind: 'urge', name: 'Skip meals', scaleMax: 5, trackActed: true, archived: false },
];
const medications = [
  { id: 1, name: 'Sertraline', archived: false },
  { id: 2, name: 'Never recorded', archived: false },
  { id: 3, name: 'Old med', archived: true },
];
const skills = [
  { id: 1, module: 'interpersonal', name: 'DEAR MAN', sortOrder: 0, archived: false },
  { id: 2, module: 'mindfulness', name: 'Wise Mind', sortOrder: 0, archived: false },
  { id: 3, module: 'distress', name: 'Never used', sortOrder: 0, archived: false },
  { id: 4, module: 'distress', name: 'Retired skill', sortOrder: 1, archived: true },
];
const catalog = {
  emotions: trackers.filter((t) => t.kind === 'emotion'),
  urges: trackers.filter((t) => t.kind === 'urge'),
  medications,
  skills,
};

const raw = [
  {
    date: '2026-03-01',
    notes: '',
    ratings: [
      { trackerId: 1, value: 2, scaleMax: 5, actedOn: null },
      { trackerId: 2, value: 1, scaleMax: 5, actedOn: null },
      { trackerId: 4, value: 4, scaleMax: 5, actedOn: true },
      { trackerId: 5, value: 8, scaleMax: 10, actedOn: false }, // recorded before the scale was lowered
    ],
    medications: [{ medicationId: 1, taken: true }],
    skills: [1, 2, 4],
    ovulating: true,
    spentCents: 0,
  },
  {
    date: '2026-03-03',
    notes: 'ok',
    ratings: [{ trackerId: 1, value: 5, scaleMax: 5, actedOn: null }, { trackerId: 4, value: 0, scaleMax: 5, actedOn: false }],
    medications: [{ medicationId: 1, taken: false }],
    skills: [2],
    period: { flow: 'heavy' },
    sleep: { hours: 6.5, fellAsleepQuickly: true, stayedAsleep: false },
    spentCents: 2599,
  },
  // A day that exists in the database but has had everything cleared.
  { date: '2026-03-04', notes: '  ', ratings: [], medications: [] },
];

const report = buildReport(catalog, raw, dateRange('2026-03-01', '2026-03-04'));
const stat = (list, id) => list.find((s) => (s.tracker ?? s.medication).id === id);

describe('buildReport', () => {
  it('treats emptied days as no entry', () => {
    expect(Object.keys(report.days)).toEqual(['2026-03-01', '2026-03-03']);
    expect(report.daysWithEntries).toBe(2);
  });

  it('includes archived items only when they have data in the range', () => {
    expect(report.emotions.map((s) => s.tracker.name)).toEqual(['Sadness', 'Old feeling']);
    expect(report.medications.map((s) => s.medication.name)).toEqual(['Sertraline', 'Never recorded']);
  });

  it('has a point for every date, with gaps as null', () => {
    const s = stat(report.emotions, 1);
    expect(s.points.map((p) => p.value)).toEqual([2, null, 5, null]);
  });

  it('computes averages, highs and acted-on counts from rated days only', () => {
    const s = stat(report.emotions, 1);
    expect(s.daysRated).toBe(2);
    expect(s.average).toBe(3.5);
    expect(s.max).toBe(5);
    const sh = stat(report.urges, 4);
    expect(sh.daysActed).toBe(1);
    expect(sh.average).toBe(2);
  });

  it('sizes the chart axis to the largest scale used in the range', () => {
    expect(stat(report.urges, 5).scaleMax).toBe(10);
    expect(stat(report.urges, 4).scaleMax).toBe(5);
  });

  it('reports medication adherence over recorded days only', () => {
    const s = stat(report.medications, 1);
    expect(s.taken).toEqual([true, null, false, null]);
    expect([s.yes, s.recorded, s.percent]).toEqual([1, 2, 50]);
    const never = stat(report.medications, 2);
    expect([never.recorded, never.percent]).toEqual([0, null]);
  });

  it('lists skills used in the range, in module order, with day counts', () => {
    expect(report.skills.map((s) => [s.skill.name, s.days])).toEqual([
      ['Wise Mind', 2],
      ['Retired skill', 1], // archived, but used in the range
      ['DEAR MAN', 1],
    ]);
    expect(stat(report.skills.map((s) => ({ ...s, tracker: s.skill })), 2).used).toEqual([true, false, true, false]);
    expect(report.skillTicks).toBe(4);
  });

  it('lists period days per date, null where none was marked', () => {
    expect(report.period).toEqual([null, null, { flow: 'heavy' }, null]);
  });

  it('lists ovulation days per date', () => {
    expect(report.ovulation).toEqual([true, false, false, false]);
  });

  it('lists sleep per night and averages the hours entered', () => {
    expect(report.sleep.nights).toEqual([null, null, { hours: 6.5, fellAsleepQuickly: true, stayedAsleep: false }, null]);
    expect([report.sleep.average, report.sleep.nightsWithHours]).toEqual([6.5, 1]);
  });

  it('lists money spent per day and totals it, counting $0 days', () => {
    expect(report.spending.amounts).toEqual([0, null, 2599, null]);
    expect(report.spending).toMatchObject({ total: 2599, daysRecorded: 2, average: 1300, max: 2599 });
  });

  it('handles a range with no data at all', () => {
    const empty = buildReport(catalog, [], dateRange('2026-04-01', '2026-04-03'));
    expect(empty.daysWithEntries).toBe(0);
    const s = stat(empty.emotions, 1);
    expect([s.average, s.max, s.daysRated]).toEqual([null, null, 0]);
    expect([empty.skills, empty.skillTicks]).toEqual([[], 0]);
    expect(empty.period).toEqual([null, null, null]);
    expect(empty.ovulation).toEqual([false, false, false]);
    expect([empty.sleep.average, empty.sleep.nightsWithHours]).toEqual([null, 0]);
    expect(empty.spending).toEqual({ amounts: [null, null, null], total: 0, daysRecorded: 0, average: null, max: null });
  });
});

describe('visibleForDay', () => {
  it('shows archived trackers only when that day has a rating or a note for them', () => {
    const names = (day) => visibleForDay(catalog, day).emotions.map((t) => t.name);
    const day = (extra) => ({ date: '2026-03-01', notes: '', ratings: {}, medications: {}, trackerNotes: {}, ...extra });
    expect(names(day())).toEqual(['Sadness']);
    expect(names(day({ ratings: { 2: { value: 1, scaleMax: 5 } } }))).toEqual(['Sadness', 'Old feeling']);
    expect(names(day({ trackerNotes: { 3: 'a note' } }))).toEqual(['Sadness', 'Unused archived']);
    expect(names(day({ trackerNotes: { 3: '   ' } }))).toEqual(['Sadness']);
  });
});

describe('formatNumber', () => {
  it('formats integers, decimals and missing values', () => {
    expect(formatNumber(3)).toBe('3');
    expect(formatNumber(2.25)).toBe('2.3');
    expect(formatNumber(null)).toBe('–');
  });
});

describe('weekly spending', () => {
  it('finds the Sunday that starts each week', () => {
    expect(weekStart('2026-12-17')).toBe('2026-12-13'); // Thursday
    expect(weekStart('2026-12-13')).toBe('2026-12-13'); // Sunday itself
    expect(weekStart('2026-12-19')).toBe('2026-12-13'); // Saturday
    expect(weekStart('2027-01-01')).toBe('2026-12-27'); // across a year end
  });

  it('asks for every day from the first Sunday to the end date', () => {
    expect(weeklySpendingRange('2026-12-17', 3)).toEqual({ from: '2026-11-29', to: '2026-12-17' });
  });

  it('totals each week, oldest first, with the last week cut short at the end date', () => {
    const raw = [
      { date: '2026-11-29', spentCents: 1000 }, // Sun, week 1
      { date: '2026-12-05', spentCents: 250 }, // Sat, week 1
      { date: '2026-12-08', spentCents: 0 }, // week 2: spent nothing, still entered
      { date: '2026-12-14', spentCents: 4275 }, // week 3
      { date: '2026-12-18', spentCents: 9999 }, // after the end date: left out
      { date: '2026-12-15', spentCents: null, notes: 'no amount' },
    ];
    const weeks = weeklySpending(raw, '2026-12-17', 3);
    expect(weeks).toEqual([
      { start: '2026-11-29', end: '2026-12-05', total: 1250, daysRecorded: 2, partial: false },
      { start: '2026-12-06', end: '2026-12-12', total: 0, daysRecorded: 1, partial: false },
      { start: '2026-12-13', end: '2026-12-17', total: 4275, daysRecorded: 1, partial: true },
    ]);
  });

  it('leaves weeks with nothing entered empty, and a Saturday end makes a full week', () => {
    const weeks = weeklySpending([], '2026-12-19', 2);
    expect(weeks.map((w) => [w.total, w.daysRecorded, w.partial])).toEqual([[null, 0, false], [null, 0, false]]);
  });
});
