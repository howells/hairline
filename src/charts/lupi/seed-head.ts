// React-free. A sunflower head cut into wedges, one per group.

import { DOT } from "../marks";
import type { DotSize } from "../marks";
import type { ShareDatum } from "./hundred-field.data";

/** The glyph a group's seeds are engraved with. */
export type Glyph = "cross" | "dot" | "ring" | "seed";

export interface Seed {
  /** Order out from the centre: the spiral index. */
  k: number;
  x: number;
  y: number;
}

export interface Wedge {
  /** Angles clockwise from noon, in radians. */
  from: number;
  glyph: Glyph;
  group: ShareDatum;
  hero: boolean;
  index: number;
  seeds: Seed[];
  to: number;
}

export interface Head {
  cx: number;
  cy: number;
  /** Radius of the outermost seed. */
  R: number;
  /** Spiral spacing: seed k sits at c·√(k + ½). */
  c: number;
  wedges: Wedge[];
}

const TURN = 2 * Math.PI;

/** Vogel's golden angle. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** The cuts start this many spiral steps out, leaving the heart open. */
export const CUT_FROM = 2.2;

/** The non-hero glyphs, in data order. */
const GLYPHS: Glyph[] = ["ring", "dot", "cross"];

interface Polar {
  a: number;
  k: number;
  r: number;
}

/** Candidate cut angles tried within each gap between two wedges. */
const CUT_TRIES = 24;

/**
 * The cut between sorted seeds `e - 1` and `e`: the angle in that gap that
 * keeps the most room between the hairline and the nearest seeds.
 */
const cutAngle = (seeds: Polar[], e: number, from: number) => {
  const n = seeds.length;

  const at = (j: number) => {
    const p = seeds[((j % n) + n) % n];
    const wrap = Math.floor(j / n) * TURN;

    return p === undefined ? undefined : { a: p.a + wrap, r: p.r };
  };

  const lo = at(e - 1)?.a ?? 0;
  const hi = at(e)?.a ?? 0;

  const near = Array.from({ length: 10 }, (_, j) => at(e - 5 + j)).filter(
    (p) => p !== undefined && p.r > from
  );

  let best = { a: (lo + hi) / 2, room: -1 };

  for (let t = 1; t < CUT_TRIES; t += 1) {
    const a = lo + ((hi - lo) * t) / CUT_TRIES;

    const room = Math.min(
      ...near.map((p) => (p?.r ?? 0) * Math.abs(Math.sin(a - (p?.a ?? 0))))
    );

    if (room > best.room) {
      best = { a, room };
    }
  }

  return best.a;
};

/** Dot sizes per glyph: full-size heads, and one step down for tight ones. */
export const SIZES: Record<"large" | "small", Record<Glyph, DotSize>> = {
  large: { cross: "sm", dot: "sm", ring: "lg", seed: "lg" },
  small: { cross: "xs", dot: "xs", ring: "md", seed: "md" },
};

/** Below this spiral spacing (px) the seeds step down a size. */
export const SMALL_HEAD = 15;

/** Passes of nudging a wedge's seeds apart after they are placed. */
const PASSES = 40;

/** Each angle at least `least`, the wider ones giving up the difference. */
const widened = (angles: number[], least: number) => {
  const narrow = angles.filter((a) => a < least);
  const wide = angles.reduce((s, a) => s + (a < least ? 0 : a), 0);
  const share = (TURN - narrow.length * least) / wide;

  return angles.map((a) => (a < least ? least : a * share));
};

interface Room {
  R: number;
  clear: number;
  cx: number;
  cy: number;
}

/**
 * A point held inside its wedge, `clear` px from both edges: near the heart,
 * where a wedge is too thin, it moves out along the middle until it fits.
 */
const held = (
  r: number,
  a: number,
  wedge: { from: number; to: number },
  room: Room
) => {
  const half = (wedge.to - wedge.from) / 2;
  const least = room.clear / Math.sin(Math.min(half, Math.PI / 2));
  const out = Math.min(room.R, Math.max(r, least));
  const inset = Math.min(half, Math.asin(Math.min(1, room.clear / out)));
  const at = Math.min(wedge.to - inset, Math.max(wedge.from + inset, a));

  return {
    x: room.cx + out * Math.sin(at),
    y: room.cy - out * Math.cos(at),
  };
};

/** `held`, for a point given by its place rather than its angle. */
const heldAt = (
  p: { x: number; y: number },
  wedge: { from: number; to: number },
  room: Room
) => {
  const mid = (wedge.from + wedge.to) / 2;
  const dx = p.x - room.cx;
  const dy = room.cy - p.y;
  // The angle measured from the wedge's middle, so noon never wraps.
  const turn = Math.atan2(dx, dy) - mid;
  const a = mid + Math.atan2(Math.sin(turn), Math.cos(turn));

  return held(Math.hypot(dx, dy), a, wedge, room);
};

/** A wedge's seeds in their places, clear of its edges and of each other. */
const spread = (
  seeds: { k: number; r: number; t: number }[],
  wedge: { from: number; to: number },
  room: Room
) => {
  const points = seeds.map((s) => ({
    k: s.k,
    ...held(s.r, wedge.from + s.t * (wedge.to - wedge.from), wedge, room),
  }));

  const least = room.clear * 2 - 1;

  for (let pass = 0; pass < PASSES; pass += 1) {
    for (const [i, p] of points.entries()) {
      for (const q of points.slice(i + 1)) {
        const d = Math.hypot(q.x - p.x, q.y - p.y);

        if (d < least && d > 0) {
          const push = (least - d) / 2 / d;
          const dx = (q.x - p.x) * push;
          const dy = (q.y - p.y) * push;
          Object.assign(p, heldAt({ x: p.x - dx, y: p.y - dy }, wedge, room));
          Object.assign(q, heldAt({ x: q.x + dx, y: q.y + dy }, wedge, room));
        }
      }
    }
  }

  return points;
};

/**
 * One sunflower of `total` seeds (Vogel: angle k·golden, radius ∝ √k), cut
 * into contiguous wedges: the seeds are sorted by angle and dealt out in
 * order, so every group owns exactly its count, in one slice.
 */
export const sunflower = (
  data: ShareDatum[],
  hero: number,
  frame: { cx: number; cy: number; R: number }
): Head => {
  const total = data.reduce((s, d) => s + d.value, 0);
  const c = frame.R / Math.sqrt(Math.max(1, total));

  const raw = Array.from({ length: total }, (_, k) => ({
    a: (k * GOLDEN) % TURN,
    k,
    r: c * Math.sqrt(k + 0.5),
  })).toSorted((p, q) => p.a - q.a);

  // Turn the head so the cut between the last and first seed sits at noon.
  const spin = TURN - cutAngle(raw, total, c * CUT_FROM);

  const cut = (e: number) => {
    if (e <= 0) {
      return 0;
    }

    return e >= total ? TURN : cutAngle(raw, e, c * CUT_FROM) + spin;
  };

  const size = SIZES[c < SMALL_HEAD ? "small" : "large"];
  // The widest mark's radius, and a pixel and a half of paper.
  const clear = DOT[size.seed] + 1.5;
  let start = 0;

  const dealt = data.map((group) => {
    const end = start + group.value;
    const slice = { end, from: cut(start), group, start, to: cut(end) };
    start = end;

    return slice;
  });

  const spans = widened(
    dealt.map((d) => d.to - d.from),
    2 * Math.asin(Math.min(1, clear / (frame.R * 0.85)))
  );

  let from = 0;
  let other = 0;

  const wedges = dealt.map((slice, index): Wedge => {
    const wedge = { from, to: from + (spans[index] ?? 0) };
    from = wedge.to;

    const raws = raw.slice(slice.start, slice.end).map((p) => ({
      k: p.k,
      r: p.r,
      // How far round its old slice the seed stood, 0 to 1.
      t: (p.a + spin - slice.from) / (slice.to - slice.from),
    }));

    const seeds = spread(raws, wedge, { ...frame, clear }).map((p): Seed => ({
      k: p.k,
      x: Math.round(p.x) + 0.5,
      y: Math.round(p.y) + 0.5,
    }));

    const isHero = index === hero;
    const glyph = isHero ? "seed" : (GLYPHS[other % GLYPHS.length] ?? "dot");

    if (!isHero) {
      other += 1;
    }

    return {
      ...wedge,
      glyph,
      group: slice.group,
      hero: isHero,
      index,
      seeds,
    };
  });

  return { ...frame, c, wedges };
};
