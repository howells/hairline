/*
 * Which component draws which kind: the registry says what a chart is, this
 * table says how to draw one from a payload. The docs site and the acceptance
 * suite both draw through it, so a new chart is added here once.
 */
import { createElement } from "react";
import type { ComponentType, ReactElement } from "react";

import { DumbbellQueue } from "./charts/basics/dumbbell-queue";
import { HairlineArea } from "./charts/basics/hairline-area";
import { HairlineLine } from "./charts/basics/hairline-line";
import { PlumbScatter } from "./charts/basics/plumb-scatter";
import { RangeDots } from "./charts/basics/range-dots";
import { RungBars } from "./charts/basics/rung-bars";
import { Slope } from "./charts/board/slope";
import { Drawing } from "./draw/catalogue";
import type { Frame } from "./draw/catalogue";
import { catalogue, galleryKinds } from "./schema/catalogue";
import type { GalleryKind } from "./schema/catalogue";
import { charts } from "./schema/registry";
import type { ChartEntry, ChartKind } from "./schema/registry";
import type { Issue, Payload } from "./schema/validate";

/**
 * A payload that failed its chart's schema. `issues` are the same
 * path-specific issues `validate` returns, so a host can report each field.
 */
export class ChartValidationError extends Error {
  readonly issues: readonly Issue[];
  readonly kind: string;

  constructor(kind: string, issues: readonly Issue[]) {
    super(
      `${kind}: ${issues.map((issue) => `${issue.pointer} ${issue.message}`).join("; ")}`
    );
    this.name = "ChartValidationError";
    this.issues = issues;
    this.kind = kind;
  }
}

/** Check a payload against the chart's registry entry, then draw it. */
const drawer = <T extends object, K extends string>(
  entry: ChartEntry<T, K>,
  Component: ComponentType<T>
) =>
  function draw(payload: Payload, extra: Partial<T> = {}): ReactElement {
    const checked = entry.validate(payload);

    if (!checked.ok) {
      throw new ChartValidationError(entry.kind, checked.issues);
    }

    return createElement(Component, { ...checked.value, ...extra });
  };

type Draw = (payload: Payload, extra?: Frame) => ReactElement;

const coversGallery = (
  draws: Record<string, Draw>
): draws is Record<GalleryKind, Draw> =>
  galleryKinds.every((kind) => Object.hasOwn(draws, kind));

const bindCatalogue = () => {
  const entries = galleryKinds.map((kind) => {
    const draw: Draw = (payload, extra = {}) => {
      const checked = catalogue[kind].validate(payload);

      if (!checked.ok) {
        throw new ChartValidationError(kind, checked.issues);
      }

      return createElement(Drawing, {
        kind,
        props: { ...checked.value, ...extra },
        initialWidth: extra.initialWidth,
      });
    };

    return [kind, draw] as const;
  });

  const draws = Object.fromEntries(entries);

  if (!coversGallery(draws)) {
    throw new Error("Each registered chart needs a drawing.");
  }

  return draws;
};

/**
 * Every chart by kind: `drawers.slope(payload)` validates the payload and
 * returns the element, or throws a ChartValidationError with the issues. The second argument is
 * props a host adds to the payload (a first-render width, say).
 */
export const drawers = {
  "dumbbell-queue": drawer(charts["dumbbell-queue"], DumbbellQueue),
  "hairline-area": drawer(charts["hairline-area"], HairlineArea),
  "hairline-line": drawer(charts["hairline-line"], HairlineLine),
  "plumb-scatter": drawer(charts["plumb-scatter"], PlumbScatter),
  "range-dots": drawer(charts["range-dots"], RangeDots),
  "rung-bars": drawer(charts["rung-bars"], RungBars),
  slope: drawer(charts.slope, Slope),
  ...bindCatalogue(),
} satisfies Record<ChartKind, (payload: Payload) => ReactElement>;
