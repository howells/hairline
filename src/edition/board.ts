import { bars } from "./board-bars";
import { shapes } from "./board-shapes";
import { time } from "./board-time";
import type { Recipe } from "./recipe";

/** The board's drawings, except D7, which the registered Slope covers. */
export const board = {
  ...bars,
  ...shapes,
  ...time,
} satisfies Record<string, Recipe>;
