// The day's fetched data, and SQL over it. The model never types a number into
// a chart: it fetches rows, then writes a SELECT, and the database does the sums.

export type Cell = number | string | null;

export type Row = Record<string, Cell>;

export interface Dataset {
  rows: Row[];
  source: { title: string; url: string };
}

export type Datasets = Map<string, Dataset>;

const MAX_ROWS = 20_000;

/** D1 takes a bound value of up to 2 MB. */
const MAX_BYTES = 1_900_000;
const MAX_RESULT_ROWS = 731;

const columnsOf = (rows: Row[]) => Object.keys(rows[0] ?? {});

/** Keeps a dataset under its name, or says why it can't be kept. */
export const keep = (datasets: Datasets, name: string, dataset: Dataset) => {
  if (dataset.rows.length === 0) {
    throw new Error("The source returned no rows.");
  }

  if (
    dataset.rows.length > MAX_ROWS ||
    JSON.stringify(dataset.rows).length > MAX_BYTES
  ) {
    throw new Error(
      `Too much data (${dataset.rows.length} rows). Ask for a shorter period or fewer things.`
    );
  }

  datasets.set(name, dataset);

  return {
    columns: columnsOf(dataset.rows),
    dataset: name,
    rowCount: dataset.rows.length,
    sample: [...dataset.rows.slice(0, 3), ...dataset.rows.slice(-1)],
  };
};

/** The datasets a query reads. */
export const readBy = (datasets: Datasets, sql: string) =>
  [...datasets].filter(([name]) => sql.includes(name));

/**
 * Runs one SELECT over the datasets, each a table under its own name. The
 * statement is wrapped as a subquery, so it can only read.
 */
export const select = async (
  db: D1Database,
  datasets: Datasets,
  sql: string
): Promise<Row[]> => {
  const used = readBy(datasets, sql);

  if (used.length === 0) {
    throw new Error(
      `The query reads none of the datasets: ${[...datasets.keys()].join(", ") || "nothing fetched yet"}.`
    );
  }

  const tables = used.map(([name, { rows }], i) => {
    const columns = columnsOf(rows)
      .map((column) => `value ->> '$."${column}"' AS "${column}"`)
      .join(", ");

    return `"${name}" AS (SELECT ${columns} FROM json_each(?${i + 1}))`;
  });

  const statement = `WITH ${tables.join(", ")} SELECT * FROM (${sql.trim().replace(/;$/u, "")}\n) LIMIT ${MAX_RESULT_ROWS + 1}`;

  const { results } = await db
    .prepare(statement)
    .bind(...used.map(([, { rows }]) => JSON.stringify(rows)))
    .all<Row>();

  if (results.length === 0) {
    throw new Error("The query returned no rows.");
  }

  if (results.length > MAX_RESULT_ROWS) {
    throw new Error(
      `The query returned more than ${MAX_RESULT_ROWS} rows. Aggregate or limit it.`
    );
  }

  return results;
};
