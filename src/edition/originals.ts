import { M1, M2 } from "./maps";
import { O11, O12, O13 } from "./original-pairs";
import { O10, O2, O3, O4, O6, O9 } from "./original-parts";
import { O1, O5, O7, O8 } from "./original-time";
import type { Recipe } from "./recipe";

export const originals = {
  M1,
  M2,
  O1,
  O10,
  O11,
  O12,
  O13,
  O2,
  O3,
  O4,
  O5,
  O6,
  O7,
  O8,
  O9,
} satisfies Record<string, Recipe>;
