import { Candlestick } from "../charts/basics/candlestick";
import { DotHeat } from "../charts/basics/dot-heat";
import { HairlineArea } from "../charts/basics/hairline-area";
import { NestedTreemap } from "../charts/basics/nested-treemap";
import { PairedRungs } from "../charts/basics/paired-rungs";
import { RungBars } from "../charts/basics/rung-bars";
import { RungHistogram } from "../charts/basics/rung-histogram";
import { RungWaterfall } from "../charts/basics/rung-waterfall";
import { StackedRungs } from "../charts/basics/stacked-rungs";
import { StreamRibbon } from "../charts/basics/stream-ribbon";
import { TickBox } from "../charts/basics/tick-box";
import { TickDonut } from "../charts/basics/tick-donut";
import { TickGauge } from "../charts/basics/tick-gauge";
import { TickRows } from "../charts/basics/tick-rows";
import { Facets } from "../charts/facets";
import type { basicsSchemas } from "../schema/catalogue/basics";
import { resolveFormat } from "../schema/format";
import type { Renderers } from "./types";

export const basicsCharts = {
  "tick-donut": (p) => <TickDonut {...p} format={resolveFormat(p.format)} />,
  "tick-rows": (p) => <TickRows {...p} format={resolveFormat(p.format)} />,
  "paired-rungs": (p) => (
    <PairedRungs {...p} format={resolveFormat(p.format)} />
  ),
  "stacked-rungs": (p) => (
    <StackedRungs {...p} format={resolveFormat(p.format)} />
  ),
  "rung-waterfall": (p) => (
    <RungWaterfall {...p} format={resolveFormat(p.format)} />
  ),
  "dot-heat": (p) => <DotHeat {...p} format={resolveFormat(p.format)} />,
  "tick-gauge": (p) => <TickGauge {...p} format={resolveFormat(p.format)} />,
  "nested-treemap": (p) => (
    <NestedTreemap {...p} format={resolveFormat(p.format)} />
  ),
  "rung-histogram": (p) => (
    <RungHistogram
      {...p}
      format={resolveFormat(p.format)}
      formatX={resolveFormat(p.formatX ?? p.format)}
    />
  ),
  "tick-box": (p) => <TickBox {...p} format={resolveFormat(p.format)} />,
  "stream-ribbon": (p) => (
    <StreamRibbon
      {...p}
      format={resolveFormat(p.format)}
      data={{ ...p.data, dates: p.data.dates.map((d) => new Date(d)) }}
    />
  ),
  candlestick: (p) => (
    <Candlestick
      {...p}
      format={resolveFormat(p.format)}
      formatPrice={resolveFormat(p.formatPrice ?? p.format)}
      data={p.data.map((d) => ({ ...d, date: new Date(d.date) }))}
    />
  ),
  facets: (p) => {
    const area = p.mark === "area";
    const format = resolveFormat(p.format);

    return (
      <Facets
        axis={area}
        label={p.title ?? "Small multiples"}
        hero={p.hero}
        inset={area ? 8 : 16}
        minWidth={200}
        panels={p.data.map(({ name, values }) => {
          const last = values.at(-1);

          return {
            name,
            key: name,
            domain: [0, Math.max(...values.map((v) => v ?? 0))],
            value: last === null || last === undefined ? "—" : format(last),
          };
        })}
      >
        {({ axis, domain, hero, index, panel, width }) => {
          const props = {
            width,
            format,
            height: p.height ?? 230,
            title: panel.name,
            table: p.table,
            emphasis: hero ? undefined : null,
          };

          const { values } = p.data[index];

          return area ? (
            <HairlineArea
              {...props}
              data={p.labels.map((date, i) => ({ date, value: values[i] }))}
              domain={domain}
              valueAxis={axis}
            />
          ) : (
            <RungBars
              {...props}
              data={p.labels.map((label, i) => ({ label, value: values[i] }))}
              max={domain[1]}
              unit={p.unit}
            />
          );
        }}
      </Facets>
    );
  },
} satisfies Renderers<typeof basicsSchemas>;
