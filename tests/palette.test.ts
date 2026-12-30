// @vitest-environment jsdom
// Palette input keeps native radio semantics; only pointer clicks cross-fade.
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PaletteProvider, PaletteSwitcher } from "../src/system/palette";

let reduced = false;
let host: HTMLDivElement;
let root: Root;
const updates: (() => void)[] = [];
const skip = vi.fn<() => void>();

const start = vi.fn<(update: () => void) => { skipTransition: () => void }>(
  (update) => {
    updates.push(update);

    return { skipTransition: skip };
  }
);

const select = async (palette: string, detail: number) => {
  const input = host.querySelector(`input[value="${palette}"]`);

  if (input === null) {
    throw new Error(`Missing palette ${palette}`);
  }

  await act(async () => {
    input.dispatchEvent(new MouseEvent("click", { bubbles: true, detail }));
    await Promise.resolve();
  });
};

const flushTransitions = async () => {
  await act(async () => {
    for (const update of updates.splice(0)) {
      update();
    }

    await Promise.resolve();
  });
};

describe("palette input", () => {
  beforeEach(async () => {
    reduced = false;
    updates.length = 0;
    start.mockClear();
    skip.mockClear();
    localStorage.clear();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: start,
    });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root.render(
        createElement(PaletteProvider, null, createElement(PaletteSwitcher))
      );
      await Promise.resolve();
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
    host.remove();
    Reflect.deleteProperty(document, "startViewTransition");
    vi.unstubAllGlobals();
  });

  it("cross-fades a pointer selection and remembers the new palette", async () => {
    await select("paper", 1);

    expect(start).toHaveBeenCalledOnce();

    await flushTransitions();

    expect(document.documentElement.dataset.palette).toBe("paper");
    expect(localStorage.getItem("hairline.palette")).toBe("paper");
  });

  it("applies a keyboard or assistive click instantly", async () => {
    await select("dark", 0);

    expect(start).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.palette).toBe("dark");
  });

  it("applies pointer selections instantly under reduced motion", async () => {
    reduced = true;
    await select("paper", 1);

    expect(start).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.palette).toBe("paper");
  });

  it("lets keys interrupt a pending pointer transition without a stale update", async () => {
    await select("paper", 1);
    await select("dark", 0);

    expect(skip).toHaveBeenCalledOnce();
    expect(document.documentElement.dataset.palette).toBe("dark");

    await flushTransitions();

    expect(document.documentElement.dataset.palette).toBe("dark");
    expect(localStorage.getItem("hairline.palette")).toBe("dark");
  });
});
