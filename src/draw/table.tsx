import { DataTable } from "../charts/data-table";
import type { Payload } from "../schema/validate";

// Preserve source precision in the alternative to the marks. A run of numbers
// stays aligned to its labels, and a list of named records gets a row per item.
const cell = (item: Payload): string => {
  if (item === null || item === undefined) {
    return "—";
  }

  if (Array.isArray(item)) {
    return item.map(cell).join(", ");
  }

  if (item instanceof Object) {
    return Object.entries(item)
      .map(([key, v]) => `${key} ${cell(v)}`)
      .join(", ");
  }

  return String(item);
};

const record = (v: Payload): v is Record<string, Payload> =>
  v instanceof Object && !Array.isArray(v);

const list = (v: Payload): v is readonly Payload[] => Array.isArray(v);

// Name the columns once so a value stays attached to its period or category.
const grid = (data: Record<string, Payload>) => {
  const values = data.values ?? data.matrix;
  const labels = data.rows ?? data.teams;
  const names = data.columns ?? data.cols ?? labels;

  if (list(labels) && list(names) && list(values) && values.every(list)) {
    return {
      columns: ["Row", ...names.map(cell)],
      rows: values.map((row, i) => [cell(labels[i]), ...row.map(cell)]),
    };
  }

  const series = data.series ?? data.layers;
  const periods = data.periods ?? data.dates;

  if (list(series) && list(periods) && series.every(record)) {
    const rows = series.map((item) => {
      const readings = item.values ?? item.ranks;

      return list(readings)
        ? [cell(item.label ?? item.name), ...readings.map(cell)]
        : [];
    });

    if (rows.every((row) => row.length === periods.length + 1)) {
      return { columns: ["Series", ...periods.map(cell)], rows };
    }
  }
};

const records = (value: Payload) => {
  if (list(value) && value.every(record)) {
    const columns = [...new Set(value.flatMap((row) => Object.keys(row)))];

    return {
      columns,
      rows: value.map((row) => columns.map((key) => cell(row[key]))),
    };
  }

  if (record(value)) {
    const matrix = grid(value);

    if (matrix !== undefined) {
      return matrix;
    }

    return {
      columns: ["Field", "Value"],
      rows: Object.entries(value).map(([key, item]) => [key, cell(item)]),
    };
  }

  return {
    columns: ["Value"],
    rows: [value].flat().map((item) => [cell(item)]),
  };
};

export const SourceTable = ({
  caption,
  source,
  visible,
}: {
  caption: string;
  source: Record<string, Payload>;
  visible?: boolean;
}) => {
  const { data } = source;
  const matrix = grid(source);
  const tables: [string, Payload][] = [];

  if (matrix === undefined) {
    if (record(data) && list(data.nodes) && list(data.links)) {
      tables.push(["nodes", data.nodes], ["links", data.links]);
    } else if (data !== undefined) {
      tables.push(["data", data]);
    }

    for (const [field, items] of Object.entries(source)) {
      // Shade boundaries describe the key. They are not observations.
      if (
        field !== "data" &&
        field !== "thresholds" &&
        list(items) &&
        items.length > 0
      ) {
        tables.push([field, items]);
      }
    }
  }

  return (
    <div className={visible === true ? "overflow-x-auto" : undefined}>
      {matrix !== undefined && (
        <DataTable {...matrix} caption={caption} visible={visible} />
      )}
      {tables.map(([field, items]) => (
        <DataTable
          key={field}
          {...records(items)}
          caption={field === "data" ? caption : `${caption} · ${field}`}
          visible={visible}
        />
      ))}
    </div>
  );
};
