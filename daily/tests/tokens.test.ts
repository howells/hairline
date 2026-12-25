import { afterEach, describe, expect, it, vi } from "vitest";

import { readToken, signToken } from "../src/tokens";

describe("signed links", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("gives back what it was signed for", async () => {
    const token = await signToken("key", "confirm", "a@example.com", 2);

    await expect(readToken("key", "confirm", token)).resolves.toBe(
      "a@example.com"
    );
  });

  it("refuses another purpose, another key and a changed body", async () => {
    const token = await signToken("key", "confirm", "a@example.com", 2);
    const other = await signToken("key", "confirm", "b@example.com", 2);
    const spliced = `${other.split(".")[0]}.${token.split(".")[1]}`;

    await expect(readToken("key", "approve", token)).resolves.toBeUndefined();
    await expect(readToken("wrong", "confirm", token)).resolves.toBeUndefined();
    await expect(readToken("key", "confirm", spliced)).resolves.toBeUndefined();
    await expect(readToken("key", "confirm", "")).resolves.toBeUndefined();
  });

  it("runs out", async () => {
    vi.useFakeTimers();
    const token = await signToken("key", "confirm", "a@example.com", 2);
    vi.advanceTimersByTime(3 * 86_400_000);

    await expect(readToken("key", "confirm", token)).resolves.toBeUndefined();
  });
});
