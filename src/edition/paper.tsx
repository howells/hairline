import { DataTable } from "../charts/data-table";
import { IdScope } from "../charts/hooks";
import type { Drawing } from "./index";
import { onPaper } from "./payload";
import type { Sheet } from "./payload";
import { printKey, printedRows } from "./reading";

// The unit line and data table belong to the entire figure, including when
// one observation contributes to several marks or panels.
export const Paper = (props: {
  drawing: Drawing;
  height: number;
  id: string;
  sheet: Sheet;
  width: number;
}) => {
  const { drawing, id, sheet } = props;
  const { observations, options } = sheet;
  const key = printKey(drawing, sheet);
  const columns = Object.keys(observations[0]);

  // Include the source of the smoothed overview as well as the detail.
  const table =
    drawing === "O8" ? observations : printedRows(drawing, observations);

  return (
    <IdScope prefix={id}>
      <div
        data-print={drawing}
        className={drawing.startsWith("D") ? "surface-board" : undefined}
      >
        <div
          data-unit=""
          className="text-tick text-muted"
          style={{ marginBottom: 12 }}
        >
          {options.unitNote}
          {key === null ? null : <div data-key="">{key}</div>}
        </div>
        {onPaper(drawing, sheet, props)}
        <DataTable
          caption={options.unitNote}
          columns={columns}
          rows={table.map((row) =>
            columns.map((column) => String(row[column] ?? "No reading"))
          )}
        />
      </div>
    </IdScope>
  );
};
