import { ptsPath } from "./util-a";
import type { Pt } from "./util-a";

/** A mark's centre and radius, from its outline. */
const discOf = (pts: Pt[]) => {
  const x = pts.reduce((a, q) => a + q[0], 0) / pts.length;
  const y = pts.reduce((a, q) => a + q[1], 0) / pts.length;

  return { r: Math.hypot(pts[0][0] - x, pts[0][1] - y), x, y };
};

/** Marks centred under the hero, redrawn as a paper outline on it so none is lost. */
export const Buried = (p: {
  marks: Pt[][];
  enter: (i: number) => () => void;
  tones: number[];
}) => {
  const hero = discOf(p.marks[p.tones.indexOf(0)] ?? []);

  return p.marks.map((pts, i) => {
    const d = discOf(pts);

    return p.tones[i] !== 0 &&
      Math.hypot(d.x - hero.x, d.y - hero.y) < hero.r ? (
      <path
        className="stroke-paper fill-transparent"
        d={ptsPath(pts)}
        key={ptsPath(pts)}
        onPointerEnter={p.enter(i)}
        strokeWidth={1}
      />
    ) : null;
  });
};
