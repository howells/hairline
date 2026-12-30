import { drawers } from "@howells/hairline/draw";
import { selectChart } from "@howells/hairline/schema";
import { createRoot } from "react-dom/client";

import { hairlineAreaDemo } from "../../src/charts/basics/hairline-area.data";
import { Births } from "./births";
import { stories } from "./stories";
import { Summer } from "./summer";

export const Examples = ({ width }: { width: number }) => (
  <>
    <figure data-case="summer" className="hl-root" data-palette="pink">
      <h2>2022 peaked higher. 1976 stayed hot for longer.</h2>
      <p>
        Central England daily maximum temperature, June to August. Bars start at
        25 °C. Squares mark cooler days.
      </p>
      <Summer width={width} />
      <figcaption>
        Met Office HadCET · Regional daily maximum, averaged across Central
        England
      </figcaption>
    </figure>
    <figure data-case="births" className="hl-root" data-palette="pink">
      <h2>All eight bank holidays had fewer births than any other weekday.</h2>
      <p>
        England and Wales, 2016. Each dot is a bank holiday. Each short line
        marks another day.
      </p>
      <Births width={width} />
      <figcaption>
        Office for National Statistics · Live births by date of birth · GOV.UK
        bank holidays
      </figcaption>
    </figure>
  </>
);

export const Stock = ({ width }: { width: number }) =>
  Object.entries(stories).map(([question, story]) => {
    const pick = selectChart(story);

    if (pick.result !== "chart") {
      throw new Error(question);
    }

    const { kind, payload } = pick.primary;

    return (
      <figure
        data-case={kind}
        key={kind}
        className="hl-root"
        data-palette="pink"
      >
        <h2>{question}</h2>
        {drawers[kind](payload, {
          animate: "off",
          title: payload.title ?? question,
          width,
        })}
      </figure>
    );
  });

const el = document.querySelector("main");

if (!el) {
  throw new Error("Missing drawing surface");
}

const root = createRoot(el);

const observer = new ResizeObserver(([entry]) => {
  const width = Math.floor(entry.contentRect.width) - 32;

  if (width > 0) {
    root.render(
      Object.hasOwn(el.dataset, "stock") ? (
        <>
          <Stock width={width} />
          <figure
            data-case="dense-line"
            className="hl-root"
            data-palette="pink"
          >
            <h2>
              Negative control · A full year of daylight on the daily line
            </h2>
            {drawers["hairline-line"](
              { data: hairlineAreaDemo, unitNote: "Hours of daylight" },
              { animate: "off", width }
            )}
          </figure>
        </>
      ) : (
        <Examples width={width} />
      )
    );
  }
});

observer.observe(el);
