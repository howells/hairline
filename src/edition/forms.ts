// F drawings: parts, matrices, distributions, series and small multiples.
import { F4, F6, F7, F9, F11 } from "./forms-parts";
import { F10, F13, F14, F15 } from "./forms-shapes";
import { F16, F17, F18, F19 } from "./forms-time";
import type { Recipe } from "./recipe";

export const forms = {
  F10,
  F11,
  F13,
  F14,
  F15,
  F16,
  F17,
  F18,
  F19,
  F4,
  F6,
  F7,
  F9,
} satisfies Record<string, Recipe>;
