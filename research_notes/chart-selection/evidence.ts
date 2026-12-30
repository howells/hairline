import { median } from "d3-array";
import { z } from "zod";

const day = z.strictObject({ date: z.iso.date(), value: z.number() });

export const consecutive = (rows: readonly { date: string }[]) =>
  rows.every(
    (r, i) =>
      i === 0 ||
      Date.parse(r.date) - Date.parse(rows[i - 1].date) === 86_400_000
  );

export const seasons = z.strictObject({
  question: z.literal("peak-and-run"),
  series: z.tuple([z.array(day).min(2), z.array(day).min(2)]),
  threshold: z.number(),
  unit: z.string().trim().min(1),
});

export const exceptions = z.strictObject({
  question: z.literal("weekday-exceptions"),
  rows: z.array(day.extend({ event: z.boolean() })).min(2),
  unit: z.string().trim().min(1),
});

type Day = z.infer<typeof day>;

export const season = (readings: Day[], threshold: number) => {
  let length = 0;
  let start = 0;
  let longest = 0;
  let total = 0;
  let peak = 0;

  for (const [i, d] of readings.entries()) {
    if (d.value > readings[peak].value) {
      peak = i;
    }

    if (d.value >= threshold) {
      total += 1;
      length += 1;

      if (length > longest) {
        longest = length;
        start = i + 1 - length;
      }
    } else {
      length = 0;
    }
  }

  return {
    longest,
    peak,
    readings,
    start,
    total,
    year: readings[0].date.slice(0, 4),
  };
};

export const weekday = (date: string) => (new Date(date).getUTCDay() + 6) % 7;

export const byWeekday = (rows: z.infer<typeof exceptions>["rows"]) => {
  const events = rows.filter((d) => d.event);

  const regular = rows.filter((d) => !d.event);

  const groups = Array.from({ length: 7 }, (_, i) =>
    regular.filter((d) => weekday(d.date) === i)
  );

  const otherWeekdays = groups.slice(0, 5).flat();

  return {
    events,
    groups,
    highest: Math.max(...events.map((d) => d.value)),
    lowest: Math.min(...otherWeekdays.map((d) => d.value)),
    medians: groups.map((group) => median(group, (d) => d.value)),
    regular,
  };
};

export const runProblem = (s: z.infer<typeof seasons>) => {
  const [a, b] = s.series;

  if (
    !consecutive(a) ||
    !consecutive(b) ||
    a.length !== b.length ||
    a.some((d, i) => d.date.slice(5) !== b[i].date.slice(5)) ||
    a[0].date === b[0].date
  ) {
    return "Two different periods need the same consecutive calendar days. Missing days break a run.";
  }

  if (
    s.series.some(
      (rows) => rows.at(-1)?.date.slice(0, 4) !== rows[0].date.slice(0, 4)
    )
  ) {
    return "Each named season must stay within one calendar year.";
  }

  const left = season(a, s.threshold);

  const right = season(b, s.threshold);

  if (
    (a[left.peak].value - b[right.peak].value) *
      (left.longest - right.longest) >=
    0
  ) {
    return "The higher peak and longer run do not belong to different periods.";
  }

  return null;
};

export const exceptionProblem = (s: z.infer<typeof exceptions>) => {
  if (!consecutive(s.rows)) {
    return "The weekday comparison requires a complete daily series.";
  }

  const { events, highest, lowest, groups } = byWeekday(s.rows);

  if (
    events.length === 0 ||
    events.some((d) => weekday(d.date) > 4) ||
    groups.some((g) => g.length === 0)
  ) {
    return "Supply flagged weekdays and ordinary observations for every day of the week.";
  }

  if (highest >= lowest) {
    return "The flagged dates are not all below every ordinary weekday.";
  }

  return null;
};
