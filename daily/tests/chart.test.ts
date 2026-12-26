import { describe, expect, it } from "vitest";

import { composeChart } from "../src/newsroom/chart";

const options = {
  emphasis: "Elf",
  format: "integer" as const,
  unit: 5,
  unitNote: "One tick = 5%",
};

describe(composeChart, () => {
  it("draws the query's rows, dropping columns the chart doesn't read", () => {
    const result = composeChart(
      "tick-rows",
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
    const result = composeChart("slope", [{ before: 1, name: "Elf" }], options);

    expect(result).toMatchObject({ ok: false });
    expect(JSON.stringify(result)).toContain("from, to");
  });

  it("turns down names too long to print on a phone, and repeated ones", () => {
    const rows = ["The Muppet Christmas Carol (1992)", "Elf", "Elf"].map(
      (label) => ({ label, value: 40 })
    );

    expect(JSON.stringify(composeChart("tick-rows", rows, options))).toContain(
      "share a label"
    );
    expect(
      JSON.stringify(
        composeChart(
          "tick-rows",
          [...rows.slice(0, 2), { label: "Jaws", value: 12 }],
          options
        )
      )
    ).toContain("26 characters");
  });

  it("takes fourteen rows of ticks and no more", () => {
    const rows = Array.from({ length: 15 }, (_, index) => ({
      label: index === 0 ? "Elf" : `Film ${index}`,
      value: 40,
    }));

    expect(composeChart("tick-rows", rows.slice(0, 14), options)).toMatchObject(
      { ok: true }
    );
    expect(composeChart("tick-rows", rows, options)).toMatchObject({
      ok: false,
    });
  });

  it("turns down a tick too small to count", () => {
    const result = composeChart(
      "tick-rows",
      ["Elf", "Jaws", "Gremlins"].map((label) => ({ label, value: 40_000 })),
      options
    );

    expect(JSON.stringify(result)).toContain("ticks");
  });

  it("passes on what the chart's own schema refuses", () => {
    const result = composeChart(
      "tick-rows",
      ["Die Hard", "Jaws", "Gremlins"].map((label) => ({ label, value: 40 })),
      options
    );

    expect(JSON.stringify(result)).toContain("emphasis names no row");
  });
});
