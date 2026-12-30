import { useContext, useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";

import type { ScaleOptions } from "../schema/scale";
import { useEntry, useMeasure, useReveal } from "./hooks";
import type { Animate } from "./hooks";
import { placeClear, TIP_GAP } from "./pointer-model";
import type { Box } from "./pointer-model";
import { PrintWidth } from "./print";
import { PANEL } from "./roles";
import { ScaleContext, magnification } from "./scale-context";
import { tipCard } from "./tip-card";

const revealClass = (shown: boolean) => (shown ? "is-shown" : "is-hidden");

/** A plot with nothing to animate carries neither class: it is simply drawn. */
const phaseClass = (phase: "hidden" | "shown" | "still") =>
  phase === "still" ? "is-still" : revealClass(phase === "shown");

interface ChartProps {
  bottom?: ReactNode;
  children: (width: number) => ReactNode;
  className?: string;
  top?: ReactNode;
}

/**
 * The panel every board chart lives in: measures its width, plays the entry
 * animation when it scrolls into view, and slots optional HTML above/below.
 */
export const Chart = (props: ChartProps) => {
  const figRef = useRef<HTMLElement>(null);
  const print = useContext(PrintWidth);
  const [ref, width] = useMeasure<HTMLDivElement>(print, print === undefined);
  const shown = useReveal(figRef);
  const phase = print === undefined ? revealClass(shown) : "is-still";

  return (
    <figure
      ref={figRef}
      className={`m-0 ${PANEL} ${phase} ${props.className ?? ""}`}
      style={print === undefined ? undefined : { padding: 0 }}
    >
      {props.top}
      <div ref={ref}>{width > 0 && props.children(width)}</div>
      {props.bottom}
    </figure>
  );
};

interface PlotProps {
  /**
   * When the entry draws in: "scroll" when scrolled into view, "mount" at
   * once, "off" never. The default is "off" for a fixed-size chart (`width`
   * given) and "scroll" for a responsive one. Off draws the chart and marks it
   * ready (`data-hl-ready="true"`) in the first HTML. Under reduced motion the
   * stylesheet draws the plot in the first paint; `ready` follows hydration,
   * when the reader's preference is known.
   */
  animate?: Animate;
  children: (width: number) => ReactNode;
  className?: string;
  /**
   * Initial width for responsive mode: the first render (the server's too)
   * draws at this width until the real one is measured. Ignored if `width` is set.
   */
  initialWidth?: number;
  /** Called when the chart has settled, as `data-hl-ready` turns "true". */
  onReady?: () => void;
  overlay?: ReactNode;
  /** Change it to replay the entry without remounting. */
  replayKey?: number | string;
  /** Slide scale (see schema/scale.ts), applied to every ChartSvg inside. */
  scaling?: ScaleOptions;
  style?: CSSProperties;
  /**
   * The chart's data table (<DataTable>), rendered after the marks whether or
   * not a width is known yet, so it is in the first server HTML.
   */
  table?: ReactNode;
  /**
   * Fixed mode: draw at exactly this width, in px. Nothing is measured, so
   * the first render, on the server too, is the complete chart. Leave it out
   * for responsive mode, which measures the container.
   */
  width?: number;
}

/**
 * The bare plotting surface for editorial charts, in one of two modes. Fixed
 * (`width` given): draws at that width at once and never measures. Responsive
 * (the default): measures its width, drawing at `initialWidth` (else nothing)
 * until it knows. Either way it plays the entry animation (.is-hidden →
 * .is-shown) when scrolled into view. No chrome; titles and sources belong to
 * <Card>. Tooltips and other HTML overlays go in `overlay`, positioned against
 * this box.
 */
const NO_SCALE: ScaleOptions = {};

export const Plot = (props: PlotProps) => {
  const print = useContext(PrintWidth);
  const target = props.width ?? print;
  const fixed = target !== undefined;

  const [ref, measured] = useMeasure<HTMLDivElement>(
    target ?? props.initialWidth ?? 0,
    !fixed
  );

  const width = target ?? measured;

  // A fixed-size chart is a server or export render: drawn and ready at once
  // unless it asks to animate. The measured, responsive chart reveals on scroll.
  const entry = useEntry(ref, {
    ...props,
    animate:
      print === undefined
        ? (props.animate ?? (fixed ? "off" : "scroll"))
        : "off",
  });

  return (
    <div
      ref={ref}
      data-hl-ready={entry.ready ? "true" : "false"}
      className={`[&_svg:focus-visible]:outline-ink relative min-w-0 [&_svg]:block [&_svg]:select-none [&_svg:focus]:outline-none [&_svg:focus-visible]:outline-1 [&_svg:focus-visible]:outline-offset-4 [&_svg:focus-visible]:outline-solid ${phaseClass(entry.phase)} ${props.className ?? ""}`}
      style={props.style}
    >
      <ScaleContext.Provider value={props.scaling ?? NO_SCALE}>
        {width > 0 && props.children(width)}
        {props.overlay}
      </ScaleContext.Provider>
      {props.table}
    </div>
  );
};

interface TooltipProps {
  children: ReactNode;
  /** Room the mark takes either side of x, so a tip beside it stands clear, px. */
  clear?: number;
  /**
   * Where the tip tries first: centred above the anchor (the default, for a
   * column or a point), below it (a mark near the top edge), or beside it (a
   * row, whose neighbours sit above and below). With no room, it stands beside.
   */
  place?: "above" | "below" | "beside";
  x: number;
  y: number;
}

/** The box of every word the chart prints, measured from the Plot's corner. */
const printedIn = (svg: SVGSVGElement, frame: DOMRect): Box[] =>
  [...svg.querySelectorAll("text")].map((text) => {
    const r = text.getBoundingClientRect();

    return {
      bottom: r.bottom - frame.top,
      left: r.left - frame.left,
      right: r.right - frame.left,
      top: r.top - frame.top,
    };
  });

/**
 * A mark's tip, anchored at (x, y) inside the nearest Plot: the one tip card,
 * placed by the pointer model so it never clips the chart, stands off the
 * mark it speaks for and keeps off the words the chart prints.
 */
export const Tooltip = (props: TooltipProps) => {
  const scaling = useContext(ScaleContext);
  const ref = useRef<HTMLOutputElement>(null);
  const place = props.place ?? "above";
  // The tip's size is only known once drawn, so it is placed by hand after
  // layout, before paint: the first placement is never seen moving.
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.offsetParent;

    if (el === null || !(box instanceof HTMLElement)) {
      return;
    }

    const frame = box.getBoundingClientRect();
    const svg = box.querySelector("svg");
    const drawn = svg?.getBoundingClientRect();
    // Anchors are in the chart's drawing pixels; the svg may be shown at another size.
    const zoom = magnification(svg, scaling);

    const spot = placeClear(
      {
        above: place === "beside" ? undefined : TIP_GAP,
        at: { x: props.x * zoom, y: props.y * zoom },
        below: place === "below" ? TIP_GAP : undefined,
        bounds: {
          h: Math.max(box.clientHeight, (drawn?.bottom ?? 0) - frame.top),
          w: Math.max(box.clientWidth, drawn?.width ?? 0),
        },
        clear: (props.clear ?? 0) * zoom,
        tip: { h: el.offsetHeight, w: el.offsetWidth },
      },
      svg === null ? [] : printedIn(svg, frame)
    );

    el.style.left = `${spot.left}px`;
    el.style.top = `${spot.top}px`;
    el.style.visibility = "visible";
  });

  return (
    <output
      ref={ref}
      className={tipCard(false)}
      style={{ visibility: "hidden" }}
    >
      {props.children}
    </output>
  );
};

interface SplitClipsProps {
  height: number;
  id: string;
  width: number;
  x: number;
}

/**
 * Clip paths splitting the plot at the cursor: `${id}-past` and `${id}-future`.
 * Also defines `${id}-sweep`, the left-to-right entry reveal.
 */
export const SplitClips = (props: SplitClipsProps) => {
  const pad = 40;

  return (
    <defs>
      <clipPath id={`${props.id}-past`}>
        <rect
          x={-pad}
          y={-pad}
          width={Math.max(0, props.x + pad)}
          height={props.height + pad * 2}
        />
      </clipPath>
      <clipPath id={`${props.id}-future`}>
        <rect
          x={props.x}
          y={-pad}
          width={props.width + pad}
          height={props.height + pad * 2}
        />
      </clipPath>
      <clipPath id={`${props.id}-sweep`}>
        <rect
          className="sweep"
          x={-pad}
          y={-pad}
          width={props.width + pad * 2}
          height={props.height + pad * 2}
        />
      </clipPath>
    </defs>
  );
};

// ---------- Legend items ----------

export interface LegendItem {
  color: string;
  hollow?: boolean;
  label: string;
}
