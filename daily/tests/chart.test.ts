import { describe, expect, it } from "vitest";

import { composeChart } from "../src/newsroom/chart";

const options = {
  emphasis: "Elf",
  format: "integer" as const,
  unit: 5,
  unitNote: "Showings",
};

describe(composeChart, () => {
  it("draws the query's rows, dropping columns the chart doesn't read", () => {
    const result = composeChart(
      "compare",
      [
        { label: "Elf", note: "x", value: 49 },
        { label: "Jaws", note: "y", value: 12 },
        { label: "Gremlins", note: "z", value: 26 },
      ],
      options
    );

    expect(result).toMatchObject({
      chart: {
        payload: {
          data: [
            { label: "Elf", value: 49 },
            { label: "Jaws", value: 12 },
            { label: "Gremlins", value: 26 },
          ],
        },
      },
      ok: true,
    });
  });

  it("names the columns a query left out", () => {
    const result = composeChart("overtake", [{ label: "Elf" }], options);

    expect(result).toMatchObject({ ok: false });
    expect(JSON.stringify(result)).toContain("before, after");
  });

  it("turns down names too long to print on a phone, and repeated ones", () => {
    const rows = ["Elf", "Elf", "The Muppet Christmas Carol (1992)"].map(
      (label) => ({ label, value: 40 })
    );

    expect(
      JSON.stringify(
        composeChart(
          "compare",
          [...rows.slice(0, 2), { label: "Third", value: 10 }],
          options
        )
      )
    ).toContain("uniquely");
    expect(
      JSON.stringify(
        composeChart(
          "compare",
          [...rows.slice(1), { label: "Jaws", value: 12 }],
          options
        )
      )
    ).toContain("26 characters");
  });

  it("takes fourteen rows of ticks and no more", () => {
    const rows = Array.from({ length: 15 }, (_, index) => ({
      label: index === 0 ? "Elf" : `Film ${index}`,
      value: 40 + 5 * index,
    }));

    expect(composeChart("compare", rows.slice(0, 14), options)).toMatchObject({
      ok: true,
    });
    expect(composeChart("compare", rows, options)).toMatchObject({
      ok: false,
    });
  });

  it("turns down a tick too small to count", () => {
    const result = composeChart(
      "compare",
      ["Elf", "Jaws", "Gremlins"].map((label) => ({ label, value: 40_000 })),
      options
    );

    expect(JSON.stringify(result)).toContain("ticks");
  });

  it("passes on what the chart's own schema refuses", () => {
    const result = composeChart(
      "compare",
      ["Die Hard", "Jaws", "Gremlins"].map((label) => ({ label, value: 40 })),
      options
    );

    expect(JSON.stringify(result)).toContain("no observation");
  });
});

const pairs = [
  { after: 5.99, before: 8.85, label: "Tate" },
  { after: 6.44, before: 6.24, label: "British Museum" },
  { after: 6.37, before: 5.58, label: "Natural History" },
];

const visits = {
  emphasis: "Tate",
  format: "exact" as const,
  labels: ["2019", "2025"] satisfies [string, string],
  unit: 0.2,
  unitNote: "Visits in millions",
};

describe("a claim about the source rows", () => {
  it("changes the drawing with the question and keeps both columns", () => {
    expect(composeChart("change", pairs, visits)).toMatchObject({
      chart: { kind: "dumbbell-queue", payload: { data: pairs, unit: 0.2 } },
    });
    expect(composeChart("overtake", pairs, visits)).toMatchObject({
      chart: {
        kind: "slope",
        payload: {
          emphasis: "Tate",
          rows: pairs.map((p) => ({
            from: p.before,
            name: p.label,
            to: p.after,
          })),
        },
      },
    });
    expect(
      composeChart("overtake", pairs, { ...visits, emphasis: "British Museum" })
        .ok
    ).toBe(false);
    expect(
      composeChart("overtake", pairs, { ...visits, format: "integer" }).ok
    ).toBe(false);
  });

  it("declines an erased count, collapsed ticks and a missing measurement", () => {
    const rows = [8668, 8654, 21].map((value, i) => ({
      label: ["Elf", "Jaws", "ET"][i],
      value,
    }));

    expect(
      composeChart("compare", rows, { ...options, unit: 500 })
    ).toMatchObject({
      ok: false,
      problems: [expect.stringContaining("disappear")],
    });
    expect(
      composeChart("compare", rows.slice(0, 2), { ...options, unit: 500 })
    ).toMatchObject({
      ok: false,
      problems: [expect.stringContaining("identical")],
    });
    expect(
      composeChart(
        "compare",
        [{ label: "Elf", value: 33 }, { label: "Jaws" }],
        options
      ).ok
    ).toBe(false);
    expect(
      composeChart(
        "compare",
        [
          { label: "Elf", value: 33 },
          { label: "Jaws", value: 11 },
        ],
        options
      )
    ).toMatchObject({ chart: { kind: "rung-bars" } });
  });

  it("supports real intervals only with consistent published coverage", () => {
    const rows = [
      { coverage: 0.95, estimate: 6, high: 8, label: "A", low: 4 },
      { coverage: 0.95, estimate: 8, high: 10, label: "B", low: 6 },
    ];

    const setting = { format: "integer" as const, unitNote: "Adults, %" };
    expect(composeChart("uncertainty", rows, setting)).toMatchObject({
      chart: { kind: "range-dots", payload: { coverage: 0.95 } },
    });
    expect(
      composeChart(
        "uncertainty",
        [rows[0], { ...rows[1], coverage: 0.9 }],
        setting
      ).ok
    ).toBe(false);
    expect(
      composeChart("uncertainty", [{ ...rows[0], estimate: 12 }], setting).ok
    ).toBe(false);
  });

  it("cannot fill negative values or silently join missing days", () => {
    const rows = [
      { date: "2022-07-01", value: -5 },
      { date: "2022-07-02", value: 2 },
      { date: "2022-07-03", value: 1 },
    ];

    const setting = {
      emphasis: rows[0].date,
      format: "integer" as const,
      unitNote: "Change, °C",
    };

    expect(composeChart("trajectory", rows, setting)).toMatchObject({
      chart: {
        kind: "hairline-line",
        payload: { data: rows, hero: [setting.emphasis] },
      },
    });
    expect(composeChart("volume", rows, setting).ok).toBe(false);
    expect(composeChart("trajectory", [rows[0], rows[2]], setting).ok).toBe(
      false
    );
    expect(
      composeChart("volume", rows.slice(1), {
        ...setting,
        emphasis: rows[1].date,
      })
    ).toMatchObject({ chart: { kind: "hairline-area" } });
  });

  it("keeps axes independent and refuses coincident points", () => {
    const rows = [
      { label: "A", x: 3, y: 7 },
      { label: "B", x: 1, y: 8 },
      { label: "C", x: 4, y: 6 },
    ];

    const setting = {
      emphasis: "B",
      format: "integer" as const,
      unitNote: "Area",
      yLabel: "Yield",
    };

    expect(composeChart("relationship", rows, setting)).toMatchObject({
      chart: {
        kind: "plumb-scatter",
        payload: { data: rows, hero: ["B"], unitNote: "Area", yLabel: "Yield" },
      },
    });
    expect(
      composeChart(
        "relationship",
        [...rows, { ...rows[0], label: "D" }],
        setting
      ).ok
    ).toBe(false);
  });
});
