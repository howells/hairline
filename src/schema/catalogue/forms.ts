import { z } from "zod";

import { consecutive } from "../selection/calendar";
import {
  amount,
  date,
  distinct,
  format,
  frame,
  label,
  name,
  pair,
  positive,
  value,
} from "./fields";

const common = { ...frame, format };
const timed = { ...common, formatTick: format };
const noun = name.optional().describe("What the quantity measures.");
const unit = name.optional().describe("Unit shown beside readings.");

const periods = pair
  .refine(distinct, "Name two different periods.")
  .describe("Earlier and later period names.");

const day = z.strictObject({ date, value });

const readings = (min: number) =>
  z
    .array(day)
    .min(min)
    .max(731)
    .refine(consecutive, "Supply a reading for each consecutive calendar day.")
    .describe("Daily readings without gaps, in chronological order.");

const unique = (rows: { label: string }[]) =>
  distinct(rows.map((d) => d.label));

const ascending = (q: number[]) => q.every((v, i) => i === 0 || q[i - 1] <= v);

const week = z.strictObject({
  week: date.describe("ISO date of the week."),
  actual: value.describe("Observed value."),
  plan: value.describe("Comparison value."),
});

const quantiles = z.strictObject({
  channel: name.describe("Group name."),
  q: z
    .array(value)
    .length(11)
    .refine(ascending, "Quantiles must not decrease.")
    .describe(
      "5th percentile, each decile from 10 to 90, then the 95th percentile."
    ),
});

const chords = z
  .strictObject({
    teams: z
      .array(name)
      .min(2)
      .max(16)
      .refine(distinct, "Use distinct group names."),
    matrix: z.array(z.array(amount).min(2).max(16)).min(2).max(16),
  })
  .refine(({ matrix, teams }) => {
    if (matrix.length !== teams.length) {
      return false;
    }

    for (const [i, row] of matrix.entries()) {
      if (
        row.length !== matrix.length ||
        row[i] !== 0 ||
        !row.some((v) => v > 0)
      ) {
        return false;
      }

      for (let j = 0; j < i; j += 1) {
        if (row[j] !== matrix[j][i]) {
          return false;
        }
      }
    }

    return true;
  }, "Give each named group a connection. Supply a symmetric square matrix, zero on the diagonal.");

const leaf = z.strictObject({ name, value: positive });

const children = <T extends z.ZodType<{ name: string }>>(node: T) =>
  z
    .array(node)
    .min(1)
    .max(30)
    .refine(
      (items) => distinct(items.map((d) => d.name)),
      "Use unique sibling names."
    );

const group = z.strictObject({ name, children: children(leaf) });

const tree = z.strictObject({
  name,
  children: children(z.union([group, leaf])),
});

const shares = z
  .strictObject({
    kinds: z
      .array(
        z.strictObject({
          name,
          texture: z.enum(["cross", "dots", "level", "upright"]),
        })
      )
      .min(2)
      .max(4),
    rows: z
      .array(
        z.strictObject({
          team: name,
          shares: z.array(amount.max(100)).min(2).max(4),
        })
      )
      .min(1)
      .max(16),
  })
  .refine(
    (d) =>
      distinct(d.kinds.map((k) => k.name)) &&
      distinct(d.kinds.map((k) => k.texture)) &&
      distinct(d.rows.map((r) => r.team)),
    "Use distinct category names, textures and row names."
  )
  .refine(
    (d) =>
      d.rows.every(
        (r) =>
          r.shares.length === d.kinds.length &&
          Math.abs(r.shares.reduce((a, b) => a + b, 0) - 100) < 1e-6
      ),
    "Supply one percentage per texture, summing to 100 for each row."
  );

const bullet = z.strictObject({
  label,
  ranges: z
    .tuple([positive, positive, positive])
    .refine(
      (q) => ascending(q) && distinct(q),
      "Supply three increasing positive boundaries."
    )
    .describe("Upper ends of three performance ranges."),
  target: amount.describe("Target shown by a rule."),
  unit,
  value: amount,
});

const feature = z.strictObject({
  feature: name.describe("Ranked series name."),
  weekly: z.array(amount).min(2).max(24).describe("One value for each period."),
});

export const formsSchemas = {
  "daily-users": z.strictObject({ ...timed, data: readings(7) }),
  "revenue-by-plan": z.strictObject({
    ...common,
    periods,
    data: z
      .array(
        z.strictObject({
          plan: name.describe("Segment name."),
          prior: positive.describe("Positive starting value for growth."),
          revenue: positive.describe(
            "Current amount, at least the prior amount."
          ),
        })
      )
      .min(2)
      .max(8)
      .refine(
        (d) =>
          distinct(d.map((x) => x.plan)) &&
          d.every((x) => x.revenue >= x.prior),
        "Use distinct plans. The columns show rises only. For declines, use dumbbell."
      )
      .describe("Prior and current amounts by plan."),
  }),
  "feature-rank": z
    .strictObject({
      ...common,
      periods: z
        .array(name)
        .min(2)
        .max(24)
        .refine(distinct, "Use distinct periods.")
        .describe("Periods in chronological order."),
      data: z
        .array(feature)
        .min(2)
        .max(12)
        .refine(
          (rows) => distinct(rows.map((d) => d.feature)),
          "Name each series once."
        )
        .describe("Ranked series for the same periods."),
      unit,
    })
    .refine(
      (p) =>
        p.data.every((d) => d.weekly.length === p.periods.length) &&
        p.periods.every((_, i) => distinct(p.data.map((d) => d.weekly[i]))),
      "Give each series one value per period. Tied ranks need a different chart."
    ),
  "response-time": z
    .strictObject({
      ...common,
      noun,
      data: z
        .array(quantiles)
        .min(1)
        .max(12)
        .refine(
          (rows) => distinct(rows.map((d) => d.channel)),
          "Name each group once."
        )
        .describe("Eleven ordered quantiles per group."),
      domain: z
        .tuple([value, value])
        .optional()
        .describe(
          "Lower and upper axis limits. Supply both for signed values."
        ),
    })
    .refine(
      ({ data, domain }) =>
        domain === undefined
          ? data.every((d) => d.q[0] >= 0)
          : domain[0] < domain[1] &&
            data.every((d) => d.q[0] >= domain[0] && d.q[10] <= domain[1]),
      "The domain must contain every quantile."
    ),
  "area-difference": z.strictObject({
    ...timed,
    series: pair,
    data: z
      .array(week)
      .min(2)
      .max(260)
      .refine(
        (rows) =>
          rows.every(
            (d, i) =>
              i === 0 ||
              Date.parse(d.week) - Date.parse(rows[i - 1].week) === 604_800_000
          ),
        "Supply consecutive weeks."
      )
      .describe("Weekly observations for two series measured together."),
  }),
  "chord-ring": z.strictObject({
    ...common,
    data: chords.describe(
      "Group names and a symmetric matrix of shared counts. Each diagonal entry is zero."
    ),
  }),
  "radial-year": z.strictObject({
    ...timed,
    measure: noun,
    glyphKey: z
      .boolean()
      .optional()
      .describe("Include the engraved monthly key."),
    data: z
      .array(z.strictObject({ date, value: amount }))
      .length(12)
      .refine(
        (rows) =>
          rows.some((d) => d.value > 0) &&
          rows.every(
            (d, i) =>
              d.date.startsWith(rows[0].date.slice(0, 4)) &&
              Number(d.date.slice(5, 7)) === i + 1
          ),
        "Supply January to December of one year and a positive maximum."
      )
      .describe("One nonnegative reading per calendar month."),
  }),
  "brushed-overview": z.strictObject({ ...timed, data: readings(7) }),
  "circle-pack": z.strictObject({
    ...common,
    noun,
    data: tree.describe(
      "One named root containing positive leaves or groups of leaves. Give values to leaves only."
    ),
  }),
  "hatched-stack": z.strictObject({
    ...frame,
    data: shares.describe(
      "Named textures and a set of rows with percentage shares in texture order."
    ),
  }),
  "arrow-plot": z.strictObject({
    ...common,
    periods,
    unit,
    data: z
      .array(
        z.strictObject({
          label,
          before: amount.describe("Earlier value."),
          after: amount.describe("Later value."),
        })
      )
      .min(1)
      .max(16)
      .refine(unique, "Use distinct row labels.")
      .describe("Matched nonnegative observations."),
  }),
  bullet: z.strictObject({
    ...common,
    data: z
      .array(bullet)
      .min(1)
      .max(16)
      .refine(unique, "Use distinct row labels.")
      .describe("One actual, target and three upper range bounds per metric."),
  }),
  pyramid: z.strictObject({
    ...common,
    sides: pair,
    data: z
      .array(
        z.strictObject({
          label,
          left: amount.describe("Left magnitude."),
          right: amount.describe("Right magnitude."),
        })
      )
      .min(2)
      .max(40)
      .refine(unique, "Use distinct row labels.")
      .describe("Two nonnegative magnitudes for each ordered band."),
  }),
};
