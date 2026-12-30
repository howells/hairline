import {
  Bar,
  ChartSvg,
  HRule,
  Label,
  Plot,
  Pointer,
  Tick,
} from "@howells/hairline/kit";
import { scaleLinear } from "d3-scale";

import { season } from "../../src/schema/selection/calendar";
import { summers } from "./stories";

const { series, threshold } = summers;
const panels = series.map((rows) => season(rows, threshold));

const calendar = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const day = (iso: string) => calendar.format(new Date(iso));
const peak = Math.max(...series.flat().map((d) => d.value));

const desc = panels
  .map(
    (p) =>
      `${p.year} had ${p.total} days at or above ${threshold} °C. Longest run ${
        p.longest
      } days. Peak ${p.readings[p.peak].value} °C.`
  )
  .join(" ");

const Table = () => (
  <div className="sr-only">
    <table>
      <caption>Central England daily maximum temperature in °C</caption>
      <thead>
        <tr>
          <th scope="col">Date</th>
          {panels.map((p) => (
            <th key={p.year} scope="col">
              {p.year}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {series[0].map((r, i) => (
          <tr key={r.date}>
            <th scope="row">{day(r.date)}</th>
            {panels.map((p) => (
              <td key={p.year}>{p.readings[i].value.toFixed(1)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const frameFor = (width: number) => {
  const compact = width < 520;
  const panelHeight = compact ? 124 : 150;
  const pitch = panelHeight + 59;
  const height = 2 * pitch + 12;
  const left = 37;
  const step = Math.floor((width - left - 1) / series[0].length);
  const w = compact ? 2 : 6;

  const x = (i: number) =>
    left + ((width - left) * (i + 0.5)) / series[0].length;

  const y = (n: number) =>
    scaleLinear()
      .domain([10, 38])
      .range([n * pitch + 31 + panelHeight, n * pitch + 31]);

  return { compact, height, left, pitch, step, w, width, x, y };
};

interface PanelProps {
  frame: ReturnType<typeof frameFor>;
  n: number;
  p: (typeof panels)[number];
}

const Observations = ({ frame, n, p }: PanelProps) => {
  const { w, x, y } = frame;
  const scale = y(n);
  const base = scale(threshold);

  return p.readings.map((d, i) => {
    const inRun = i >= p.start && i < p.start + p.longest;

    const regular = inRun ? "fill-ink" : "fill-l3";
    const tone = d.value === peak ? "fill-alert" : regular;

    const top = scale(d.value);

    if (d.value < threshold) {
      return (
        <rect
          key={d.date}
          className="fill-l4"
          x={x(i) - 1}
          y={top - 1}
          width={2}
          height={2}
          data-date={d.date}
        />
      );
    }

    if (d.value === threshold) {
      return (
        <rect
          key={d.date}
          className="fill-l3"
          x={x(i) - w / 2}
          y={top - 1}
          width={w}
          height={2}
          data-date={d.date}
        />
      );
    }

    return (
      <Bar
        key={d.date}
        className={tone}
        x={x(i) - w / 2}
        y={top}
        h={base - top}
        w={w}
        dir="up"
        data-date={d.date}
      />
    );
  });
};

const Panel = ({ frame, n, p }: PanelProps) => {
  const { compact, left, pitch, step, width, x, y } = frame;
  const scale = y(n);

  const runY = scale(10) + 9;

  const from = x(p.start) - step / 2;

  const to = x(p.start + p.longest - 1) + step / 2;

  const max = p.readings[p.peak];

  const dates = `${day(p.readings[p.start].date)}–${day(
    p.readings[p.start + p.longest - 1].date
  )}`;

  const label = compact
    ? `${p.longest} in a row`
    : `${p.longest} days in a row, ${dates}`;

  const start = p.start < series[0].length / 2;

  return (
    <g data-summer={p.year}>
      <Label voice="value" x={0} y={n * pitch + 14}>
        {p.year} · {p.total} days {compact ? "≥" : "at or above"} {threshold} °C
      </Label>
      <Label voice="label" x={width - 1} y={n * pitch + 14} anchor="end">
        {max.value} °C · {day(max.date)}
      </Label>
      {[15, threshold, 35].map((t) => (
        <g key={t}>
          <HRule
            x0={left}
            x1={width}
            kind={t === threshold ? "plain" : "grid"}
            className={t === threshold ? "stroke-ink" : undefined}
            y={scale(t)}
          />
          <Label voice="axis" x={left - 6} y={scale(t)} middle anchor="end">
            {t}
            {t === threshold ? " °C" : ""}
          </Label>
        </g>
      ))}
      <Observations frame={frame} n={n} p={p} />
      <HRule
        x0={from}
        x1={to}
        y={runY}
        kind="plain"
        className="stroke-ink"
        data-bracket={p.year}
      />
      <Tick x={from} y={runY} rise />
      <Tick x={to} y={runY} rise />
      <Label
        voice="value"
        middle
        x={start ? to + 7 : from - 7}
        anchor={start ? "start" : "end"}
        y={runY}
      >
        {label}
      </Label>
    </g>
  );
};

export const Summer = ({ width }: { width: number }) => {
  const frame = frameFor(width);
  const { height, x, y } = frame;

  const stops = series[0].map((d, i) => ({
    bare: true,
    key: d.date,
    lead: day(d.date),
    rows: panels.map((p) => ({
      name: p.year,
      value: `${p.readings[i].value.toFixed(1)} °C`,
    })),
    x: x(i),
    y: y(0)(d.value),
  }));

  return (
    <Plot animate="off" width={width} table={<Table />}>
      {() => (
        <Pointer
          axis="x"
          width={width}
          height={height}
          stops={stops}
          crosshair={{ bottom: height - 27, top: 24 }}
        >
          {({ svg, marks }) => (
            <ChartSvg
              {...svg}
              width={width}
              height={height}
              label="Daily highs in Central England, June to August"
              desc={desc}
            >
              {panels.map((p, n) => (
                <Panel frame={frame} n={n} p={p} key={p.year} />
              ))}
              {["Jun", "Jul", "Aug"].map((m, i) => (
                <Label
                  key={m}
                  voice="axis"
                  x={x([0, 30, 61][i])}
                  y={height - 4}
                >
                  {m}
                </Label>
              ))}
              {marks}
            </ChartSvg>
          )}
        </Pointer>
      )}
    </Plot>
  );
};
