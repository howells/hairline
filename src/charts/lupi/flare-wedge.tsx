import type { CSSProperties } from "react";

import { sectorPath } from "./util-a";
import type { Dial, Span } from "./util-a";

/** One flagged event: a crosshatched wedge inside a 1px rule, quieter unless it leads. */
export const FlareWedge = (props: {
  className?: string;
  dial: Dial;
  /** The crosshatch, `paint(id)`. */
  fill: string;
  /** Flagged but not the strongest: a grey rule. */
  quiet?: boolean;
  span: Span;
  style?: CSSProperties;
}) => (
  <path
    className={`${props.quiet === true ? "stroke-l3" : "stroke-hero"} ${props.className ?? ""}`}
    d={sectorPath(
      props.dial.cx,
      props.dial.cy,
      props.dial.r0,
      props.span.reach,
      props.span.a0,
      props.span.a1
    )}
    fill={props.fill}
    strokeLinejoin="round"
    strokeWidth={1}
    style={props.style}
  />
);
