// Every number in the words has to come from the data. This finds the numbers
// in a headline and standfirst that the query's results don't bear out.
import type { Row } from "./datasets";

const NUMBER = /\d[\d,]*(?:\.\d+)?/gu;
const SCALES = [1, 100, 1 / 1000, 1 / 1_000_000];

const isYear = (text: string) => /^(?:1[5-9]|20)\d\d$/u.test(text);

/** Whether a printed number is a value, rounded as printed, at any scale it might be written in. */
const matches = (printed: string, value: number) => {
  const number = Number(printed.replaceAll(",", ""));
  const decimals = printed.split(".")[1]?.length ?? 0;

  return SCALES.some(
    (scale) =>
      Math.abs(Math.abs(value) * scale - number) <= 0.5 * 10 ** -decimals + 1e-9
  );
};

/**
 * The numbers no row holds. Years pass, and so does any number that is part of
 * a name or date in the rows ("Die Hard 2", "2026-12-25").
 */
export const unsupportedNumbers = (words: string, rows: Row[]) => {
  const values: number[] = [];
  const named = new Set<string>();

  for (const cell of rows.flatMap((row) => Object.values(row))) {
    if (cell !== null && Number.isFinite(Number(cell))) {
      values.push(Number(cell));
    }

    for (const text of String(cell).match(NUMBER) ?? []) {
      named.add(String(Number(text.replaceAll(",", ""))));
    }
  }

  return [...new Set(words.match(NUMBER))].filter(
    (text) =>
      !isYear(text) &&
      !named.has(String(Number(text.replaceAll(",", "")))) &&
      !values.some((value) => matches(text, value))
  );
};
