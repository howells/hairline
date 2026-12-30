import { z } from "zod";

import { ChordRing } from "../charts/forms/chord-ring";
import { CirclePack } from "../charts/forms/circle-pack";
import { HatchedStack } from "../charts/forms/hatched-stack";
import type { WorkTexture } from "../charts/forms/hatched-stack.data";
import { FeatureRank } from "../charts/originals/feature-rank";
import { ResponseTime } from "../charts/originals/response-time";
import { RevenueByPlan } from "../charts/originals/revenue-by-plan";
import { amount, oneLargest, sideNames } from "./original-shared";
import { insist, recipe, unique } from "./recipe";
import { cells, grid, table, short, within } from "./shape";

export const O2 = recipe(
  "Rows `label`, `before`, `after`: 2–4 items that add to one total, both amounts positive in one unit, no item falling and at least one rising, each at least 8% of the later total; options.labels names the two periods.",
  table(
    { after: amount.positive(), before: amount.positive(), label: short },
    2,
    4
  ),
  ["labels"],
  (rows, ink) => {
    unique(rows.map((d) => d.label));
    insist(
      rows.every((d) => d.after >= d.before) &&
        rows.some((d) => d.after > d.before),
      "This drawing shows rises only: no item may fall and one must rise."
    );
    const total = rows.reduce((sum, d) => sum + d.after, 0);
    insist(
      rows.every((d) => d.after / total >= 0.08),
      "Each item needs at least 8% of the later total."
    );

    return (
      <RevenueByPlan
        data={rows.map((d) => ({
          plan: d.label,
          prior: d.before,
          revenue: d.after,
        }))}
        format={ink.format}
        periods={sideNames(ink)}
      />
    );
  }
);

export const O3 = recipe(
  "Rows `row` (series), `column` (period), `value` (nonnegative, one unit): a complete grid of 3–6 series over 2–5 periods in time order, with no tied values within a period.",
  cells(30),
  [],
  (rows, ink) => {
    const data = grid(rows);
    within(data.rows.length, 3, 6, "series");
    within(data.cols.length, 2, 5, "periods");

    for (const [c, period] of data.cols.entries()) {
      unique(data.values.map((row) => row[c]));
      insist(
        !(c > 0 && /^\d{4}/u.test(period)) || period > data.cols[c - 1],
        "Order the periods by time."
      );
    }

    return (
      <FeatureRank
        data={data.rows.map((feature, r) => ({
          feature,
          weekly: data.values[r],
        }))}
        format={ink.format}
        periods={data.cols}
      />
    );
  }
);

const LEVELS = [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95];

export const O4 = recipe(
  "Rows `label`, `percentile` (5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95), `value` (nonnegative, rising with percentile): all eleven for each of 2–5 groups on one measure, one untied highest median; options.yLabel names what was counted.",
  table(
    { label: short, percentile: z.number(), value: amount },
    22,
    5 * LEVELS.length
  ),
  ["yLabel"],
  (rows, ink) => {
    const names = [...new Set(rows.map((d) => d.label))];
    within(names.length, 2, 5, "groups");

    const data = names.map((channel) => {
      const own = rows.filter((d) => d.label === channel);
      insist(
        own.length === LEVELS.length &&
          own.every(
            (d, i) =>
              d.percentile === LEVELS[i] &&
              (i === 0 || d.value >= own[i - 1].value)
          ),
        `Give ${channel} the eleven percentiles in order with rising values.`
      );

      return { channel, q: own.map((d) => d.value) };
    });

    oneLargest(
      data.map((d) => d.q[5]),
      "median"
    );
    insist(
      ink.yLabel !== undefined,
      "Name what was counted in options.yLabel."
    );

    return <ResponseTime data={data} format={ink.format} noun={ink.yLabel} />;
  }
);

export const O6 = recipe(
  "Rows `source`, `target`, `value` (nonnegative, one unit, both directions added together): every unordered pair of 3–7 groups exactly once, zeros stated, names to 10 characters, one untied largest group total.",
  table({ source: short.max(10), target: short.max(10), value: amount }, 3, 21),
  [],
  (rows, ink) => {
    const teams = [...new Set(rows.flatMap((d) => [d.source, d.target]))];
    within(teams.length, 3, 7, "groups");
    insist(
      rows.every((d) => d.source !== d.target),
      "A group cannot pair with itself."
    );
    unique(rows.map((d) => JSON.stringify([d.source, d.target].toSorted())));
    insist(
      rows.length === (teams.length * (teams.length - 1)) / 2,
      "Give every pair of groups, with zero where nothing was measured as zero."
    );

    const matrix = teams.map((a) =>
      teams.map(
        (b) =>
          rows.find(
            (d) =>
              (d.source === a && d.target === b) ||
              (d.source === b && d.target === a)
          )?.value ?? 0
      )
    );

    const totals = matrix.map((row) => row.reduce((a, b) => a + b, 0));
    insist(
      totals.every((t) => t > 0),
      "Every group needs a flow."
    );
    oneLargest(totals, "group total");

    return <ChordRing data={{ matrix, teams }} format={ink.format} />;
  }
);

export const O9 = recipe(
  "Rows `group`, `label`, `value` (positive, additive, one unit): 2–4 groups of at least two members, 6–30 members in all, one untied largest; options.yLabel names what is counted.",
  table({ group: short, label: short, value: amount.positive() }, 6, 30),
  ["yLabel"],
  (rows, ink) => {
    unique(rows.map((d) => JSON.stringify([d.group, d.label])));
    const names = [...new Set(rows.map((d) => d.group))];
    within(names.length, 2, 4, "groups");
    oneLargest(
      rows.map((d) => d.value),
      "member"
    );
    insist(ink.yLabel !== undefined, "Name what is counted in options.yLabel.");

    // The pack keeps the order given, so every level goes largest first.
    const groups = names
      .map((name) => {
        const children = rows
          .flatMap((d) =>
            d.group === name ? [{ name: d.label, value: d.value }] : []
          )
          .toSorted((a, b) => b.value - a.value);

        insist(children.length >= 2, `Give ${name} at least two members.`);

        return {
          children,
          name,
          total: children.reduce((sum, d) => sum + d.value, 0),
        };
      })
      .toSorted((a, b) => b.total - a.total);

    return (
      <CirclePack
        data={{
          children: groups.map(({ children, name }) => ({ children, name })),
          name: "All",
        }}
        format={ink.format}
        noun={ink.yLabel}
      />
    );
  }
);

const TEXTURES: WorkTexture[] = ["upright", "cross", "dots", "level"];

export const O10 = recipe(
  "Rows `row` (group), `column` (part), `value` (percent, one decimal at most, at least 2): a complete grid of 2–5 groups by 2–4 parts, each group adding to 100 of the same kind of whole, one untied largest share.",
  cells(20),
  [],
  (rows) => {
    const data = grid(rows);
    within(data.rows.length, 2, 5, "groups");
    within(data.cols.length, 2, 4, "parts");
    insist(
      rows.every(
        (d) =>
          d.value >= 2 &&
          Math.abs(d.value * 10 - Math.round(d.value * 10)) < 1e-6
      ),
      "Give shares of at least 2 with no more than one decimal."
    );
    insist(
      data.values.every(
        (row) => Math.abs(row.reduce((a, b) => a + b, 0) - 100) <= 0.5
      ),
      "Each group's shares must add to 100."
    );
    oneLargest(
      rows.map((d) => d.value),
      "share"
    );

    return (
      <HatchedStack
        data={{
          kinds: data.cols.map((name, i) => ({
            name,
            texture: TEXTURES[i],
          })),
          rows: data.rows.map((team, r) => ({
            shares: data.values[r],
            team,
          })),
        }}
      />
    );
  }
);
