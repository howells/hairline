import { AreaDifference } from "../charts/forms/area-difference";
import { ArrowPlot } from "../charts/forms/arrow-plot";
import { BrushedOverview } from "../charts/forms/brushed-overview";
import { Bullet } from "../charts/forms/bullet";
import { ChordRing } from "../charts/forms/chord-ring";
import { CirclePack } from "../charts/forms/circle-pack";
import { HatchedStack } from "../charts/forms/hatched-stack";
import { Pyramid } from "../charts/forms/pyramid";
import { RadialYear } from "../charts/forms/radial-year";
import { DailyUsers } from "../charts/originals/daily-users";
import { FeatureRank } from "../charts/originals/feature-rank";
import { ResponseTime } from "../charts/originals/response-time";
import { RevenueByPlan } from "../charts/originals/revenue-by-plan";
import type { formsSchemas } from "../schema/catalogue/forms";
import { resolveFormat } from "../schema/format";
import type { FormatDescriptor } from "../schema/format";
import type { Renderers } from "./types";

const dated = (rows: { date: string; value: number }[]) =>
  rows.map((d) => ({ ...d, date: new Date(d.date) }));

const formats = (p: {
  format?: FormatDescriptor;
  formatTick?: FormatDescriptor;
}) => ({
  format: resolveFormat(p.format),
  formatTick: resolveFormat(p.formatTick ?? p.format),
});

export const formsCharts = {
  "daily-users": (p) => (
    <DailyUsers {...p} {...formats(p)} data={dated(p.data)} />
  ),
  "revenue-by-plan": (p) => (
    <RevenueByPlan {...p} format={resolveFormat(p.format)} />
  ),
  "feature-rank": (p) => (
    <FeatureRank {...p} format={resolveFormat(p.format)} />
  ),
  "response-time": (p) => (
    <ResponseTime {...p} format={resolveFormat(p.format)} />
  ),
  "area-difference": (p) => (
    <AreaDifference
      {...p}
      {...formats(p)}
      data={p.data.map((d) => ({ ...d, week: new Date(d.week) }))}
    />
  ),
  "chord-ring": (p) => <ChordRing {...p} format={resolveFormat(p.format)} />,
  "radial-year": (p) => (
    <RadialYear {...p} {...formats(p)} data={dated(p.data)} />
  ),
  "brushed-overview": (p) => (
    <BrushedOverview {...p} {...formats(p)} data={dated(p.data)} />
  ),
  "circle-pack": (p) => <CirclePack {...p} format={resolveFormat(p.format)} />,
  "hatched-stack": (p) => <HatchedStack {...p} />,
  "arrow-plot": (p) => <ArrowPlot {...p} format={resolveFormat(p.format)} />,
  bullet: (p) => <Bullet {...p} format={resolveFormat(p.format)} />,
  pyramid: (p) => <Pyramid {...p} format={resolveFormat(p.format)} />,
} satisfies Renderers<typeof formsSchemas>;
