// Drawings for comparisons no stock chart preserves.
import { peakAndRun } from "./compose-peak";
import { weekdayExceptions } from "./compose-weekdays";
import type { Recipe } from "./recipe";

export const compositions = {
  "peak-and-run": peakAndRun,
  "weekday-exceptions": weekdayExceptions,
} satisfies Record<string, Recipe>;
