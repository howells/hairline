import { TickRows } from "@howells/hairline";
import { drawers } from "@howells/hairline/draw";
import { resolveFormat } from "@howells/hairline/schema";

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

/** The edition's chart at one size, still, in Pink. */
export const Chart = (props: ChartProps) => (
  <div className="hl-root" data-palette="pink">
    {draw(props)}
  </div>
);
