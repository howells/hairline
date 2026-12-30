import {
  ChartSvg,
  Dot,
  HRule,
  Label,
  Plot,
  Pointer,
  Stem,
  Tick,
  VRule,
} from "@howells/hairline/kit";
import { scaleLinear } from "d3-scale";

import { weekday } from "../../src/schema/selection/calendar";
import { births, birthGroups, medians } from "./stories";

const { rows } = births;
const { events, regular, highest, lowest } = birthGroups;
const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const day = (iso: string) => date.format(new Date(iso));
const number = (value: number) => value.toLocaleString("en-GB");
const low = Math.min(...events.map((d) => d.value));

const desc = `The ${events.length} bank holidays had ${number(low)} to ${number(
  highest
)} births. Every other weekday had at least ${number(
  lowest
)}. The upright marks show other days grouped by weekday. Tall lines mark their medians.`;

const Table = () => (
  <div className="sr-only">
    <table>
      <caption>Live births in England and Wales, 2016</caption>
      <thead>
        <tr>
          {["Date", "Day", "Births", "Bank holiday"].map((s) => (
            <th scope="col" key={s}>
              {s}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((d) => (
          <tr key={d.date}>
            <th scope="row">{d.date}</th>
            <td>{labels[weekday(d.date)]}</td>
            <td>{number(d.value)}</td>
            <td>{d.event ? "Yes" : "No"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const layout = (width: number) => {
  const compact = width < 520;
  const top = compact ? 84 : 66;
  const pitch = compact ? 34 : 40;
  const y = (i: number) => top + pitch * i + (i >= 5 ? 10 : 0);
  const axis = y(6) + pitch / 2 + 5;
  const height = axis + 56;

  const x = scaleLinear()
    .domain([1300, 2250])
    .range([36, width - 6]);

  return { axis, compact, height, top, width, x, y };
};

type Layout = ReturnType<typeof layout>;

const stopsFor = ({ x, y }: Layout) => {
  const dots: { x: number; y: number }[] = [];

  return [...events, ...regular].map((d) => {
    const group = weekday(d.date);

    // Only separate colliding dots within the same row. X always remains the observed value.

    const offset = d.event
      ? [0, -11, 11].find((dy) =>
          dots.every(
            (p) => Math.hypot(x(d.value) - p.x, y(group) + dy - p.y) >= 10
          )
        )
      : 0;

    if (offset === undefined) {
      throw new Error("The holiday dots cannot be separated at this width.");
    }

    if (d.event) {
      dots.push({ x: x(d.value), y: y(group) + offset });
    }

    return {
      key: d.date,
      lead: `${labels[group]} ${day(d.date)}`,
      rows: [
        { name: d.event ? "Bank holiday" : "Births", value: number(d.value) },
      ],
      x: x(d.value),
      y: y(group) + offset,
    };
  });
};

const Guide = ({ compact, top, width, x, y }: Layout) => (
  <>
    <Dot size="sm" cx={5} cy={8} className="fill-ink" />
    <Label voice="label" middle x={15} y={8}>
      Bank holiday
    </Label>
    <Stem x={124} y0={1} y1={15} hero className="stroke-ink" />
    <Label voice="label" middle x={132} y={8}>
      Median of other days
    </Label>
    {[highest, lowest].map((v, i) => (
      <g key={v}>
        <VRule
          x={x(v)}
          y0={top - 13}
          y1={y(4) + 14}
          kind="plain"
          className="stroke-l3"
          strokeDasharray="1 3"
        />
        <Label
          voice="value"
          x={compact ? [0, width - 2][i] : x(v) + (i === 0 ? -4 : 4)}
          y={compact ? 35 + i * 16 : 34}
          anchor={compact === (i === 0) ? "start" : "end"}
        >
          {i === 0 ? "Highest holiday " : "Lowest other weekday "}
          {number(v)}
        </Label>
      </g>
    ))}
    {labels.map((name, i) => (
      <g key={name}>
        <Label voice="label" x={0} y={y(i)} middle>
          {name}
        </Label>
        <HRule kind="grid" x0={36} x1={width - 6} y={y(i)} />
      </g>
    ))}
  </>
);

export const Births = ({ width }: { width: number }) => {
  const frame = layout(width);
  const { axis, compact, height, x, y } = frame;
  const stops = stopsFor(frame);

  return (
    <Plot animate="off" width={width} table={<Table />}>
      {() => (
        <Pointer
          axis="xy"
          width={width}
          height={height}
          stops={stops}
          reach={21}
        >
          {({ svg, active }) => (
            <ChartSvg
              {...svg}
              width={width}
              height={height}
              label="Live births by weekday in England and Wales in 2016"
              desc={desc}
            >
              <Guide {...frame} />
              {regular.map((d) => (
                <Stem
                  key={d.date}
                  data-date={d.date}
                  x={x(d.value)}
                  y0={y(weekday(d.date)) - 7}
                  y1={y(weekday(d.date)) + 7}
                  className="stroke-l4"
                />
              ))}
              {medians.map((m, i) =>
                m === undefined ? null : (
                  <Stem
                    key={labels[i]}
                    hero
                    data-median={labels[i]}
                    x={x(m)}
                    y0={y(i) - 11}
                    y1={y(i) + 11}
                    className="stroke-ink"
                  />
                )
              )}
              {events.map((d, i) => (
                <g key={d.date}>
                  <Dot
                    size="md"
                    cx={stops[i].x}
                    cy={stops[i].y}
                    className="fill-ink"
                    data-date={d.date}
                  />
                  {d.value === low || d.value === highest ? (
                    <Label
                      voice="label"
                      anchor={d.value === highest ? "end" : "start"}
                      x={
                        compact && d.value === low
                          ? 29
                          : stops[i].x + (d.value === highest ? -8 : 8)
                      }
                      y={stops[i].y - (compact && d.value === low ? 17 : 12)}
                    >
                      {day(d.date)} · {number(d.value)}
                    </Label>
                  ) : null}
                </g>
              ))}
              <HRule x0={36} x1={width - 6} y={axis} />
              {[1400, 1600, 1800, 2000, 2200].map((t) => (
                <g key={t}>
                  <Tick x={x(t)} y={axis} />
                  <Label voice="axis" anchor="middle" x={x(t)} y={axis + 21}>
                    {number(t)}
                  </Label>
                </g>
              ))}
              <Label voice="label" x={36} y={axis + 45}>
                {births.unit}
              </Label>
              {active === null ? null : (
                <Dot
                  className="fill-hero"
                  size="lg"
                  cx={active.x}
                  cy={active.y}
                />
              )}
            </ChartSvg>
          )}
        </Pointer>
      )}
    </Plot>
  );
};
