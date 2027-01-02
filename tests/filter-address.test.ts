import { describe, expect, it } from "vitest";

import { filterAddress, readFilters } from "../src/gallery/filter-address";

describe("gallery filter addresses", () => {
  it("round trips all four filters", () => {
    const filters = {
      job: "geography",
      shape: "coordinates",
      rows: 12,
      route: "react",
    };

    expect(filterAddress(filters)).toBe(
      "#/?question=geography&data=coordinates&rows=12&build=react"
    );
    expect(readFilters(filterAddress(filters))).toStrictEqual(filters);
    expect(filterAddress({})).toBe("#/");
  });

  it("ignores unknown values and invalid row counts", () => {
    for (const rows of ["0", "-1", "1.5", "9007199254740992", "abc"]) {
      expect(
        readFilters(`#/?question=bogus&data=toString&build=bogus&rows=${rows}`)
      ).toStrictEqual({});
    }

    expect(readFilters("#/?data=coordinates&rows=02")).toStrictEqual({
      shape: "coordinates",
      rows: 2,
    });
  });
});
