import { describe, expect, it } from "vitest";

import gallery from "../../src/gallery/charts.json";
import { imagePage } from "../src/image";
import { drawingGuide } from "../src/newsroom/catalog";
import { edition, examples } from "./examples";

describe("The edition as sent to Browser Run", () => {
  it("has a filing contract and a proof for every gallery treatment and both compositions", () => {
    const ids = [
      ...gallery.map((x) => x.id),
      "peak-and-run",
      "weekday-exceptions",
    ].toSorted();

    expect(examples.map((e) => e.id).toSorted()).toStrictEqual(ids);
    expect(drawingGuide.map((c) => c.id).toSorted()).toStrictEqual(ids);
  });

  it.each(examples)(
    "draws $id from stored rows for the email, phone and desktop",
    (example) => {
      const html = imagePage(edition(example));
      const panels = html.split("<div data-size=").slice(1);
      expect(panels).toHaveLength(3);

      for (const panel of panels) {
        expect(panel).toContain('role="img"');
        expect(panel).toContain("<tbody><tr>");
        expect(panel).not.toMatch(/\b(?:NaN|Infinity)\b/u);
        expect(panel).not.toMatch(
          /<input|<button|tabindex="0"|Arrow keys step/iu
        );
      }
    }
  );

  // oxlint-disable-next-line eslint/no-restricted-properties -- optional output directory of the local render test
  const proof = process.env.DAILY_PROOF;

  it.runIf(proof !== undefined)(
    "checks the actual pixels and labels at all three widths",
    async () => {
      const { printGallery } = await import("./print");

      if (proof === undefined) {
        throw new Error("Set DAILY_PROOF to the output directory.");
      }

      const failures = await printGallery(proof);
      expect(failures).toStrictEqual([]);
    },
    240_000
  );
});
