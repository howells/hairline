// The bar race's motion: the figures between periods, and the springs that
// carry a bar to its row.
import { describe, expect, it } from "vitest";

import { flowing, settle } from "../src/charts/glance/race-motion";

const STATION = [94.4, 94.2, 86.9, 12.2, 41.4, 57.8, 62.5, 70.4];
const STEP = 0.01;

const path = Array.from({ length: 701 }, (_, i) => flowing(STATION)(i * STEP));

describe("figures between periods", () => {
  it("meet every value on its period", () => {
    for (const [k, v] of STATION.entries()) {
      expect(flowing(STATION)(k)).toBeCloseTo(v, 10);
    }
  });

  it("stay between the two values either side", () => {
    for (const [i, v] of path.entries()) {
      const k = Math.min(STATION.length - 2, Math.floor(i / 100));
      const pair = [STATION[k], STATION[k + 1]];

      expect(v).toBeGreaterThanOrEqual(Math.min(...pair) - 1e-9);
      expect(v).toBeLessThanOrEqual(Math.max(...pair) + 1e-9);
    }
  });

  it("never change speed at once", () => {
    const steps = path.slice(1).map((v, i) => v - path[i]);
    const jolts = steps.slice(1).map((d, i) => Math.abs(d - steps[i]));

    expect(Math.max(...jolts)).toBeLessThan(0.06);
  });
});

describe("the row spring", () => {
  it("arrives without overshooting", () => {
    let s = { at: 3, speed: 0 };
    let lowest = s.at;

    for (let i = 0; i < 90; i += 1) {
      s = settle(s, 2, 1000 / 60);
      lowest = Math.min(lowest, s.at);
    }

    expect(s).toStrictEqual({ at: 2, speed: 0 });
    expect(lowest).toBeGreaterThanOrEqual(2);
  });

  it("lands in the same place whatever the frame rate", () => {
    let slow = { at: 3, speed: 0 };
    let fast = { at: 3, speed: 0 };

    for (let i = 0; i < 6; i += 1) {
      slow = settle(slow, 2, 1000 / 60);
      fast = settle(settle(fast, 2, 1000 / 120), 2, 1000 / 120);
    }

    expect(fast.at).toBeCloseTo(slow.at, 10);
  });
});
