// The gallery's public and internal drawings in a still medium. Registered
// drawings already have a JSON contract, and use it unchanged.
import { board } from "./board";
import { compositions } from "./compose";
import { forms } from "./forms";
import { glance } from "./glance";
import { lupi } from "./lupi";
import { originals } from "./originals";
import type { Recipe } from "./recipe";

export const drawings = {
  ...board,
  ...compositions,
  ...forms,
  ...glance,
  ...lupi,
  ...originals,
} satisfies Record<string, Recipe>;

export type Drawing = keyof typeof drawings;

export const isDrawing = (id: string): id is Drawing =>
  Object.hasOwn(drawings, id);
