import { describe, expect, it } from "vitest";

import { weigh } from "../src/newsroom/interest";

const dull = {
  grim: { noul: 0 },
  guessable: { noul: 1 },
  level: { score: 0 },
  odd: { noul: 0 },
  picture: { noul: 0 },
  retold: { noul: 0 },
};

describe(weigh, () => {
  it("scores a fact anyone could guess 0", () => {
    expect(weigh(dull)).toBe(0);
  });

  it("scores an odd, vivid, unguessable one 1", () => {
    expect(
      weigh({
        ...dull,
        guessable: { noul: 0 },
        level: { score: 3 },
        odd: { noul: 1 },
        picture: { noul: 1 },
        retold: { noul: 1 },
      })
    ).toBe(1);
  });
});
