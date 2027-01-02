import { useEffect, useState } from "react";
// oxlint-disable-next-line react-doctor/no-flush-sync -- A view transition and the browser's own scroll both read the page straight after the hash changes, so it has to be drawn by then.
import { flushSync } from "react-dom";

const readHash = () => window.location.hash;

/** Draws the page the hash now names, before the browser takes its picture. */
const draw = (setHash: (hash: string) => void) => {
  flushSync(() => {
    setHash(readHash());
  });
};

const show = (setHash: (hash: string) => void) => {
  draw(setHash);
  window.scrollTo(0, 0);
};

/**
 * The hash: the page, and the gallery's filters. A page reached by pointer or touch fades in over the
 * one it replaces and starts at its top. Back and Forward swap at once and keep the browser's place.
 */
export const useRoute = () => {
  const [hash, setHash] = useState(readHash);

  useEffect(() => {
    let pointed = false;
    let linkNavigation = false;
    let restoredHash: string | undefined;

    const onPointer = () => {
      pointed = true;
    };

    const onKey = () => {
      pointed = false;
    };

    const onClick = (event: MouseEvent) => {
      const { target } = event;
      const link = target instanceof Element ? target.closest("a") : null;
      const href = link?.getAttribute("href");
      linkNavigation =
        !event.defaultPrevented &&
        event.button === 0 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        href?.startsWith("#/") === true &&
        href !== window.location.hash;
    };

    const onPop = () => {
      if (!linkNavigation) {
        draw(setHash);
        restoredHash = window.location.hash;
      }
    };

    const onHash = () => {
      if (restoredHash === window.location.hash) {
        restoredHash = undefined;
        pointed = false;

        return;
      }

      linkNavigation = false;

      const animate =
        pointed &&
        "startViewTransition" in document &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      pointed = false;

      if (!animate) {
        show(setHash);

        return;
      }

      const root = document.documentElement;
      root.dataset.routing = "";
      void document
        .startViewTransition(() => {
          show(setHash);
        })
        .finished.finally(() => {
          delete root.dataset.routing;
        });
    };

    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("click", onClick);
    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", onHash);

    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("click", onClick);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  const replace = (next: string) => {
    window.history.replaceState(window.history.state, "", next);
    setHash(window.location.hash);
  };

  return { hash, replace };
};
