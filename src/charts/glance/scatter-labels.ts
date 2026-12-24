import { sansWidth } from "../util";

/** A name set beside one mark. */
export interface PlacedName {
  id: string;
  x: number;
  y: number;
  text: string;
  anchor: "end" | "middle" | "start";
  kind: "name";
  /** A short line back to the mark, for a name set away from it. */
  leader?: string;
}

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

interface Spot {
  anchor: PlacedName["anchor"];
  x0: number;
  yc: number;
}

const overlaps = (a: Box, b: Box) =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** How far out, and in which directions, a reserved position is tried. */
const REACHES = [14, 24, 36, 50];
const BEARINGS = [-135, -45, 135, 45, 180, 0, -90, 90];

/** Positions away from a circle, nearest first, each with its line back. */
const reserved = (x: number, y: number, r: number, w: number) =>
  REACHES.flatMap((d) =>
    BEARINGS.map((deg) => {
      const a = (deg * Math.PI) / 180;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      const [px, py] = [x + (r + d) * cos, y + (r + d) * sin];
      let anchor: PlacedName["anchor"] = "middle";
      let x0 = px - w / 2;

      if (Math.abs(cos) > 0.3) {
        anchor = cos > 0 ? "start" : "end";
        x0 = cos > 0 ? px + 2 : px - w - 2;
      }

      const end = anchor === "middle" ? py - 6 * Math.sign(sin) : py;

      return {
        leader: `M${x + r * cos},${y + r * sin}L${px},${end}`,
        spot: { anchor, x0, yc: py } satisfies Spot,
      };
    })
  );

const anchorX = (spot: Spot, box: Box) => {
  if (spot.anchor === "start") {
    return box.x0;
  }

  return spot.anchor === "end" ? box.x1 : (box.x0 + box.x1) / 2;
};

/**
 * Names for the circles of a scatter, largest first. Each goes right of its
 * circle, else left, above or below, taking the first spot that is clear of
 * every circle and every name already set; failing that, the first spot clear
 * of the other names (over a smaller circle); failing that, a clear position
 * further out with a short leader back. `at` gives a datum's centre and radius.
 */
export const placeNames = <T extends { label: string; value: number }>(
  data: T[],
  bounds: { bottom: number; left: number; right: number },
  at: (d: T) => [number, number, number]
): PlacedName[] => {
  const circles = data.map((d): Box => {
    const [x, y, r] = at(d);

    return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
  });

  const taken: Box[] = [];
  const placed = new Map<number, PlacedName>();

  const bySize = data
    .map((_, i) => i)
    .toSorted((a, b) => data[b].value - data[a].value);

  for (const i of bySize) {
    const d = data[i];
    const [x, y, r] = at(d);
    const w = sansWidth(d.label, 12);

    const spots: Spot[] = [
      { anchor: "start", x0: x + r + 5, yc: y },
      { anchor: "end", x0: x - r - 5 - w, yc: y },
      { anchor: "middle", x0: x - w / 2, yc: y - r - 9 },
      { anchor: "middle", x0: x - w / 2, yc: y + r + 9 },
    ];

    // A name above or below must sit nearer its own circle than any other.
    const nearest = (spot: Spot) =>
      spot.anchor !== "middle" ||
      data.every((o, j) => {
        const [ox, oy] = at(o);

        return (
          j === i ||
          Math.hypot(ox - (spot.x0 + w / 2), oy - spot.yc) >
            Math.hypot(x - (spot.x0 + w / 2), y - spot.yc)
        );
      });

    const free = (box: Box, overCircles: boolean) =>
      box.x0 >= bounds.left &&
      box.x1 <= bounds.right &&
      box.y0 >= 0 &&
      box.y1 <= bounds.bottom &&
      !taken.some((t) => overlaps(box, t)) &&
      (overCircles || !circles.some((k, j) => j !== i && overlaps(box, k)));

    const boxAt = (spot: Spot): Box => ({
      x0: spot.x0,
      x1: spot.x0 + w,
      y0: spot.yc - 6,
      y1: spot.yc + 6,
    });

    const take = (spot: Spot, leader?: string) => {
      const box = boxAt(spot);
      taken.push(box);
      placed.set(i, {
        anchor: spot.anchor,
        id: d.label,
        kind: "name",
        leader,
        text: d.label,
        x: anchorX(spot, box),
        y: spot.yc,
      });
    };

    // Only the largest may sit over a neighbouring circle; the rest need a clear spot.
    for (const overCircles of i === bySize[0] ? [false, true] : [false]) {
      for (const spot of spots) {
        if (!placed.has(i) && nearest(spot) && free(boxAt(spot), overCircles)) {
          take(spot);
        }
      }
    }

    if (!placed.has(i)) {
      const away = reserved(x, y, r, w).find((c) => free(boxAt(c.spot), false));

      if (away !== undefined) {
        take(away.spot, away.leader);
      }
    }
  }

  return data.flatMap((_, i) => placed.get(i) ?? []);
};

/** Minimum vertical pitch between two ring labels on one side, px. */
const LABEL_PITCH = 14;

export interface Seat {
  /** Index into the data. */
  i: number;
  y: number;
}

/**
 * One relaxation pass over a column of labels sorted top to bottom: each is
 * pushed away from its neighbour until they sit LABEL_PITCH apart, upward in
 * the top half of the ring and downward in the bottom half (away from the
 * ring's waist), then held inside [lo, hi].
 */
export const relax = (seats: Seat[], mid: number, lo: number, hi: number) => {
  const ys = seats.map((s) => s.y);
  const top = ys.filter((y) => y < mid).length;

  // Top half: from its lowest label up, then back down from the top bound.
  for (let k = top - 2; k >= 0; k -= 1) {
    ys[k] = Math.min(ys[k], ys[k + 1] - LABEL_PITCH);
  }

  if (top > 0) {
    ys[0] = Math.max(lo, ys[0]);
  }

  // Then everything down from the top, which also settles the bottom half.
  for (let k = 1; k < ys.length; k += 1) {
    ys[k] = Math.max(ys[k], ys[k - 1] + LABEL_PITCH);
  }

  // Out of room at the bottom: pull back up from the bottom bound.
  const last = ys.length - 1;

  if (last >= 0 && ys[last] > hi) {
    ys[last] = hi;

    for (let k = last - 1; k >= 0; k -= 1) {
      ys[k] = Math.min(ys[k], ys[k + 1] - LABEL_PITCH);
    }
  }

  return new Map(seats.map((s, k) => [s.i, ys[k]]));
};
