/**
 * The Vitals grid: nine small multiples of the Great Britain electricity
 * system, January 2023 to December 2024.
 *
 * Source: every series is a table in src/lib/data.ts (weekly demand, wind,
 * carbon intensity, imports and lowest frequency; monthly solar, gas share
 * and demand change; the wind year-on-year weeks). That file's header gives
 * each source URL (NESO historic demand, Elexon FUELHH, NESO Carbon Intensity
 * API, NESO System Frequency, Clean Power 2030 Action Plan) and the transform
 * of each series. Fetched 2026-10-15.
 *
 * Transform local to this file: solar is printed in GWh (its values stay in
 * TWh). The gas cell's plan line is the Action Plan's 5% and the frequency
 * cell's threshold is the 49.5 Hz statutory limit.
 */
import {
  FREQUENCY_LIMIT,
  GAS_PLAN_SHARE,
  MONTHS,
  carbonMean,
  demandChange,
  lowestFrequency,
  monthlyShare,
  monthlySolar,
  weeklyDemand,
  weeklyImports,
  weeklyWind,
  windYearOnYear,
} from "../../lib/data";
import type { Point } from "../../lib/data";
import { fmtGCO2, fmtGWh, fmtHz, fmtSignedPct } from "../../lib/format";

interface SparkCellBase {
  /** Heading over the cell. */
  title: string;
  /** Accessible name for the cell's chart. */
  label: string;
  domain: [number, number];
  format: (v: number) => string;
}

/**
 * Monthly bars. "bars" is a plain column per month, "diverging" hangs signed
 * values from the zero rule, "plan" engraves the part over `plan` in ink.
 */
export interface SparkBarCell extends SparkCellBase {
  kind: "bars" | "diverging" | "plan";
  values: (number | null)[];
  /** One per value, first of the month in UTC. */
  months: Date[];
  /** The cell's plan line, for kind "plan". */
  plan?: number;
}

/** A weekly (or daily) line. "step" draws a filled staircase. */
export interface SparkLineCell extends SparkCellBase {
  kind: "line" | "step";
  data: Point[];
  /** 1 = ink (default), 2 = grey. */
  tone?: 1 | 2;
  /** Shade under the line. */
  area?: boolean;
  /** A zero rule. */
  zero?: boolean;
  /** Paint the line red on the far side of this value. */
  threshold?: { value: number; alert: "above" | "below"; label?: string };
}

export type SparkCell = SparkBarCell | SparkLineCell;

/** The board's nine vitals, Jan 2023 – Dec 2024. */
export const sparkGridDemo: SparkCell[] = [
  {
    data: weeklyDemand,
    domain: [0, 6500],
    format: fmtGWh,
    kind: "line",
    label: "National demand a week",
    title: "Demand",
    tone: 2,
  },
  {
    data: weeklyWind,
    domain: [0, 3600],
    format: fmtGWh,
    kind: "line",
    label: "Wind generation a week",
    title: "Wind",
  },
  {
    domain: [0, 3],
    format: (v) => fmtGWh(v * 1000),
    kind: "bars",
    label: "Solar generation a month",
    months: MONTHS,
    title: "Solar",
    values: monthlySolar,
  },
  {
    domain: [0, 50],
    format: (v) => `${v.toFixed(0)}%`,
    kind: "plan",
    label: "Gas share of generation a month against the 2030 plan",
    months: MONTHS,
    plan: GAS_PLAN_SHARE,
    title: "Gas share",
    values: monthlyShare.gas,
  },
  {
    domain: [-15, 20],
    format: (v) => fmtSignedPct(v),
    kind: "diverging",
    label: "Mean daily demand, change on the month before",
    months: MONTHS,
    title: "Demand change",
    values: demandChange,
  },
  {
    data: windYearOnYear,
    domain: [-80, 170],
    format: (v) => fmtSignedPct(v),
    kind: "line",
    label: "Wind generation, change on the same week a year before",
    title: "Wind, 2024 on 2023",
    zero: true,
  },
  {
    area: true,
    data: carbonMean,
    domain: [0, 280],
    format: fmtGCO2,
    kind: "line",
    label: "Mean carbon intensity a week",
    title: "Carbon intensity",
  },
  {
    data: weeklyImports,
    domain: [-200, 1100],
    format: fmtGWh,
    kind: "line",
    label: "Net imports a week",
    title: "Imports",
    tone: 2,
    zero: true,
  },
  {
    data: lowestFrequency,
    domain: [49.2, 49.9],
    format: fmtHz,
    kind: "line",
    label: "Lowest system frequency a week",
    threshold: {
      alert: "below",
      label: `${FREQUENCY_LIMIT} Hz`,
      value: FREQUENCY_LIMIT,
    },
    title: "Lowest frequency",
  },
];
