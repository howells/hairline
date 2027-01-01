import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

const readRoute = () =>
  window.location.hash
    .replace(/^#\/?/u, "")
    .split("/")
    .filter((segment) => segment !== "");

/** Draws the page the hash now names, before the browser takes its picture. */
const show = (setRoute: (route: string[]) => void) => {
  flushSync(() => {
    setRoute(readRoute());
  });
  window.scrollTo(0, 0);
};

/**
 * Current hash route split into segments: "#/chart/L13" → ["chart", "L13"].
 * A page reached by pointer or touch fades in straight over the one it
 * replaces; one reached by keyboard or history swaps at once.
 */
export const useRoute = () => {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    let pointed = false;

    const onPointer = () => {
      pointed = true;
    };

    const onKey = () => {
      pointed = false;
    };

    const onHash = () => {
      const animate =
        pointed &&
        "startViewTransition" in document &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      pointed = false;

      if (!animate) {
        show(setRoute);

        return;
      }

      const root = document.documentElement;
      root.dataset.routing = "";

      const clear = () => {
        delete root.dataset.routing;
      };

      // Skipped or not, `finished` settles once the page is shown.
      void document
        .startViewTransition(() => {
          show(setRoute);
        })
        .finished.finally(clear);
    };

    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("hashchange", onHash);

    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  return route;
};
