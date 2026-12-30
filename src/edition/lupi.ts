import { L4, L7, L8, L9, L16, L20 } from "./lupi-matrix";
import { L2, L5, L6, L12, L13, L14, L15, L19 } from "./lupi-sets";
import { L1, L3, L10, L11, L17 } from "./lupi-time";
import type { Recipe } from "./recipe";

export const lupi = {
  L1,
  L10,
  L11,
  L12,
  L13,
  L14,
  L15,
  L16,
  L17,
  L19,
  L2,
  L20,
  L3,
  L4,
  L5,
  L6,
  L7,
  L8,
  L9,
} satisfies Record<string, Recipe>;
