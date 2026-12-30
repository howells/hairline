import { z } from "zod";

import { fifths } from "../charts/maps/scale";
import { USChoropleth } from "../charts/maps/us-choropleth";
import { usStates } from "../charts/maps/us-choropleth.data";
import { WorldChoropleth } from "../charts/maps/world-choropleth";
import { worldCountries } from "../charts/maps/world-choropleth.data";
import { amount } from "./original-shared";
import { insist, label, recipe, unique } from "./recipe";
import type { Ink } from "./recipe";
import { table } from "./shape";

/** The five shades need four rising breaks, or the key repeats itself. */
const breaks = (values: number[]) => {
  const at = fifths(values);
  insist(
    at.every((v, i) => i === 0 || v > at[i - 1]),
    "The values are too alike for five map shades."
  );

  return at;
};

/** Printed regions, largest first, led by the one asked for. */
const printed = (
  rows: { key: string; value: number }[],
  { emphasis }: Ink,
  count: number
) => {
  const keys = rows.toSorted((a, b) => b.value - a.value).map((d) => d.key);
  insist(
    emphasis === undefined || keys.includes(emphasis),
    "options.emphasis must be a region in the rows."
  );

  return [
    ...new Set(emphasis === undefined ? keys : [emphasis, ...keys]),
  ].slice(0, count);
};

const known = (keys: string[], atlas: Set<string>, what: string) => {
  unique(keys);
  const missing = keys.filter((k) => !atlas.has(k));
  insist(
    missing.length === 0,
    `Not ${what} on the map: ${missing.join(", ")}.`
  );
};

// The Albers USA projection has no place for Puerto Rico.
const states = new Set(usStates.map((r) => r.key));

states.delete("PR");

const countries = new Set(worldCountries.map((r) => r.key));

export const M1 = recipe(
  "Rows `state` (USPS code, DC allowed, not PR), `value` (nonnegative count or rate on one basis): 10–51 observed states, unobserved ones left out, varied enough for five shades; options.emphasis may lead with a state and options.yLabel names the unit.",
  table({ state: z.string().length(2), value: amount }, 10, 51),
  ["emphasis", "yLabel"],
  (rows, ink) => {
    known(
      rows.map((d) => d.state),
      states,
      "a state"
    );

    return (
      <USChoropleth
        data={rows}
        format={ink.format}
        height={ink.height}
        highlight={printed(
          rows.map((d) => ({ key: d.state, value: d.value })),
          ink,
          3
        )}
        thresholds={breaks(rows.map((d) => d.value))}
        unit={ink.yLabel}
      />
    );
  }
);

export const M2 = recipe(
  "Rows `country` (exact world-atlas countries-110m name, e.g. United States of America), `code` (2–3 letter label or null), `value` (nonnegative rate on one year and denominator): 10 or more observed countries, unobserved ones left out; options.emphasis may lead with a country and options.yLabel names the unit.",
  table(
    {
      code: z.string().min(2).max(3).nullable(),
      country: label,
      value: amount,
    },
    10,
    worldCountries.length
  ),
  ["emphasis", "yLabel"],
  (rows, ink) => {
    known(
      rows.map((d) => d.country),
      countries,
      "a country"
    );

    return (
      <WorldChoropleth
        data={rows.map((d) => ({
          code: d.code ?? undefined,
          country: d.country,
          value: d.value,
        }))}
        format={ink.format}
        height={ink.height}
        highlight={printed(
          rows.map((d) => ({ key: d.country, value: d.value })),
          ink,
          5
        )}
        thresholds={breaks(rows.map((d) => d.value))}
        unit={ink.yLabel}
      />
    );
  }
);
