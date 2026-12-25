import { describe, expect, it } from "vitest";

import { cellValue, tableRows, tidy } from "../src/newsroom/wikipedia-table";

const cell = (text: string, more = {}) => ({
  colspan: 1,
  header: false,
  rowspan: 1,
  text,
  ...more,
});

const head = (text: string, more = {}) => cell(text, { header: true, ...more });

describe(tableRows, () => {
  it("repeats a merged cell down the rows it covers", () => {
    expect(
      tableRows({
        heading: "",
        rows: [
          [head("Year"), head("Artist"), head("Weeks")],
          [cell("1984", { rowspan: 2 }), cell("Band Aid"), cell("5")],
          [cell("Wham!"), cell("2")],
          [cell("1985"), cell("Shakin' Stevens"), cell("2")],
        ],
      })
    ).toStrictEqual([
      { artist: "Band Aid", weeks: 5, year: 1984 },
      { artist: "Wham!", weeks: 2, year: 1984 },
      { artist: "Shakin' Stevens", weeks: 2, year: 1985 },
    ]);
  });

  it("joins two header rows and keeps repeated names apart", () => {
    expect(
      tableRows({
        heading: "",
        rows: [
          [head("Pope", { rowspan: 2 }), head("Age", { colspan: 2 })],
          [head("Start"), head("End")],
          [cell("Pius IX"), cell("54"), cell("85")],
        ],
      })
    ).toStrictEqual([{ age_end: 85, age_start: 54, pope: "Pius IX" }]);
  });

  it("reads a row that starts with a heading cell as data", () => {
    expect(
      tableRows({
        heading: "",
        rows: [
          [head("Name"), head("Height")],
          [head("Elf"), cell("3")],
        ],
      })
    ).toStrictEqual([{ height: 3, name: "Elf" }]);
  });

  it("drops rows that are one merged divider", () => {
    expect(
      tableRows({
        heading: "",
        rows: [
          [head("Name"), head("Height")],
          [cell("The 1990s", { colspan: 2 })],
          [cell("Elf"), cell("3")],
        ],
      })
    ).toHaveLength(1);
  });
});

describe("cells", () => {
  it("reads whole numbers and leaves everything else as written", () => {
    expect(
      ["1,234.5", "−3", "12 kg", "1984–85", "–", ""].map(cellValue)
    ).toStrictEqual([1234.5, -3, "12 kg", "1984–85", null, null]);
  });

  it("decodes entities and drops footnote marks", () => {
    expect(tidy("Slade&#160;&amp; co&#91;a&#93; [12]")).toBe("Slade & co");
  });
});
