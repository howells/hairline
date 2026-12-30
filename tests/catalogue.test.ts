import { readFileSync } from "node:fs";

import { ChartValidationError, drawers } from "@howells/hairline/draw";
import { charts, registry } from "@howells/hairline/schema";
import type { ChartKind, Payload } from "@howells/hairline/schema";
import { geoAlbersUsa, geoPath } from "d3-geo";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { EXAMPLES } from "../examples";
import { legendRows } from "../src/charts/maps/legend-rows";
import { compact } from "../src/charts/maps/scale";
import {
  usChoroplethDemo,
  usStates,
} from "../src/charts/maps/us-choropleth.data";
import { worldCountries } from "../src/charts/maps/world-choropleth.data";
import gallery from "../src/gallery/charts.json";
import { countries, states } from "../src/schema/catalogue/maps";

const draw = (kind: ChartKind, payload: Payload, width: number) =>
  renderToStaticMarkup(
    drawers[kind](payload, {
      animate: "off",
      width,
      fit: true,
      idPrefix: "proof",
    })
  );

const malformed =
  /NaN|Infinity|\[object Object\]|undefinedpx| (?:height|width|r|rx|ry)="-\d/u;

describe("the full catalogue", () => {
  it("routes each gallery treatment to a validated drawer", () => {
    const kinds = [...new Set(gallery.map((entry) => entry.kind))].toSorted();

    expect(kinds).toStrictEqual(Object.keys(drawers).toSorted());
    expect(kinds).toStrictEqual(Object.keys(EXAMPLES).toSorted());
  });

  it.each(registry.map((chart) => chart.kind))(
    "%s draws the supplied payload in server HTML at both widths",
    (kind) => {
      for (const width of [720, 342]) {
        const html = draw(kind, EXAMPLES[kind], width);

        expect(html).toMatch(/<svg[^>]*aria-label="[^"]+"/u);
        expect(html).toContain("<table");
        expect(html).not.toMatch(malformed);
        expect(html).not.toContain('data-hl-ready="false"');

        const ids = [...html.matchAll(/\sid="(?<id>[^"]+)"/gu)].map(
          (m) => m.groups?.id
        );

        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  );

  it.each(registry.map((chart) => chart.kind))(
    "%s never invents observations or accepts an unknown option",
    (kind) => {
      expect(charts[kind].validate({}).ok).toBe(false);
      expect(() =>
        drawers[kind]({ ...EXAMPLES[kind], inventData: true })
      ).toThrow(ChartValidationError);
    }
  );

  it("rejects malformed arrays without throwing from a refinement", () => {
    for (const { kind, validate } of registry) {
      const example = EXAMPLES[kind];

      const arrays = Object.entries(example).filter(([, field]) =>
        Array.isArray(field)
      );

      for (const [name] of arrays) {
        expect(() => validate({ ...example, [name]: [] })).not.toThrow();
      }
    }
  });
});

const mapExample = () => {
  const skill = readFileSync("skills/hairline/SKILL.md", "utf-8");
  const [example] = skill.split("```json")[2].split("```");

  const {
    input: { payload },
  } = z
    .object({
      kind: z.literal("us-choropleth"),
      input: z.object({ payload: charts["us-choropleth"].schema }),
    })
    .parse(JSON.parse(example));

  return payload;
};

describe("observations and their limits", () => {
  it("keys a region exactly as its atlas does, without pulling the atlas into the schema", () => {
    const path = geoPath(geoAlbersUsa());

    const projected = usStates.flatMap((r) =>
      path(r.feature) === null ? [] : [r.key]
    );

    expect(states.toSorted()).toStrictEqual(projected.toSorted());
    expect(countries.toSorted()).toStrictEqual(
      worldCountries.map((r) => r.key).toSorted()
    );
  });

  it("keeps the three Pacific states and exact USDA counts", () => {
    const payload = mapExample();
    const region = new Set(["CA", "WA", "OR"]);
    const observed = usChoroplethDemo.filter((d) => region.has(d.state));

    expect(payload.data.toSorted((a, b) => b.value - a.value)).toStrictEqual(
      observed
    );
    expect(payload.data.reduce((sum, d) => sum + d.value, 0)).toBe(5_891_511);
  });

  it("leaves missing states and legend breaks out of the source table", () => {
    const html = draw("us-choropleth", mapExample(), 342);

    expect(html).toContain("<td>OR</td><td>4823877</td>");
    expect(html).toContain("Outside scope");
    expect(html).not.toContain("<td>0</td>");
    expect(html.match(/<table/gu)).toHaveLength(1);
  });

  it("wraps the long map key on a phone, preserving every touch target", () => {
    const payload = mapExample();

    const key = {
      thresholds: payload.thresholds ?? [],
      short: compact,
      emptyLabel: payload.emptyLabel,
    };

    expect(legendRows({ ...key, width: 720 })).toHaveLength(1);

    const rows = legendRows({ ...key, width: 342 });

    expect(rows).toHaveLength(2);
    expect(rows.flat().map((k) => k.bin)).toStrictEqual([-1, 0, 1, 2, 3, 4]);

    for (const row of rows) {
      expect(row.every((k) => k.x + k.slot <= 342 && k.slot >= 44)).toBe(true);
    }
  });

  it("rejects misspelt or repeated regions and ambiguous default map breaks", () => {
    const map = charts["us-choropleth"];
    const row = { state: "OR", value: 5 };

    expect(map.validate({ data: [{ ...row, state: "Oregon" }] })).toMatchObject(
      { ok: false, issues: [{ pointer: "data[0].state" }] }
    );
    expect(
      map.validate({ data: [row, row], thresholds: [1, 2, 3, 4] }).ok
    ).toBe(false);
    expect(map.validate({ data: [row] })).toMatchObject({
      ok: false,
      issues: [{ pointer: "thresholds" }],
    });
    expect(map.validate({ data: [row], thresholds: [1, 2, 3, 4] }).ok).toBe(
      true
    );
  });

  it("keeps signed changes with their months and refuses mismatched series", () => {
    const payload = EXAMPLES["monthly-bars"];
    const html = draw("monthly-bars", payload, 342);

    expect(html).toContain("2024-02-01</th>");
    expect(html).toContain("<td>Change</td><td>3</td><td>-2</td><td>4</td>");
    expect(
      charts["monthly-bars"].validate({
        ...payload,
        dates: ["2024-01-01", "2024-02-01"],
      }).ok
    ).toBe(false);
  });

  it("rejects an impossible price range and a link to a missing node", () => {
    const candle = {
      date: "2025-06-02",
      open: 24,
      high: 20,
      low: 18,
      close: 19,
    };

    const missing = { source: "Thames", target: "Invented", value: 6 };

    expect(
      charts.candlestick.validate({
        data: [candle, { ...candle, date: "2025-06-03" }],
      }).ok
    ).toBe(false);
    expect(
      charts["force-graph"].validate({
        ...EXAMPLES["force-graph"],
        links: [missing],
      }).ok
    ).toBe(false);
  });

  it("draws no negative rectangle when the reference equals the top of the axis", () => {
    const payload = {
      ...EXAMPLES.scatter,
      limit: 20,
      points: [
        { x: 18, y: 14, group: "filled" },
        { x: 15, y: 12, group: "hollow" },
      ],
    };

    expect(draw("scatter", payload, 342)).not.toMatch(malformed);
  });

  it("handles no growth and rejects declines in an upward-only column chart", () => {
    const same = {
      periods: ["Before", "After"],
      data: [
        { plan: "A", prior: 10, revenue: 10 },
        { plan: "B", prior: 20, revenue: 20 },
      ],
    };

    expect(draw("revenue-by-plan", same, 342)).not.toMatch(malformed);
    expect(
      charts["revenue-by-plan"].validate({
        ...same,
        data: [same.data[0], { plan: "B", prior: 20, revenue: 10 }],
      }).ok
    ).toBe(false);
  });

  it("draws both small-multiple treatments from JSON with the same panel names", () => {
    const bars = EXAMPLES.facets;

    const area = {
      ...bars,
      mark: "area",
      labels: ["2024-01-01", "2024-01-02", "2024-01-03", "2024-01-04"],
    };

    for (const payload of [bars, area]) {
      const html = draw("facets", payload, 342);

      expect(html).toContain("Wind");
      expect(html).toContain("Hydro");
      expect(html.match(/<table/gu)).toHaveLength(3);
    }
  });
});
