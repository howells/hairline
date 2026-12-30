// @vitest-environment jsdom
import { readFileSync, readdirSync } from "node:fs";

import * as api from "@howells/hairline";
import { drawers } from "@howells/hairline/draw";
import * as kit from "@howells/hairline/kit";
import * as maps from "@howells/hairline/maps";
import {
  charts,
  registry,
  selectChart,
  chartBriefSchema,
} from "@howells/hairline/schema";
import axe from "axe-core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { Births } from "../research_notes/chart-selection/births";
import { placement } from "../research_notes/chart-selection/placement";
import {
  births,
  medians,
  stories,
  summers,
} from "../research_notes/chart-selection/stories";
import { Summer } from "../research_notes/chart-selection/summer";
import {
  browse,
  partsFor,
  optionsFor,
  roles,
  buildRoute,
} from "../src/gallery/catalog";
import catalog from "../src/gallery/charts.json";
import kitCatalog from "../src/gallery/kit.json";
import { ALL_ENTRIES } from "../src/gallery/registry";
import { byWeekday, season } from "../src/schema/selection/calendar";

describe("catalogue boundaries", () => {
  it("maps every gallery treatment once, including board wrappers and both circular graphs", () => {
    expect(catalog.map((c) => c.id)).toStrictEqual(
      ALL_ENTRIES.map((e) => e.id)
    );

    for (const [i, entry] of ALL_ENTRIES.entries()) {
      const row = catalog[i];
      const chart = entry.render();

      const shown =
        row.id === "D7"
          ? "SlopeCard"
          : row.component.replace("CircularBeadGraph", "CircularGraph");

      expect(chart, entry.id).toHaveProperty("type.name", shown);
      expect(row.title).toBe(entry.name);

      expect(readFileSync(row.source, "utf-8")).toContain(
        row.component.replace("CircularBeadGraph", "CircularGraph")
      );
      expect(
        [
          row.shape,
          row.job,
          row.question,
          row.input,
          row.values,
          row.example,
          row.phone,
          row.look,
        ].every((t) => t.length > 0)
      ).toBe(true);

      const contract = registry.find(
        (item) => item.component === row.component
      );

      expect([row.kind, row.minRows, row.maxRows]).toStrictEqual([
        contract?.kind,
        contract?.limits.categories?.min,
        contract?.limits.categories?.max,
      ]);
    }
  });

  it("keeps the public components, kit, drawers and generated schemas separate", () => {
    const components = catalog
      .filter((c) => c.route.startsWith("registry") || c.route === "react")
      .map((c) => c.component);

    expect([...new Set(components)].toSorted()).toStrictEqual(
      Object.keys(api).toSorted()
    );
    expect(
      catalog
        .filter((c) => c.route === "maps")
        .map((c) => c.component)
        .toSorted()
    ).toStrictEqual(Object.keys(maps).toSorted());
    expect(kitCatalog.flatMap((g) => g.parts).toSorted()).toStrictEqual(
      Object.keys(kit).toSorted()
    );

    const filenames = readdirSync("lib/json-schema").filter(
      (f) => f !== "index.json"
    );

    expect(filenames.toSorted()).toStrictEqual(
      Object.keys(charts)
        .map((k) => `${k}.json`)
        .toSorted()
    );
    expect(Object.keys(drawers).toSorted()).toStrictEqual(
      Object.keys(charts).toSorted()
    );
  });

  it("runs the skill example against the original museum observations", () => {
    const skill = readFileSync("skills/hairline/SKILL.md", "utf-8");
    const [json] = skill.split("```json")[1].split("```");

    const { brief } = z
      .object({ brief: chartBriefSchema })
      .parse(JSON.parse(json));

    expect(brief).toStrictEqual(stories["Which museum groups overtook Tate?"]);
    expect(selectChart(brief)).toMatchObject({
      primary: { kind: "slope" },
      result: "chart",
    });
    expect(selectChart({ ...brief, subject: "British Museum" })).toMatchObject({
      result: "none",
    });
  });

  it("lists every choice under the other filters and never inflates renderer coverage", () => {
    for (const field of ["job", "shape", "route"] as const) {
      const options = optionsFor(field, {});

      expect(options.every((o) => o.count > 0)).toBe(true);
      expect(options.reduce((n, o) => n + o.count, 0)).toBe(catalog.length);
    }

    expect(browse({ route: "react" })).toHaveLength(73);
    expect(browse({ route: "registry" })).toHaveLength(13);
    expect(browse({ job: "change", rows: 12 })).toStrictEqual(
      catalog.filter(
        (c) => c.job === "change" && c.minRows <= 12 && c.maxRows >= 12
      )
    );
    expect(browse({ route: "drawer" })).toHaveLength(19);

    for (const option of optionsFor("route", {
      route: "drawer",
      shape: "coordinates",
    })) {
      expect(option.count).toBe(
        catalog.filter(
          (entry) =>
            entry.shape === "coordinates" && buildRoute(entry) === option.value
        ).length
      );
    }

    expect(roles.flatMap(partsFor)).toHaveLength(kitCatalog.length);
  });

  it("uses actual route and size limits when browsing", () => {
    expect(
      browse({ route: "registry", rows: 22, shape: "coordinates" })
    ).toStrictEqual([]);
    expect(
      browse({ route: "drawer", shape: "coordinates" }).map((e) => e.id)
    ).toContain("D8");
    expect(partsFor("mark").flatMap((g) => g.parts)).toContain("Stem");
  });
});

const museums = stories["Which museum groups overtook Tate?"];
const cdc = stories["How precise are these 2023 adult vaping estimates?"];

const apples =
  stories["Do countries with more orchard land get higher apple yields?"];

const earthquakes =
  stories["Which years had the most magnitude 7+ earthquakes?"];

const selectCounts = (values: number[]) =>
  selectChart({
    ...earthquakes,
    perMark: 500,
    rows: values.map((value, i) => ({ label: String(i), value })),
  });

const daylight = stories["How much daylight did Tromsø get each day?"];
const july = stories["How did Central England warm up in July 2022?"];

type Observation = (typeof stories)[keyof typeof stories]["rows"][number];

const month = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

const cellsOf = (row: Observation) => {
  if ("date" in row) {
    const day = new Date(row.date);

    return [`${day.getUTCDate()} ${month.format(day)}`, row.value];
  }

  if ("x" in row) {
    return [row.label, row.x, row.y];
  }

  if ("estimate" in row) {
    return [row.label, row.estimate, row.low, row.high];
  }

  if ("before" in row) {
    return [row.label, row.before, row.after];
  }

  return [row.label, row.value];
};

describe("an explicit question about observed rows", () => {
  it("generates every supported brief choice without replacing the observations", () => {
    const kinds = new Set<string>();

    for (const input of Object.values(stories)) {
      const pick = selectChart(input);

      if (pick.result !== "chart") {
        throw new Error(input.question);
      }

      kinds.add(pick.primary.kind);

      for (const choice of [pick.primary, ...pick.alternatives]) {
        const { kind, payload } = choice;

        expect(charts[kind].validate(payload).ok).toBe(true);

        const original =
          "periods" in input && kind === "slope"
            ? {
                rows: input.rows.map((d) => ({
                  from: d.before,
                  name: d.label,
                  to: d.after,
                })),
              }
            : { data: input.rows };

        expect(payload).toMatchObject(original);

        const html = renderToStaticMarkup(
          drawers[kind](payload, { width: 342 })
        );

        expect(html).toContain("<table");
        expect(html).toContain('role="img"');
        expect(html).not.toMatch(/NaN|Infinity/u);
      }
    }

    expect([...kinds].toSorted()).toStrictEqual(
      registry
        .flatMap((entry) => (entry.standalone === true ? [entry.kind] : []))
        .toSorted()
    );
  });

  it("returns plain JSON with no undefined fields", () => {
    for (const input of Object.values(stories)) {
      const selected = selectChart(input);

      expect(z.json().parse(selected)).toStrictEqual(selected);
    }
  });

  it("keeps the chosen measurement in ink and refuses to point at a gap", () => {
    const [first, ...rest] = july.rows;
    const series = { ...july, subject: first.date };

    expect(selectChart(series)).toMatchObject({
      primary: { payload: { hero: [first.date] } },
    });
    expect(
      selectChart({ ...series, rows: [{ ...first, value: null }, ...rest] })
    ).toMatchObject({
      reason: expect.stringContaining("observation"),
      result: "none",
    });
    expect(
      selectChart({ ...apples, subject: apples.rows[1].label })
    ).toMatchObject({ primary: { payload: { hero: [apples.rows[1].label] } } });
  });

  it("compares every stock table cell with the source rows", () => {
    for (const input of Object.values(stories)) {
      const pick = selectChart(input);

      if (pick.result !== "chart") {
        throw new Error(input.question);
      }

      const { kind, payload } = pick.primary;
      document.body.innerHTML = renderToStaticMarkup(
        drawers[kind](payload, { width: 342 })
      );

      const observed = Array.from(
        document.querySelectorAll("tbody tr"),
        (row) =>
          Array.from(row.querySelectorAll("td"), (cell, i) =>
            i === 0 ? cell.textContent : Number(cell.textContent)
          )
      );

      const expected = input.rows.map((row) => {
        const [label, ...quantities] = cellsOf(row);

        return [label, ...quantities.map((v) => Number(Number(v).toFixed(10)))];
      });

      expect(observed, kind).toStrictEqual(expected);
    }
  });

  it("gives precise reasons for a reversal or an unsupported claim", () => {
    expect(selectChart(museums)).toMatchObject({
      primary: {
        why: expect.stringContaining(
          "British Museum and Natural History overtook Tate"
        ),
      },
    });
    expect(
      selectChart({
        ...museums,
        rows: [
          { after: 5, before: 8, label: "Tate" },
          { after: 5, before: 3, label: "Ties" },
        ],
      })
    ).toMatchObject({ reason: expect.stringContaining("tie"), result: "none" });
    expect(selectChart({ question: "map", rows: [] })).toMatchObject({
      result: "none",
    });
  });

  it("changes the first choice with the question, and verifies the named subject", () => {
    expect(selectChart(museums)).toMatchObject({
      alternatives: [{ kind: "dumbbell-queue" }],
      primary: { kind: "slope" },
    });
    expect(selectChart({ ...museums, question: "change" })).toMatchObject({
      primary: { kind: "dumbbell-queue" },
    });
    expect(selectChart({ ...museums, subject: "British Museum" }).result).toBe(
      "none"
    );
    expect(selectChart({ ...museums, subject: "Unknown" }).result).toBe("none");
  });

  it("uses the baseline and time span of the measure", () => {
    expect(selectChart(daylight)).toMatchObject({
      primary: { kind: "hairline-area" },
    });
    expect(selectChart(july)).toMatchObject({
      primary: { kind: "hairline-line" },
    });
  });

  it("distinguishes valid JSON from an honest encoding and keeps withheld data", () => {
    const rows = [
      { label: "A", value: -2 },
      { label: "B", value: 3 },
    ];

    expect(charts["rung-bars"].validate({ data: rows }).ok).toBe(true);
    expect(selectChart({ ...earthquakes, rows }).result).toBe("none");
    expect(
      selectChart({
        ...earthquakes,
        rows: [...earthquakes.rows, { label: "Withheld", value: null }],
      })
    ).toMatchObject({
      primary: {
        payload: {
          data: [...earthquakes.rows, { label: "Withheld", value: null }],
        },
      },
    });
  });

  it("does not call one earthquake year the sole winner when two tie", () => {
    expect(selectChart(earthquakes)).toMatchObject({
      primary: {
        payload: {
          emphasis: null,
          title: expect.stringContaining("2021 and 2023"),
        },
      },
    });
    expect(
      selectChart({ ...earthquakes, rows: earthquakes.rows.slice(0, 6) })
    ).toMatchObject({ primary: { payload: { emphasis: "2021" } } });
  });

  it("requires countable differences between observed values", () => {
    expect(selectCounts([8668, 8654])).toMatchObject({
      reason: expect.stringContaining("identical"),
    });
    expect(selectCounts([21, 8668])).toMatchObject({
      reason: expect.stringContaining("disappear"),
    });
    expect(selectCounts([0, 500]).result).toBe("chart");
  });

  it("replays the tick ambiguity in the actual drawing and checks the visual gate", () => {
    const html = renderToStaticMarkup(
      createElement(api.TickRows, {
        data: [
          { label: "A", value: 8668 },
          { label: "B", value: 8654 },
          { label: "C", value: 21 },
        ],
        unit: 500,
        width: 342,
      })
    );

    document.body.innerHTML = html;

    expect(
      [...document.querySelectorAll("svg g")].flatMap((g) =>
        g.querySelector(":scope > rect.fill-transparent") === null
          ? []
          : [g.querySelectorAll("rect.grow-y").length]
      )
    ).toStrictEqual([17, 17, 0]);

    const report = {
      clipped: [],
      desc: "Climate summary",
      missing: [],
      overflow: 0,
      overlaps: [],
      role: "img",
      rows: 30,
      title: "July",
    };

    expect(placement(report).result).toBe("fits");
    expect(placement({ ...report, missing: ["2021", "2023"] }).result).toBe(
      "none"
    );
    expect(placement({ ...report, overlaps: [["5 Jan", "12"]] }).result).toBe(
      "none"
    );
    expect(
      placement({ ...report, clipped: ["District of Columbia"] }).result
    ).toBe("none");
  });

  it("rejects missing evidence, invalid coverage, duplicates, excess rows and collapsed points", () => {
    expect(selectChart({ ...earthquakes, rows: [] }).result).toBe("none");
    expect(
      selectChart({
        ...earthquakes,
        rows: [earthquakes.rows[0], earthquakes.rows[0]],
      }).result
    ).toBe("none");
    expect(selectChart({ ...museums, periods: ["2019", "2019"] }).result).toBe(
      "none"
    );
    expect(selectChart({ ...cdc, coverage: 95 }).result).toBe("none");
    expect(
      selectChart({ ...cdc, rows: [{ ...cdc.rows[0], low: 99 }] }).result
    ).toBe("none");
  });

  it("declines overlapping, excessive or uninformative scatter samples", () => {
    expect(
      selectChart({
        ...apples,
        rows: [...apples.rows, { ...apples.rows[0], label: "Coincident" }],
      }).result
    ).toBe("none");
    expect(
      selectChart({
        ...apples,
        rows: Array.from({ length: 21 }, (_, i) => ({
          label: String(i),
          x: i,
          y: i * 2,
        })),
      }).result
    ).toBe("none");
    expect(
      selectChart({ ...apples, rows: apples.rows.map((d) => ({ ...d, y: 0 })) })
        .result
    ).toBe("none");
  });

  it("preserves a real gap, declines absent daily rows, and distinguishes volume from signed movement", () => {
    const rows = july.rows
      .slice(0, 5)
      .map((d, i) => ({ ...d, value: i === 2 ? null : d.value - 20 }));

    expect(selectChart({ ...july, rows })).toMatchObject({
      primary: { payload: { data: rows } },
    });
    expect(
      selectChart({ ...july, rows: rows.filter((d) => d.value !== null) })
        .result
    ).toBe("none");
    expect(selectChart({ ...july, question: "volume", rows }).result).toBe(
      "none"
    );
  });
});

describe("authoring with actual kit parts", () => {
  it("keeps novel assemblies off the registry and names only exported parts", () => {
    for (const input of [summers, births]) {
      expect(selectChart(input).result).toBe("none");

      const plan = selectChart(input, "react");

      if (plan.result !== "compose") {
        throw new Error(input.question);
      }

      expect(plan.bindings).toStrictEqual(input);

      for (const name of plan.parts) {
        expect(Object.hasOwn(kit, name)).toBe(true);
      }
    }

    expect(selectChart({ ...summers, threshold: 38 }, "react").result).toBe(
      "none"
    );
    expect(
      selectChart(
        { ...summers, series: [summers.series[0].slice(1), summers.series[1]] },
        "react"
      ).result
    ).toBe("none");
    expect(
      selectChart(
        {
          ...births,
          rows: births.rows.map((d) => (d.event ? { ...d, value: 2500 } : d)),
        },
        "react"
      ).result
    ).toBe("none");
  });

  it("counts complete runs independently of the drawing, including 25.0 °C", () => {
    expect(summers.series.map((days) => days.length)).toStrictEqual([92, 92]);

    for (const [i, rows] of summers.series.entries()) {
      const result = season(rows, 25);

      const runs = rows
        .map((d) => (d.value >= 25 ? "1" : "0"))
        .join("")
        .split("0")
        .map((s) => s.length);

      expect(result.longest).toBe(Math.max(...runs));
      expect([result.total, result.longest]).toStrictEqual(
        [
          [33, 16],
          [18, 8],
        ][i]
      );
      expect(rows[result.start].date).toBe(["1976-06-23", "2022-08-08"][i]);
      expect(rows[result.peak].value).toBe([33.1, 37.3][i]);
    }
  });

  it("compares only observed holiday weekdays and reconciles the leap year", () => {
    expect(births.rows.reduce((sum, d) => sum + d.value, 0)).toBe(696_271);

    const facts = byWeekday(births.rows);

    expect([facts.events.length, facts.regular.length]).toStrictEqual([8, 358]);
    expect(medians).toStrictEqual([1950, 1994, 2004, 2039, 2032, 1705, 1640]);
    expect([facts.highest, facts.lowest]).toStrictEqual([1713, 1809]);
  });

  it("keeps weekend totals out of the comparison", () => {
    const facts = byWeekday(births.rows);

    const ordinary = births.rows.filter(
      (d) => !d.event && ![0, 6].includes(new Date(d.date).getUTCDay())
    );

    expect(ordinary).toHaveLength(253);
    expect(
      Math.min(...ordinary.map((d) => d.value)) -
        Math.max(...facts.events.map((d) => d.value))
    ).toBe(96);
  });

  it.each([312, 342, 720])(
    "renders exact values and complete tables at %i px",
    (width) => {
      document.body.innerHTML = renderToStaticMarkup(
        createElement(Summer, { width })
      );

      const temperatures = Array.from(
        document.querySelectorAll("tbody tr"),
        (r) =>
          Array.from(r.querySelectorAll("td"), (td) => Number(td.textContent))
      );

      expect(temperatures).toStrictEqual(
        summers.series[0].map((d, i) => [d.value, summers.series[1][i].value])
      );
      expect(document.querySelectorAll("[data-date].fill-alert")).toHaveLength(
        1
      );
      expect(document.querySelectorAll("[data-bracket]")).toHaveLength(2);

      document.body.innerHTML = renderToStaticMarkup(
        createElement(Births, { width })
      );

      const counts = Array.from(
        document.querySelectorAll("tbody tr"),
        (r) => r.querySelectorAll("td")[1].textContent
      );

      expect(counts).toStrictEqual(
        births.rows.map((d) => d.value.toLocaleString("en-GB"))
      );
      expect(document.querySelectorAll("circle[data-date]")).toHaveLength(8);
    }
  );

  it("exposes names, descriptions and alternatives to accessibility tools", async () => {
    const pictures = [Summer, Births].map((chart, i) =>
      createElement(chart, { key: i, width: 342 })
    );

    document.body.innerHTML = renderToStaticMarkup(
      createElement("main", null, pictures)
    );

    expect(
      document.querySelectorAll("svg[role=img][aria-label][aria-describedby]")
    ).toHaveLength(2);
    expect(document.querySelectorAll("output[aria-live=polite]")).toHaveLength(
      2
    );

    // jsdom has no canvas or computed colour contrast. Check the rendered page separately.
    const audit = await axe.run(document.body, {
      rules: { "color-contrast": { enabled: false } },
    });

    expect(audit.violations.map((v) => v.id)).toStrictEqual([]);
  }, 30_000);
});
