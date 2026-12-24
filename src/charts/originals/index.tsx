import type { GalleryEntry } from "../../gallery/types";
import { DailyUsers } from "./daily-users";
import { dailyUsers } from "./daily-users.data";
import { FeatureRank } from "./feature-rank";
import { featureUse } from "./feature-rank.data";
import { ResponseTime } from "./response-time";
import { responseTimes } from "./response-time.data";
import { RevenueByPlan } from "./revenue-by-plan";
import { planRevenue } from "./revenue-by-plan.data";

/** Charts of our own, designed in the Hairline grammar rather than rebuilt from a reference. */
export const entries: GalleryEntry[] = [
  {
    family: "originals",
    id: "O1",
    name: "Summer of 1976",
    render: () => <DailyUsers data={dailyUsers} />,
  },
  {
    family: "originals",
    id: "O2",
    name: "Everyday prices",
    render: () => <RevenueByPlan data={planRevenue} />,
  },
  {
    family: "originals",
    id: "O3",
    name: "Arable crops",
    render: () => <FeatureRank data={featureUse} />,
  },
  {
    family: "originals",
    id: "O4",
    name: "Vote share",
    render: () => <ResponseTime data={responseTimes} />,
  },
];
