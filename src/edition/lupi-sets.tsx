import { group } from "d3-array";
import { z } from "zod";

import { BallotTally } from "../charts/lupi/ballot-tally";
import { ClusterField } from "../charts/lupi/cluster-field";
import { DotCascade } from "../charts/lupi/dot-cascade";
import { HourglassStream } from "../charts/lupi/hourglass-stream";
import { HundredField } from "../charts/lupi/hundred-field";
import { RadialConvergence } from "../charts/lupi/radial-convergence";
import { Ridgeline } from "../charts/lupi/ridgeline";
import { TypeColonnade } from "../charts/lupi/type-colonnade";
import { insist, label, quantity, recipe, unique } from "./recipe";
import { distinct, named, short, table, within } from "./shape";

const count = { label: short, value: quantity.int().positive() };

export const L2 = recipe(
  "Rows `label`, `value` (positive): 2–16 items, each value a whole multiple of options.unit (default 1) and at most 40 units; unitNote says what one tick stands for; drawn ascending.",
  table({ label: short, value: z.number().positive() }, 2, 16),
  ["emphasis", "unit"],
  (rows, ink) => {
    const names = rows.map((d) => d.label);
    unique(names);
    const unit = ink.unit ?? 1;
    insist(
      unit > 0 &&
        rows.every(
          (d) => Number.isInteger(d.value / unit) && d.value / unit <= 40
        ),
      "Each value must be a whole multiple of options.unit, at most 40 of them."
    );
    const hero = named(ink.emphasis, names);

    return (
      <DotCascade
        data={rows}
        format={ink.format}
        height={ink.height}
        hero={hero === undefined ? undefined : [hero]}
        unit={unit}
      />
    );
  }
);

export const L5 = recipe(
  "Rows `id` (one distinct item), `theme`: 6–80 items in 2–6 themes, each counted once; options.yLabel is the singular noun for an item.",
  table({ id: label, theme: short }, 6, 80),
  ["yLabel"],
  (rows, ink) => {
    unique(rows.map((d) => d.id));
    within(distinct(rows.map((d) => d.theme)).length, 2, 6, "themes");

    return (
      <RadialConvergence data={rows} height={ink.height} noun={ink.yLabel} />
    );
  }
);

export const L6 = recipe(
  "Rows `cluster`, `member` (distinct), `value` (positive member size), `link` (another cluster the member also belongs to, or null): 2–6 clusters and at most 200 members; unitNote names the size unit and what a link means.",
  table(
    {
      cluster: short,
      link: short.nullable(),
      member: label,
      value: z.number().positive(),
    },
    2,
    200
  ),
  [],
  (rows) => {
    unique(rows.map((d) => d.member));
    const found = group(rows, (d) => d.cluster);
    within(found.size, 2, 6, "clusters");
    insist(
      rows.every(
        (d) => d.link === null || (d.link !== d.cluster && found.has(d.link))
      ),
      "Each link must name another cluster in the rows."
    );

    const sized = Array.from(found, ([name, own]) => ({
      id: name,
      label: name,
      members: own.map((d) => d.value),
    })).toSorted((a, b) => b.members.length - a.members.length);

    // The largest sits in the middle, the rest evenly round it.
    const clusters = sized.map((c, i) => {
      const turn = ((i - 1) / (sized.length - 1)) * 2 * Math.PI + Math.PI / 4;

      const at: [number, number] =
        i === 0 ? [0, 0] : [270 * Math.cos(turn), 270 * Math.sin(turn)];

      return { ...c, at };
    });

    const links = new Map(
      rows.flatMap((d) => {
        if (d.link === null) {
          return [];
        }

        const pair: [string, string] =
          d.cluster < d.link ? [d.cluster, d.link] : [d.link, d.cluster];

        return [[JSON.stringify(pair), pair] as const];
      })
    );

    return <ClusterField data={{ clusters, links: [...links.values()] }} />;
  }
);

export const L12 = recipe(
  "Rows `name` (distinct item), `owner`: 4–70 items held by 2–6 owners, one row each; options.emphasis names an owner to ink.",
  table({ name: label, owner: short }, 4, 70),
  ["emphasis"],
  (rows, ink) => {
    unique(rows.map((d) => d.name));
    const owners = distinct(rows.map((d) => d.owner));
    within(owners.length, 2, 6, "owners");

    return (
      <TypeColonnade
        data={rows}
        height={ink.height}
        highlight={named(ink.emphasis, owners)}
      />
    );
  }
);

export const L13 = recipe(
  "Rows `label`, `value` (positive whole count): 2–6 nested stages of one cohort in order, never rising, the last at least 5% of the first; unitNote names the cohort.",
  table(count, 2, 6),
  ["emphasis"],
  (rows, ink) => {
    const names = rows.map((d) => d.label);
    unique(names);
    insist(
      rows.every((d, i) => i === 0 || d.value <= rows[i - 1].value),
      "Stages of one cohort cannot rise."
    );
    insist(
      (rows.at(-1)?.value ?? 0) >= (rows[0]?.value ?? 0) * 0.05,
      "The last stage is too small to draw truthfully."
    );
    const hero = named(ink.emphasis, names);

    return (
      <HourglassStream
        data={rows}
        format={ink.format}
        height={ink.height}
        highlight={hero === undefined ? undefined : names.indexOf(hero)}
      />
    );
  }
);

export const L14 = recipe(
  "Rows `label`, `value` (positive whole item count): 2–8 disjoint groups making one whole of at most 600 items; unitNote says what one seed is.",
  table(count, 2, 8),
  ["emphasis"],
  (rows, ink) => {
    const names = rows.map((d) => d.label);
    unique(names);
    insist(
      rows.reduce((sum, d) => sum + d.value, 0) <= 600,
      "The whole must be at most 600 items."
    );

    return (
      <HundredField
        data={rows}
        height={ink.height}
        highlight={named(ink.emphasis, names)}
      />
    );
  }
);

export const L15 = recipe(
  "Rows `label`, `value` (whole count choosing it), `total` (the same respondent count on every row, 2–100): 2–6 options that may overlap; unitNote names the respondents.",
  table(
    {
      label: short,
      total: z.number().int().min(2).max(100),
      value: quantity.int(),
    },
    2,
    6
  ),
  ["emphasis"],
  (rows, ink) => {
    const names = rows.map((d) => d.label);
    unique(names);
    const total = rows[0]?.total ?? 0;
    insist(
      rows.every((d) => d.total === total && d.value <= total),
      "Use one total, and no count above it."
    );
    const hero = named(ink.emphasis, names);

    return (
      <BallotTally
        data={rows.map(({ label: name, value }) => ({ label: name, value }))}
        format={ink.format}
        height={ink.height}
        highlight={hero === undefined ? undefined : names.indexOf(hero)}
        total={total}
      />
    );
  }
);

export const L19 = recipe(
  "Rows `label` (group), `value` (one raw observation, one unit): 2–8 comparable groups of 10–500 observations each, not aggregates; unitNote names the unit.",
  table({ label: short, value: z.number() }, 20, 4000),
  ["emphasis"],
  (rows, ink) => {
    const found = group(rows, (d) => d.label);
    within(found.size, 2, 8, "groups");
    const names = [...found.keys()];

    const data = Array.from(found, ([name, own]) => ({
      label: name,
      values: own.map((d) => d.value),
    }));

    for (const sample of data) {
      within(sample.values.length, 10, 500, `observations in ${sample.label}`);
    }

    insist(
      new Set(rows.map((d) => d.value)).size > 1,
      "The values never vary."
    );

    return (
      <Ridgeline
        data={data}
        format={ink.format}
        height={ink.height}
        highlight={named(ink.emphasis, names)}
      />
    );
  }
);
