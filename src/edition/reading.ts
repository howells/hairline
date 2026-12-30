// The values a reader would normally get from playback or the pointer.
// Keep these in the picture and send the same evidence to the editor.
import { group, median } from "d3-array";
import { z } from "zod";

import { openingSpan } from "../charts/forms/brush-math";
import { resolveFormat } from "../schema/format";
import type { Drawing } from "./index";
import { descriptor } from "./payload";
import type { Sheet } from "./payload";
import type { Row } from "./recipe";

export const printedRows = (id: Drawing, rows: Row[]) => {
  if (id === "O8") {
    // Outside the open detail, the strip only shows the rolling mean.
    const { a, b } = openingSpan(rows.map((r) => z.number().parse(r.value)));

    return rows.slice(a, b + 1);
  }

  if (id !== "G16") {
    return rows;
  }

  // BarRace opens on the final period. A change in rank is invisible here.
  const period = [...new Set(rows.map((r) => r.column))].at(-1);

  return rows.filter((r) => r.column === period);
};

const dates = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

const day = (value: Row[string]) =>
  dates.format(new Date(z.iso.date().parse(value)));

const medians = (rows: Row[], format: (value: number) => string) => {
  const series = group(rows, (r) => r.label);

  return [...series]
    .map(([label, points]) => {
      const middle = median(points, (r) => z.number().parse(r.value));

      return `${label} ${format(z.number().parse(middle))}`;
    })
    .join(" · ");
};

const sizeKey = (
  id: Drawing,
  rows: Row[],
  format: (value: number) => string
) => {
  if (
    !["D17", "G22", "G6", "O6", "G14", "F10", "F16", "O9", "L9"].includes(id)
  ) {
    return null;
  }

  const measures = rows.map((r) => z.number().parse(r.value));
  const high = Math.max(...measures);
  const peak = rows[measures.indexOf(high)];
  const value = format(high);
  const tied = measures.filter((v) => v === high).length;

  if (tied > 1 && id !== "D17") {
    return `Maximum ${value} · ${tied} tied`;
  }

  if (id === "D17") {
    return `Five steps of ${format(high / 5)} · Peak ${peak.row} at ${String(peak.column).padStart(2, "0")}:00, ${value}`;
  }

  if (id === "G22") {
    return `Largest flow · ${peak.source} to ${peak.target}, ${value}`;
  }

  if (id === "G6" || id === "O6") {
    return `Largest link · ${peak.source} and ${peak.target}, ${value}`;
  }

  if (id === "G14" || id === "F10") {
    return `${format(Math.min(...measures.filter((n) => n > 0)))}–${value} · Largest at ${peak.row}, ${peak.column}`;
  }

  if (id === "F16") {
    return `Widest band · ${peak.series}, ${value} on ${day(peak.date)}`;
  }

  if (id === "O9") {
    return `Largest · ${peak.label}, ${peak.group}, ${value}`;
  }

  return `Largest · ${peak.category}, ${peak.year}, ${value} (${format(z.number().parse(peak.core))} at centre)`;
};

export const printKey = (
  id: Drawing,
  { observations: rows, options }: Sheet
) => {
  const format = resolveFormat(descriptor(options.format));

  if (id === "G16") {
    return String(printedRows(id, rows)[0].column);
  }

  if (id === "G12" || id === "G17") {
    return `${day(rows[0].date)} – ${day(rows.at(-1)?.date ?? null)}`;
  }

  if (id === "O1") {
    return "Daily stems · The seven-day mean stays flat at each end to use a full week";
  }

  if (id === "O8") {
    return "Daily stems around the peak · Line and overview show seven-day means";
  }

  if (id === "G15") {
    return `Medians · ${medians(rows, format)}`;
  }

  if (id === "L10") {
    return `Reach up to ${format(Math.max(...rows.map((r) => z.number().parse(r.size))))} · Width shows duration`;
  }

  return sizeKey(id, rows, format);
};
