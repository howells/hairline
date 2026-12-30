import { TickRows } from "../../src/charts/basics/tick-rows";
import { PrintWidth } from "../../src/charts/print";
import { drawers } from "../../src/draw";
import { isDrawing } from "../../src/edition";
import { Paper } from "../../src/edition/paper";
import { sheetSchema } from "../../src/edition/payload";
import { resolveFormat } from "../../src/schema";
import { tickRowsSchema } from "./newsroom/chart";
import type { Story } from "./story";

interface ChartProps {
  chart: Story["chart"];
  height: number;
  /** Keeps ids apart when a page draws the chart twice. */
  id: string;
  width: number;
}

const draw = ({ chart, height, id, width }: ChartProps) => {
  if (isDrawing(chart.kind)) {
    return (
      <Paper
        drawing={chart.kind}
        height={height}
        id={id}
        sheet={sheetSchema.parse(chart.payload)}
        width={width}
      />
    );
  }

  if (chart.kind !== "tick-rows") {
    return drawers[chart.kind](chart.payload, {
      animate: "off",
      fit: true,
      height,
      idPrefix: id,
      width,
    });
  }

  const { data, emphasis, format, unit, unitNote } = tickRowsSchema.parse(
    chart.payload
  );

  return (
    <TickRows
      data={data}
      fit
      format={resolveFormat(format)}
      height={height}
      highlight={data.findIndex(({ label }) => label === emphasis)}
      unit={unit}
      unitNote={unitNote}
      width={width}
    />
  );
};

// Keep a margin for end labels and rotated type that overhang the plot.
const margin = new Set([
  "B1",
  "B3",
  "B4",
  "D8",
  "G8",
  "G9",
  "G16",
  "G19",
  "L1",
  "L14",
  "L19",
  "M2",
  "O5",
  "O11",
  "range-dots",
]);

/** One still image at the requested size. */
export const Chart = (props: ChartProps) => {
  const pad = margin.has(props.chart.kind) ? 12 : 0;

  const width = props.width - 2 * pad;

  return (
    <div className="hl-root" data-palette="pink" style={{ padding: pad }}>
      <PrintWidth.Provider value={width}>
        {draw({ ...props, width })}
      </PrintWidth.Provider>
    </div>
  );
};
