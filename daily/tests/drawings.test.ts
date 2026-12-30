import { describe, expect, it } from "vitest";

import { optionsSchema } from "../../src/edition/payload";
import { imagePage } from "../src/image";
import { browseDrawings, browseSchema } from "../src/newsroom/catalog";
import { checkDrawings, composeChart } from "../src/newsroom/chart";
import { plottedEvidence } from "../src/newsroom/interest";
import { edition } from "./examples";
import { composeExamples } from "./examples/compose";
import { glanceExamples } from "./examples/glance";
import { originalExamples } from "./examples/originals";
import { registeredExamples } from "./examples/registered";

const { rows } = registeredExamples.F1;

const options = {
  emphasis: "Sea",
  format: "integer" as const,
  unitNote: "Shipments",
};

describe("Choosing a drawing", () => {
  it("offers the contract for a drawing, and never suggests a guessed ID", () => {
    const result = browseDrawings({ ids: ["O7"] });
    expect(result.drawings?.[0]).toMatchObject({
      guide: expect.stringContaining("12 consecutive months"),
      id: "O7",
    });
    expect(browseSchema.safeParse({ ids: ["O700"] }).success).toBe(false);
  });

  it("keeps all suitable comparisons and explains why others fail", () => {
    const matches = checkDrawings(rows, [
      { drawing: "F1", options: { ...options, unit: 1 } },
      { drawing: "F5", options: { ...options, unit: 1 } },
      { drawing: "G3", options },
      { drawing: "G4", options: { ...options, unit: 30 } },
      { drawing: "G4", options: { ...options, unit: 100 } },
      { drawing: "G10", options },
      { drawing: "D7", options },
      { drawing: "R1", options: { ...options, unit: 1 } },
    ]);

    expect(matches.filter((d) => d.fits).map((d) => d.drawing)).toStrictEqual([
      "F1",
      "F5",
      "G3",
      "G4",
    ]);
    expect(matches.slice(4).map((d) => d.problems?.join(" "))).toMatchObject([
      expect.stringMatching(/whole/u),
      expect.stringMatching(/gain/u),
      expect.stringMatching(/before/u),
      expect.stringMatching(/target/u),
    ]);
  });

  it("refuses a false tie between histogram bins even when the rounding is small", () => {
    const bins = [500, 8668, 8654, 3000].map((count, x0) => ({
      count,
      x0,
      x1: x0 + 1,
    }));

    const result = composeChart("F14", bins, {
      format: "integer",
      unit: 500,
      unitNote: "Runners · One rung is 500",
    });

    expect(result).toMatchObject({
      ok: false,
      problems: [expect.stringContaining("identical")],
    });
  });

  it("keeps unrelated option text out of the evidence for a headline", () => {
    const stray = { ...options, yLabel: "Formed on December 30" };
    expect(composeChart("G3", rows, stray)).toMatchObject({
      ok: false,
      problems: [expect.stringContaining("yLabel")],
    });
    expect(composeChart("F1", rows, { ...stray, unit: 1 }).ok).toBe(false);
  });

  it("rejects a duplicate date beyond the desk's forty-row preview", () => {
    const dates = composeExamples["peak-and-run"];
    const changed = dates.rows.with(76, dates.rows[75]);
    expect(
      composeChart("peak-and-run", changed, optionsSchema.parse(dates.options))
        .ok
    ).toBe(false);
  });

  it("requires the highlighted subject and all members of a focus group to be real", () => {
    expect(composeChart("G3", rows, { ...options, emphasis: "Air" }).ok).toBe(
      false
    );
    const group = registeredExamples.F20;
    const peer = group.rows.find((r) => r.focus === 0);
    expect(
      composeChart(
        "F20",
        group.rows,
        optionsSchema.parse({ ...group.options, emphasis: peer?.label })
      ).ok
    ).toBe(false);
  });

  it("only uses individual days visible above the weekly overview as proof", () => {
    const overview = originalExamples.O8;
    const story = edition({ id: "O8", ...overview });

    // HadCET's 2022 peak was July 19. The detail shows 31 days either side.
    const visible = overview.rows.filter(
      (r) => r.date >= "2022-06-18" && r.date <= "2022-08-19"
    );

    expect(visible).toHaveLength(63);
    expect(plottedEvidence(story.chart)).toMatchObject({
      observations: visible,
    });
    // The web page still gives a reader all of the underlying measurements.
    expect(imagePage(story)).toContain("<td>2022-01-01</td>");
  });

  it("gives the judge only the printed year of a race, and rejects an empty final ranking", () => {
    const race = glanceExamples.G16;
    const story = edition({ id: "G16", ...race });
    const last = race.rows.filter((r) => r.column === "2025");
    expect(plottedEvidence(story.chart)).toMatchObject({
      key: "2025",
      observations: last,
    });

    const empty = race.rows.map((r) =>
      r.column === "2025" ? { ...r, value: 0 } : r
    );

    expect(
      composeChart("G16", empty, optionsSchema.parse(race.options)).ok
    ).toBe(false);
  });
});

const picture = (html: string) => /<svg.*?<\/svg>/su.exec(html)?.[0];

describe("Composed stories", () => {
  it("prints the measured peaks, counts and longest hot spells in each summer at all widths", () => {
    const summers = composeExamples["peak-and-run"];
    const html = imagePage(edition({ id: "peak-and-run", ...summers }));

    for (const year of ["1976", "2022"]) {
      const days = summers.rows.filter((r) => r.date.startsWith(year));
      const [hottest] = days.toSorted((a, b) => b.value - a.value);
      const hot = days.map((r) => (r.value >= 25 ? "1" : "0")).join("");
      const run = Math.max(...hot.split("0").map((s) => s.length));
      const count = hot.replaceAll("0", "").length;

      const date = new Date(hottest.date).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      });

      for (const panel of html.split("<div data-size=").slice(1)) {
        expect(panel).toContain(`>${year} · ${count} days ≥ 25<`);
        expect(panel).toContain(`>${hottest.value} · ${date}<`);
        expect(panel).toContain(`>${run} in a row`);
      }
    }
  });

  it("compares the highest bank holiday with the lowest ordinary weekday, excluding weekends", () => {
    const births = composeExamples["weekday-exceptions"];
    const holidays = births.rows.filter((r) => r.event !== null);

    const ordinary = births.rows.filter(
      (r) => r.event === null && ![0, 6].includes(new Date(r.date).getUTCDay())
    );

    const high = Math.max(...holidays.map((r) => r.value));
    const low = Math.min(...ordinary.map((r) => r.value));
    expect([holidays.length, high, low]).toStrictEqual([8, 1713, 1809]);
    const html = imagePage(edition({ id: "weekday-exceptions", ...births }));

    for (const panel of html.split("<div data-size=").slice(1)) {
      expect(panel).toContain(">Bank holiday: highest 1,713<");
      expect(panel).toContain(">Other weekdays: lowest 1,809<");
    }
  });

  it("changes the actual marks and refuses incompatible layers", () => {
    const id = "peak-and-run";
    const summer = composeExamples[id];
    const initial = edition({ id, ...summer });

    const stem = optionsSchema.parse({
      ...summer.options,
      layers: { primary: "stem" },
    });

    const changed = composeChart(id, summer.rows, stem);

    if (!changed.ok) {
      throw new Error(changed.problems.join(" "));
    }

    expect(picture(imagePage({ ...initial, chart: changed.chart }))).not.toBe(
      picture(imagePage(initial))
    );

    expect(
      composeChart(id, summer.rows, { ...stem, layers: { primary: "ring" } }).ok
    ).toBe(false);
    expect(
      composeChart("G3", rows, { ...options, layers: { primary: "stem" } }).ok
    ).toBe(false);
  });
});
