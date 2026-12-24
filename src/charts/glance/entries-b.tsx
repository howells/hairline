import type { GalleryEntry } from "../../gallery/types";
import { AggregateSankey } from "./aggregate-sankey";
import { aggregateSankeyDemo } from "./aggregate-sankey.data";
import { BarRace } from "./bar-race";
import { barRaceDemo } from "./bar-race.data";
import { BigSlice } from "./big-slice";
import { bigSliceDemo } from "./big-slice.data";
import { DrawIn } from "./draw-in";
import { drawInDemo } from "./draw-in.data";
import { DynamicStream } from "./dynamic-stream";
import { dynamicStreamDemo } from "./dynamic-stream.data";
import { JitterStrip } from "./jitter-strip";
import { jitterStripDemo } from "./jitter-strip.data";
import { MatrixHeatGlance } from "./matrix-heat-glance";
import { matrixHeatGlanceDemo } from "./matrix-heat-glance.data";
import { RankStrip } from "./rank-strip";
import { rankStripDemo } from "./rank-strip.data";
import { SingleAxis } from "./single-axis";
import { singleAxisDemo } from "./single-axis.data";
import { Violin } from "./violin";
import { violinDemo } from "./violin.data";

/** Days after 21 March as a date: 0 is 21 March, 11 is 1 April. */
const easterDate = (v: number) => {
  const day = 21 + Math.round(v);

  return day <= 31 ? `${day} Mar` : `${day - 31} Apr`;
};

const hours = Array.from(
  { length: 24 },
  (_, h) => `${String(h).padStart(2, "0")}:00`
);

/** Minutes as hours and minutes ("5h 35m"). */
const minutes = (v: number) => {
  const total = Math.round(v);

  return total < 60
    ? `${total}m`
    : `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, "0")}m`;
};

/** Gallery entries owned by agent glance-b (G13–G22), in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    family: "glance",
    id: "G13",
    name: "Free time",
    render: () => (
      <BigSlice
        data={bigSliceDemo}
        format={minutes}
        intensityLabel="a day"
        noun="adults"
        ringFormat={(v) => `${v / 60}h`}
        rings={[240, 360]}
      />
    ),
  },
  {
    family: "glance",
    id: "G14",
    name: "Up the Hudson",
    render: () => (
      <SingleAxis
        columns={hours}
        data={singleAxisDemo}
        highlight={5}
        title={`Predicted tide height by hour at ${singleAxisDemo.length} stations up the Hudson, in metres`}
        unit="m"
        zone="EST"
      />
    ),
  },
  {
    family: "glance",
    id: "G15",
    name: "Easter dates",
    render: () => (
      <JitterStrip data={jitterStripDemo} format={easterDate} unit="year" />
    ),
  },
  {
    family: "glance",
    id: "G16",
    name: "Busiest stations",
    render: () => (
      <BarRace data={barRaceDemo} format={(v) => `${Math.round(v)}m`} />
    ),
  },
  {
    family: "glance",
    id: "G17",
    name: "Rolling swell",
    render: () => <DynamicStream feed={dynamicStreamDemo} />,
  },
  {
    family: "glance",
    id: "G18",
    name: "Premier League goals",
    render: () => (
      <DrawIn
        data={drawInDemo}
        format={(v) => `${Math.round(v).toLocaleString("en-GB")} goals`}
      />
    ),
  },
  {
    family: "glance",
    id: "G19",
    name: "Tenor weights",
    render: () => (
      <Violin data={violinDemo} lowIsBest={false} noun="towers" unit="cwt" />
    ),
  },
  {
    family: "glance",
    id: "G20",
    name: "Kit by income",
    render: () => (
      <MatrixHeatGlance
        data={matrixHeatGlanceDemo}
        domain={[0, 100]}
        highlight={[0, 2]}
        keyUnit="%"
        unit="% of households"
      />
    ),
  },
  {
    family: "glance",
    id: "G21",
    name: "Nobel countries",
    render: () => <RankStrip data={rankStripDemo} />,
  },
  {
    family: "glance",
    id: "G22",
    name: "Free vote",
    render: () => <AggregateSankey data={aggregateSankeyDemo} unit="MPs" />,
  },
];
