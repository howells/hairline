import { describe, expect, it } from "vitest";

import { unsupportedNumbers } from "../src/newsroom/figures";

const rows = [
  { label: "Die Hard 2", value: 43.4007 },
  { label: "Home Alone", value: 42.44 },
];

describe(unsupportedNumbers, () => {
  it("passes numbers the rows hold, rounded as printed", () => {
    expect(unsupportedNumbers("43% against 42.4%", rows)).toStrictEqual([]);
  });

  it("names a number no row holds", () => {
    expect(unsupportedNumbers("A film would get 8%", rows)).toStrictEqual([
      "8",
    ]);
  });

  it("does not let a number round further than it is printed", () => {
    expect(unsupportedNumbers("43.6%", rows)).toStrictEqual(["43.6"]);
  });

  it("passes years, and numbers inside names", () => {
    expect(
      unsupportedNumbers("Die Hard 2 beat them all in 2025", rows)
    ).toStrictEqual([]);
  });

  it("reads thousands, and fractions printed as percentages", () => {
    expect(
      unsupportedNumbers("1,250 people, 12%", [{ n: 1250, share: 0.1204 }])
    ).toStrictEqual([]);
  });
});
