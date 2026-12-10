import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import {
  PALETTES,
  PaletteContext,
  readStoredPalette,
  storePalette,
  usePalette,
} from "./palette-state";
import type { PaletteId } from "./palette-state";

/** Owns the active palette, mirrors it onto <html data-palette> and remembers it. */
export const PaletteProvider = (props: { children: ReactNode }) => {
  const [palette, setPalette] = useState<PaletteId>(readStoredPalette);
  useEffect(() => {
    document.documentElement.dataset.palette = palette;
    storePalette(palette);
  }, [palette]);
  const value = useMemo(() => ({ palette, setPalette }), [palette]);

  return <PaletteContext value={value}>{props.children}</PaletteContext>;
};

/**
 * Pointer selections cross-fade the whole page; keys and reduced motion apply
 * instantly. The palette goes onto <html> before the transition's after picture.
 */
export const PaletteSwitcher = () => {
  const { palette, setPalette } = usePalette();
  const requested = useRef(palette);
  const transition = useRef<ViewTransition | null>(null);

  const swapPalette = (id: PaletteId, pointer: boolean) => {
    requested.current = id;
    transition.current?.skipTransition();

    const apply = () => {
      // A skipped transition may still call back after the next selection.
      document.documentElement.dataset.palette = requested.current;
      setPalette(requested.current);
    };

    if (
      pointer &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      "startViewTransition" in document
    ) {
      transition.current = document.startViewTransition(apply);
    } else {
      transition.current = null;
      apply();
    }
  };

  return (
    <fieldset className="m-0 flex border-0 p-0 sm:gap-1">
      <legend className="sr-only">Palette</legend>
      {PALETTES.map((p) => (
        <label
          key={p.id}
          className="text-muted text-small hover:text-text has-checked:text-text has-focus-visible:outline-muted inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full px-2.5 transition-colors has-focus-visible:outline-1 has-focus-visible:outline-offset-2 has-focus-visible:transition-none has-focus-visible:outline-solid motion-reduce:transition-none"
        >
          <input
            type="radio"
            name="palette"
            value={p.id}
            checked={palette === p.id}
            className="sr-only"
            onChange={(event) => {
              swapPalette(
                p.id,
                event.nativeEvent instanceof MouseEvent &&
                  event.nativeEvent.detail > 0
              );
            }}
          />
          <span className="inline-flex" aria-hidden>
            {p.swatch.map((c) => (
              <span
                key={c}
                className="shadow-swatch first:shadow-ring -ml-0.75 size-2.25 rounded-full first:ml-0"
                style={{ background: c }}
              />
            ))}
          </span>
          <span className="max-sm:sr-only">{p.label}</span>
        </label>
      ))}
    </fieldset>
  );
};
