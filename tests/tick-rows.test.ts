import { TickRows } from "@howells/hairline";
import { createElement } from "react";
import type { ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

const svg = (props: Partial<ComponentProps<typeof TickRows>>) =>
  /<svg[^>]*>/u.exec(
    renderToString(
      createElement(TickRows, {
        data: [
          { label: "Oak", value: 9 },
          { label: "Ash", value: 4 },
        ],
        height: 320,
        width: 480,
        ...props,
      })
    )
  )?.[0];

describe("TickRows at a size other than its drawing's", () => {
  it("draws at its own size unless asked", () => {
    expect(svg({})).toContain('width="480"');
    expect(svg({})).not.toContain("viewBox");
  });

  it("fit fills the container at the chart's aspect ratio", () => {
    expect(svg({ fit: true })).toContain('width="100%"');
    expect(svg({ fit: true })).toContain('viewBox="0 0 480 320"');
    expect(svg({ fit: true })).toContain("aspect-ratio:480 / 320");
  });

  it("scale shows the whole drawing larger", () => {
    expect(svg({ scale: 2 })).toContain('width="960"');
    expect(svg({ scale: 2 })).toContain('viewBox="0 0 480 320"');
  });
});
