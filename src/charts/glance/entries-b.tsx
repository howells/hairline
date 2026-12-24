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

/** Gallery entries owned by agent glance-b (G13–G22), in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    family: "glance",
    id: "G13",
    name: "Free time",
    render: () => <BigSlice data={bigSliceDemo} intensityLabel="a day" />,
  },
  {
    family: "glance",
    id: "G14",
    name: "Up the Hudson",
    render: () => <SingleAxis data={singleAxisDemo} highlight={5} />,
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
    render: () => <BarRace data={barRaceDemo} />,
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
    render: () => <DrawIn data={drawInDemo} />,
  },
  {
    family: "glance",
    id: "G19",
    name: "Tenor weights",
    render: () => <Violin data={violinDemo} lowIsBest={false} />,
  },
  {
    family: "glance",
    id: "G20",
    name: "Kit by income",
    render: () => (
      <MatrixHeatGlance data={matrixHeatGlanceDemo} highlight={[0, 2]} />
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
    render: () => <AggregateSankey data={aggregateSankeyDemo} />,
  },
];
