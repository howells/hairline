// Any table on English Wikipedia as rows: chart-toppers, popes, record
// pumpkins. Merged cells are filled out, so a row's columns always line up.
import { z } from "zod";

import type { Cell, Dataset, Row } from "./datasets";
import { fetchJson } from "./fetch-json";

export interface RawCell {
  colspan: number;
  header: boolean;
  rowspan: number;
  text: string;
}

export interface RawTable {
  /** The nearest heading above it. */
  heading: string;
  rows: RawCell[][];
}

const API = "https://en.wikipedia.org/w/api.php?format=json&formatversion=2";

const ENTITIES = new Map([
  ["amp", "&"],
  ["gt", ">"],
  ["lt", "<"],
  ["nbsp", " "],
  ["ndash", "–"],
  ["quot", '"'],
]);

export const tidy = (text: string) =>
  text
    .replaceAll(/&#(?<code>\d+);/gu, (_, code: string) =>
      String.fromCodePoint(Number(code))
    )
    .replaceAll(/&#x(?<code>[\da-f]+);/giu, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16))
    )
    .replaceAll(
      /&(?<name>\w+);/gu,
      (all, name: string) => ENTITIES.get(name) ?? all
    )
    .replaceAll(/\[[^\]]{1,12}\]/gu, "")
    .replaceAll(/\s+/gu, " ")
    .trim();

/** A cell that is only a number becomes one; anything else stays as written. */
export const cellValue = (text: string): Cell => {
  if (text === "" || /^[—–-]$/u.test(text)) {
    return null;
  }

  return /^[−-]?\d[\d,]*(?:\.\d+)?$/u.test(text)
    ? Number(text.replaceAll(",", "").replace("−", "-"))
    : text;
};

const columnName = (text: string, index: number) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replaceAll(/[^a-z0-9]+/gu, "_")
    .replaceAll(/^_+|_+$/gu, "")
    .slice(0, 40) || `column_${index + 1}`;

/** Lays the cells out on a grid, repeating each merged cell where it reaches. */
const layOut = (rows: RawCell[][]) => {
  const grid: RawCell[][] = rows.map(() => []);

  for (const [y, row] of rows.entries()) {
    let x = 0;

    for (const cell of row) {
      while (grid[y][x] !== undefined) {
        x += 1;
      }

      for (
        let down = 0;
        down < cell.rowspan && y + down < grid.length;
        down += 1
      ) {
        for (let across = 0; across < cell.colspan; across += 1) {
          grid[y + down][x + across] = cell;
        }
      }
    }
  }

  return grid;
};

export const tableRows = (table: RawTable): Row[] => {
  const grid = layOut(table.rows);
  const headings = grid.findIndex((row) => row.some((cell) => !cell.header));
  const top = grid.slice(0, Math.max(headings, 1));
  const width = Math.max(...grid.map((row) => row.length));
  const used = new Map<string, number>();

  const columns = Array.from({ length: width }, (_, x) => {
    const words = [...new Set(top.map((row) => row[x]?.text ?? ""))].join(" ");
    const name = columnName(words, x);
    const times = (used.get(name) ?? 0) + 1;
    used.set(name, times);

    return times === 1 ? name : `${name}_${times}`;
  });

  const rows: Row[] = [];

  for (const row of grid.slice(top.length)) {
    // A row that is one merged cell is a divider, not data.
    if (new Set(row).size > 1) {
      rows.push(
        Object.fromEntries(
          columns.map((column, x) => [column, cellValue(row[x]?.text ?? "")])
        )
      );
    }
  }

  return rows;
};

const parsedSchema = z.object({
  parse: z.object({ text: z.string(), title: z.string() }),
});

const span = (value: string | null) =>
  Math.min(Math.max(Number(value ?? 1) || 1, 1), 1000);

const readTables = async (html: string) => {
  const tables: RawTable[] = [];
  let heading = "";
  let inHeading = false;
  let cell: RawCell | undefined;
  let hidden = 0;

  const rewriter = new HTMLRewriter()
    .on("h2, h3", {
      element(element) {
        heading = "";
        inHeading = true;
        element.onEndTag(() => {
          inHeading = false;
        });
      },
      text({ text }) {
        if (inHeading) {
          heading += text;
        }
      },
    })
    .on("table.wikitable", {
      element() {
        tables.push({ heading: tidy(heading), rows: [] });
      },
    })
    .on("table.wikitable tr", {
      element() {
        tables.at(-1)?.rows.push([]);
      },
    })
    .on("table.wikitable th, table.wikitable td", {
      element(element) {
        const opened: RawCell = {
          colspan: span(element.getAttribute("colspan")),
          header: element.tagName === "th",
          rowspan: span(element.getAttribute("rowspan")),
          text: "",
        };

        cell = opened;
        tables.at(-1)?.rows.at(-1)?.push(opened);
        element.onEndTag(() => {
          opened.text = tidy(opened.text);
          cell = undefined;
        });
      },
      text({ text }) {
        if (cell !== undefined && hidden === 0) {
          cell.text += text;
        }
      },
    })
    .on("table.wikitable br", {
      element() {
        if (cell !== undefined) {
          cell.text += " ";
        }
      },
    })
    .on(
      'table.wikitable sup.reference, table.wikitable style, table.wikitable [style*="display:none"]',
      {
        element(element) {
          hidden += 1;
          element.onEndTag(() => {
            hidden -= 1;
          });
        },
      }
    );

  await rewriter.transform(new Response(html)).arrayBuffer();

  return tables.filter(({ rows }) => rows.length > 2);
};

const load = async (article: string) => {
  const { parse } = await fetchJson(
    `${API}&action=parse&prop=text&redirects=1&page=${encodeURIComponent(article)}`,
    parsedSchema
  );

  const tables = await readTables(parse.text);

  if (tables.length === 0) {
    throw new Error(`"${parse.title}" has no tables.`);
  }

  return { tables, title: parse.title };
};

/** What tables an article has: enough to choose one. */
export const listTables = async (article: string) => {
  const { tables, title } = await load(article);

  return {
    article: title,
    tables: tables.slice(0, 25).map((table, i) => {
      const rows = tableRows(table);

      return {
        firstRow: rows[0],
        heading: table.heading,
        rowCount: rows.length,
        table: i + 1,
      };
    }),
  };
};

export const wikipediaTable = async (input: {
  article: string;
  table: number;
}): Promise<Dataset> => {
  const { tables, title } = await load(input.article);
  const table = tables[input.table - 1];

  if (table === undefined) {
    throw new Error(`"${title}" has only ${tables.length} tables.`);
  }

  return {
    rows: tableRows(table),
    source: {
      title: `Wikipedia, ${title}`,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
    },
  };
};

const searchSchema = z.object({
  query: z.object({ search: z.array(z.object({ title: z.string() })) }),
});

export const searchArticles = async (words: string) => {
  const { query } = await fetchJson(
    `${API}&action=query&list=search&srlimit=12&srsearch=${encodeURIComponent(words)}`,
    searchSchema
  );

  return query.search.map(({ title }) => title);
};

const entitySchema = z.object({
  search: z.array(
    z.object({
      description: z.string().optional(),
      id: z.string(),
      label: z.string().optional(),
    })
  ),
});

/** Wikidata's ids for a thing or a property, so a query needn't guess them. */
export const searchWikidata = async (
  words: string,
  type: "item" | "property"
) => {
  const { search } = await fetchJson(
    `https://www.wikidata.org/w/api.php?format=json&action=wbsearchentities&language=en&limit=6&type=${type}&search=${encodeURIComponent(words)}`,
    entitySchema
  );

  return search.map(({ description, id, label }) => ({
    description,
    id,
    label,
  }));
};
