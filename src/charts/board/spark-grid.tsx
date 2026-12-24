import { bisectCenter } from "d3-array";
import { useState } from "react";

import { fmtDay, fmtMonth } from "../../lib/format";
import type { FacetPanel } from "../facet-layout";
import { Facets } from "../facets";
import type { Sync } from "../hooks";
import { CAPTION } from "../roles";
import { MonthlyBars } from "./monthly-bars";
import type { SparkBarCell, SparkCell, SparkLineCell } from "./spark-grid.data";
import { TimeLines } from "./time-lines";

interface SparkGridProps {
  /** The small multiples, read left to right. */
  cells: SparkCell[];
  /** The accessible name of the set. */
  label: string;
  /** Plot height of every cell, px. */
  height?: number;
}

const isLineCell = (cell: SparkCell): cell is SparkLineCell =>
  cell.kind === "line" || cell.kind === "step";

interface CellProps {
  height: number;
  sync: Sync;
}

const BarCell = (props: CellProps & { cell: SparkBarCell }) => {
  const { cell } = props;

  return (
    <MonthlyBars
      height={props.height}
      sync={props.sync}
      compact
      label={cell.label}
      months={cell.months}
      stacks={[{ tone: "s1", values: cell.values }]}
      rest={cell.values.length - 1}
      plan={
        cell.kind === "plan" && cell.plan !== undefined
          ? { value: cell.plan }
          : undefined
      }
      diverging={cell.kind === "diverging"}
      y={{ domain: cell.domain }}
      format={cell.format}
    />
  );
};

const LineCell = (props: CellProps & { cell: SparkLineCell }) => {
  const { cell } = props;

  return (
    <TimeLines
      height={props.height}
      sync={props.sync}
      compact
      label={cell.label}
      series={[{ data: cell.data, format: cell.format, tone: cell.tone ?? 1 }]}
      rest={cell.data.length - 1}
      cursorAtRest={false}
      fill={cell.area === true ? "area" : undefined}
      step={cell.kind === "step"}
      threshold={cell.threshold}
      zero={cell.zero}
      y={{ domain: cell.domain }}
    />
  );
};

const datesOf = (cell: SparkCell) =>
  isLineCell(cell) ? cell.data.map((p) => p.date) : cell.months;

/** The value at the shared cursor, or the last one; "None" where withheld. */
const readingOf = (cell: SparkCell, time: number | null) => {
  const times = datesOf(cell).map((d) => d.getTime());
  const i = time === null ? times.length - 1 : bisectCenter(times, time);
  const value = isLineCell(cell) ? cell.data[i].value : cell.values[i];

  return value === null || value === undefined ? "None" : cell.format(value);
};

const panelOf = (cell: SparkCell, time: number | null): FacetPanel => ({
  domain: cell.domain,
  key: `${cell.kind}-${cell.label}`,
  name: cell.title,
  value: readingOf(cell, time),
});

/** The period every panel spans, and the date their readings are taken at. */
const Dates = (props: { cells: SparkCell[]; time: number | null }) => {
  const times = props.cells.flatMap((c) => datesOf(c).map((d) => d.getTime()));
  const last = Math.max(...times);

  return (
    <div className={`${CAPTION} mb-4 flex justify-between gap-4 tabular-nums`}>
      <span>
        {`${fmtMonth(new Date(Math.min(...times)))} – ${fmtMonth(new Date(last))}`}
      </span>
      <span className="text-ink font-semibold">
        {fmtDay(new Date(props.time ?? last))}
      </span>
    </div>
  );
};

/**
 * Small multiples sharing one cursor, under the period they span and the date
 * of their readings. They measure different things in different units, so
 * each is on its own scale and the facets say so.
 */
export const SparkGrid = (props: SparkGridProps) => {
  const [time, setTime] = useState<number | null>(null);
  const sync: Sync = { setTime, time };
  const height = props.height ?? 76;
  const { cells } = props;

  return (
    <div>
      <Dates cells={cells} time={time} />
      <Facets
        hero={null}
        label={props.label}
        minWidth={160}
        panels={cells.map((cell) => panelOf(cell, time))}
        scale="free"
      >
        {({ index }) => {
          const cell = cells[index];

          return isLineCell(cell) ? (
            <LineCell cell={cell} height={height} sync={sync} />
          ) : (
            <BarCell cell={cell} height={height} sync={sync} />
          );
        }}
      </Facets>
    </div>
  );
};
