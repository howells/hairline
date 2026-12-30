import { ArcMatrix } from "../charts/lupi/arc-matrix";
import { BallotTally } from "../charts/lupi/ballot-tally";
import { BarcodeLollipop } from "../charts/lupi/barcode-lollipop";
import { BrandSpectrum } from "../charts/lupi/brand-spectrum";
import { BubbleAlmanac } from "../charts/lupi/bubble-almanac";
import { CalendarHeat } from "../charts/lupi/calendar-heat";
import { ClusterField } from "../charts/lupi/cluster-field";
import { DotCascade } from "../charts/lupi/dot-cascade";
import { DottyMatrix } from "../charts/lupi/dotty-matrix";
import { HourglassStream } from "../charts/lupi/hourglass-stream";
import { HundredField } from "../charts/lupi/hundred-field";
import { LaunchFan } from "../charts/lupi/launch-fan";
import { MatrixHeat } from "../charts/lupi/matrix-heat";
import { ParallelCoordinates } from "../charts/lupi/parallel-coordinates";
import { RadialConvergence } from "../charts/lupi/radial-convergence";
import { RadialPatchwork } from "../charts/lupi/radial-patchwork";
import { Ridgeline } from "../charts/lupi/ridgeline";
import { TrendLineage } from "../charts/lupi/trend-lineage";
import { TypeColonnade } from "../charts/lupi/type-colonnade";
import type { lupiSchemas } from "../schema/catalogue/lupi";
import { resolveFormat } from "../schema/format";
import type { Renderers } from "./types";

export const lupiCharts = {
  "arc-matrix": ({ data, height, noun, top, glyphKey, format }) => (
    <ArcMatrix
      {...{ data, glyphKey, height, noun, top }}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "ballot-tally": ({ data, height, total, noun, format }) => (
    <BallotTally
      {...{ data, height, noun, total }}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "barcode-lollipop": ({ data, height, ends, unit, top, glyphKey, format }) => (
    <BarcodeLollipop
      {...{ ends, glyphKey, height, top, unit }}
      data={data.map((d) => ({ ...d, date: new Date(`${d.date}T00:00:00Z`) }))}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "brand-spectrum": ({ data, height, competitors, us, gapLabel }) => (
    <BrandSpectrum {...{ competitors, data, gapLabel, height, us }} />
  ),
  "bubble-almanac": ({
    data,
    height,
    noun,
    coreName,
    coreUnit,
    flagLabel,
    glyphKey,
    format,
  }) => (
    <BubbleAlmanac
      {...{ coreName, coreUnit, data, flagLabel, glyphKey, height, noun }}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "calendar-heat": ({ data, height, unit }) => (
    <CalendarHeat {...{ data, height, unit }} />
  ),
  "cluster-field": ({ data, height, noun, nouns, sizeNoun }) => (
    <ClusterField {...{ data, height, noun, nouns, sizeNoun }} />
  ),
  "dot-cascade": ({ data, height, unit, sort, noun, format }) => (
    <DotCascade
      {...{ data, height, noun, sort, unit }}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "dotty-matrix": ({ data, height, cellLabels, noun, glyphKey, format }) => (
    <DottyMatrix
      {...{ data, glyphKey, height, noun }}
      cellLabel={(i) => cellLabels[i] ?? String(i + 1)}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "hourglass-stream": ({ data, height, shareLabel, format }) => (
    <HourglassStream
      {...{ data, height, shareLabel }}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "hundred-field": ({ data, height, unit, highlight }) => (
    <HundredField {...{ data, height, highlight, unit }} />
  ),
  "launch-fan": ({
    data,
    height,
    periods,
    unit,
    startWord,
    highlight,
    format,
  }) => (
    <LaunchFan
      {...{ data, height, highlight, periods, startWord, unit }}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "matrix-heat": ({ data, height, thresholds, axes, join, unit, format }) => (
    <MatrixHeat
      {...{ axes, data, height, join, thresholds, unit }}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "parallel-coordinates": ({ data, height, highlight, nouns, format }) => (
    <ParallelCoordinates
      {...{ data, height, highlight, nouns }}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "radial-convergence": ({ data, height, noun, nouns }) => (
    <RadialConvergence {...{ data, height, noun, nouns }} />
  ),
  "radial-patchwork": ({ data, height, noun, nouns, outlined, zone }) => (
    <RadialPatchwork {...{ data, height, noun, nouns, outlined, zone }} />
  ),
  ridgeline: ({
    data,
    height,
    domain,
    bandwidth,
    ticks,
    overlap,
    highlight,
    format,
  }) => (
    <Ridgeline
      {...{ bandwidth, data, domain, height, highlight, overlap, ticks }}
      format={format === undefined ? undefined : resolveFormat(format)}
    />
  ),
  "trend-lineage": ({ data, height, years, highlight }) => (
    <TrendLineage {...{ data, height, highlight, years }} />
  ),
  "type-colonnade": ({
    data,
    height,
    unit,
    ownerNoun,
    relation,
    highlight,
  }) => (
    <TypeColonnade
      {...{ data, height, highlight, ownerNoun, relation, unit }}
    />
  ),
} satisfies Renderers<typeof lupiSchemas>;
