import { KEY } from "../marks";
import { KeySwatch } from "../texture";

export interface KeyItem {
  /** A pattern (`paint(id)`) or colour for the swatch; or pass `tone`. */
  fill?: string;
  /** Series name, in the axis voice. */
  label?: string;
  /** Fill class for a solid swatch, e.g. "fill-hero". */
  tone?: string;
  /** The value at the cursor, in the value voice. */
  value?: string;
}

/**
 * More entries than this set in two aligned columns where the chart is narrow,
 * so the key never breaks with one entry left over.
 */
const ONE_LINE = 2;

const layoutOf = (count: number, scale: boolean) => {
  if (scale) {
    return "flex flex-wrap justify-center gap-x-0.5";
  }

  return count > ONE_LINE
    ? "mx-auto grid w-fit grid-cols-2 gap-x-4 @md:flex @md:w-auto @md:flex-wrap @md:justify-center"
    : "flex flex-wrap justify-center gap-x-4";
};

/** The board's chart keys: a KeySwatch, then a name and/or a value. */
export const Key = (props: {
  className?: string;
  /** The date the values are read at, printed once before them. */
  date?: string;
  items: KeyItem[];
  /** Swatches set close together, as one scale. */
  scale?: boolean;
}) => (
  // A scale sits in line between its two ends, so it keeps its own width; a
  // container query would take that away.
  <div
    className={`${props.scale === true ? "" : "@container"} ${props.className ?? ""}`}
  >
    <div
      className={`text-tick min-h-3 gap-y-2 leading-none tabular-nums ${layoutOf(props.items.length, props.scale === true)}`}
    >
      {props.date !== undefined && (
        <span className="text-ink col-span-2 justify-self-center font-semibold">
          {props.date}
        </span>
      )}
      {props.items.map((item) => (
        <span
          key={`${item.label ?? ""}-${item.fill ?? item.tone ?? ""}`}
          className="inline-flex items-center"
          style={{ gap: KEY.gap }}
        >
          <svg
            aria-hidden="true"
            className="shrink-0"
            height={KEY.swatch}
            width={KEY.swatch}
          >
            <KeySwatch fill={item.fill} tone={item.tone} x={0} y={0} />
          </svg>
          {item.label !== undefined && (
            <span className="text-muted">{item.label}</span>
          )}
          {item.value !== undefined && (
            <span className="text-ink ml-auto font-semibold">{item.value}</span>
          )}
        </span>
      ))}
    </div>
  </div>
);
