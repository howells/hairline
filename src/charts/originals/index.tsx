import type { GalleryEntry } from "../../gallery/types";
import { fmtDegC, fmtInt } from "../../lib/format";
import { DailyUsers } from "./daily-users";
import { dailyUsers } from "./daily-users.data";
import { FeatureRank } from "./feature-rank";
import { QUARTERS, featureUse } from "./feature-rank.data";
import { fmtPercent } from "./format";
import { ResponseTime } from "./response-time";
import { responseTimes } from "./response-time.data";
import { RevenueByPlan } from "./revenue-by-plan";
import { planRevenue } from "./revenue-by-plan.data";

/** Value rules at whole degrees need no decimal ("30 °C"). */
const fmtWholeDegC = (v: number) => fmtDegC(v).replace(".0 °C", " °C");

/** A price in pounds and pence ("£4.77"). */
const fmtPounds = (v: number) => `£${v.toFixed(2)}`;

/** Charts of our own, designed in the Hairline grammar rather than rebuilt from a reference. */
export const entries: GalleryEntry[] = [
  {
    family: "originals",
    id: "O1",
    name: "Summer of 1976",
    render: () => (
      <DailyUsers
        data={dailyUsers}
        format={fmtDegC}
        formatTick={fmtWholeDegC}
        title="Daily maximum temperature in Central England, June to August 1976"
      />
    ),
  },
  {
    family: "originals",
    id: "O2",
    name: "Everyday prices",
    render: () => (
      <RevenueByPlan
        data={planRevenue}
        format={fmtPounds}
        periods={["2014", "2024"]}
        title="Average shop prices in 2024 as shares of the four, with the rise on 2014"
      />
    ),
  },
  {
    family: "originals",
    id: "O3",
    name: "Arable crops",
    render: () => (
      <FeatureRank
        data={featureUse}
        format={(v) => `${fmtInt(v)}k`}
        periods={QUARTERS}
        title="Arable crops ranked by area in the United Kingdom"
        unit="Hectares"
      />
    ),
  },
  {
    family: "originals",
    id: "O4",
    name: "Vote share",
    render: () => (
      <ResponseTime
        data={responseTimes}
        domain={[0, 60]}
        format={fmtPercent}
        noun="Seats"
        title="Vote share by constituency at the 2024 general election, by party"
      />
    ),
  },
];
