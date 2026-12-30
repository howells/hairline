// Run from the repository root with Node 24. No server or network is needed.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { chromium } from "@playwright/test";
import axe from "axe-core";
import { build } from "vite";

import { activeDaysDemo } from "../../src/charts/forms/brushed-overview.data.ts";
import { calendarHeatDemo } from "../../src/charts/lupi/calendar-heat.data.ts";
import { dailyUsers } from "../../src/charts/originals/daily-users.data.ts";
import { placement } from "./placement.ts";

const [out] = process.argv.slice(2);

assert.ok(
  out !== undefined && existsSync(out),
  "Pass a directory for the HTML and PNG captures"
);

const bundle = await build({
  build: {
    lib: {
      entry: path.resolve(import.meta.dirname, "proof.tsx"),
      formats: ["iife"],
      name: "Examples",
    },
    write: false,
  },
  configFile: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  logLevel: "error",
  oxc: { jsx: { runtime: "automatic" } },
});

const built = Array.isArray(bundle) ? bundle[0] : bundle;

assert.ok("output" in built);

const [chunk] = built.output;

assert.ok(chunk.type === "chunk");

const fonts = "site/.blume/.astro/fonts";

const font = readdirSync(fonts).find((s) =>
  s.startsWith("blume-ff-inter-400-700-normal-latin-")
);

assert.ok(
  font !== undefined,
  "Run the existing site build for the Inter proof font."
);

const face = readFileSync(path.join(fonts, font)).toString("base64");
const fontFace = `@font-face{font-family:Inter;font-weight:400 700;src:url(data:font/woff2;base64,${face})}`;

const sheet =
  readFileSync("lib/hairline.css", "utf-8") +
  fontFace +
  readFileSync(path.join(import.meta.dirname, "proof.css"), "utf-8");

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Hairline proofs</title><style>${
  sheet
}</style></head><body><main></main><script>${chunk.code.replaceAll(
  "</script",
  "<\\/script"
)}</script></body></html>`;

writeFileSync(path.join(out, "proof.html"), html);

const browser = await chromium.launch();
const errors: string[] = [];

/* oxlint-disable no-await-in-loop -- One browser capture at a time. The viewport and keyboard steps share a page. */
try {
  for (const stock of [false, true]) {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await page.route("**/*", async (route) => {
      await route.abort();
    });
    await page.setContent(
      stock ? html.replace("<main>", "<main data-stock>") : html
    );

    await page.addScriptTag({ content: axe.source });

    for (const width of [720, 342, 312]) {
      await page.setViewportSize({ height: 1024, width: width + 32 });
      await page.waitForSelector(`figure svg[width='${width}']`, {
        timeout: 5000,
      });
      await page.evaluate(async () => {
        await document.fonts.ready;
      });

      if (!stock && width === 342) {
        const problems = await page.evaluate(async () => {
          const result = await axe.run(
            document.querySelector("main") ?? document.body
          );

          return result.violations.map((v) => [
            v.id,
            v.nodes.map((n) => n.target).slice(0, 3),
          ]);
        });

        console.log("Custom examples, browser axe", problems);
        assert.deepEqual(problems, []);
      }

      for (const figure of await page.locator("figure").all()) {
        const report = await figure.evaluate((el) => {
          const svg = el.querySelector("svg");

          if (!svg) {
            throw new Error("Missing chart");
          }

          const rect = svg.getBoundingClientRect();

          const layout = Array.from(svg.querySelectorAll("text"), (t) => ({
            box: t.getBoundingClientRect(),
            label: t.textContent,
          })).filter((t) => t.box.width > 0);

          const overlaps = layout.flatMap(({ label, box }, i) =>
            layout.slice(i + 1).flatMap((b) => {
              const dx =
                Math.min(box.right, b.box.right) -
                Math.max(box.left, b.box.left);

              const dy =
                Math.min(box.bottom, b.box.bottom) -
                Math.max(box.top, b.box.top);

              return dx > 1 && dy > 2 ? [[label, b.label]] : [];
            })
          );

          const clipped = layout.flatMap(({ label, box }) =>
            box.left < rect.left - 1 ||
            box.right > rect.right + 1 ||
            box.top < rect.top - 1 ||
            box.bottom > rect.bottom + 1
              ? [label]
              : []
          );

          const coords = [
            ...svg.querySelectorAll<SVGGraphicsElement>("[data-date]"),
          ].map((mark) => {
            const b = mark.getBBox();

            return {
              date: mark.dataset.date,
              h: b.height,
              tag: mark.tagName,
              x: b.x + b.width / 2,
              y: b.y + b.height / 2,
            };
          });

          // Both tied years have to be recoverable from the printed axis.
          const missing =
            el.dataset.case === "rung-bars"
              ? ["2021", "2023"].filter(
                  (year) =>
                    !layout.some(
                      (t) => t.label === year || t.label === `’${year.slice(2)}`
                    )
                )
              : [];

          return {
            clipped,
            coords,
            desc: svg.querySelector("desc")?.textContent,
            focus: svg.getAttribute("tabindex"),
            missing,
            name: el.dataset.case,
            overflow: el.scrollWidth - el.clientWidth,
            overlaps,
            role: svg.getAttribute("role"),
            rows: el.querySelectorAll("tbody tr").length,
            title: svg.getAttribute("aria-label"),
            width: rect.width,
          };
        });

        const {
          name,
          title,
          desc,
          role,
          overlaps,
          clipped,
          rows,
          coords,
          overflow,
          focus,
        } = report;

        console.log(
          width,
          name,
          "rows",
          rows,
          "focus",
          focus,
          "overflow",
          overflow,
          "clipped",
          clipped,
          "missing",
          report.missing,
          "overlap",
          overlaps.length
        );
        assert.equal(report.width, width);
        assert.ok((title ?? "").trim().length > 0);
        assert.ok((desc ?? "").trim().length > 0);
        assert.equal(role, "img");
        assert.ok(rows > 0);

        const fit = placement(report);

        if (name === "dense-line") {
          assert.equal(fit.result, "none");
          assert.match(fit.reason ?? "", /Overlapping/u);
        } else if (name === "rung-bars" && width === 312) {
          assert.equal(fit.result, "none");
          assert.deepEqual(report.missing, ["2021", "2023"]);
        } else if (name === "range-dots" && width === 312) {
          assert.equal(fit.result, "none");
          // Retain the full name and report this as an unsuitable placement.
          assert.deepEqual(clipped, ["District of Columbia"]);
        } else if (fit.result !== "fits") {
          errors.push(`${width} ${name} layout`);
        }

        await figure.screenshot({
          path: path.join(out, `${name}-${width}.png`),
        });

        if (name === "summer") {
          assert.equal(rows, 92);
          assert.equal(coords.length, 184);
          const h = width < 520 ? 124 : 150;

          // Independent calendar slice and affine coordinate check. Inspect actual SVG bounds.
          for (const [i, d] of [
            ...dailyUsers,
            ...activeDaysDemo.slice(151, 243),
          ].entries()) {
            const mark = coords[i];
            assert.equal(mark.date, d.date.toISOString().slice(0, 10));
            const offset = Math.floor(i / 92) * (h + 59) + 31;

            const v =
              38 -
              ((mark.y - (mark.tag === "path" ? mark.h / 2 : 0) - offset) *
                28) /
                h;

            assert.ok(
              Math.abs(v - d.value) < 0.01,
              `${mark.date} temperature ${v}`
            );
            assert.ok(
              Math.abs(((mark.x - 37) * 92) / (width - 37) - 0.5 - (i % 92)) <
                0.01
            );

            if (mark.tag === "path") {
              assert.ok(
                Math.abs(mark.y + mark.h / 2 - (offset + (13 * h) / 28)) < 0.01
              );
            }
          }
        }

        if (name === "births") {
          assert.equal(rows, 366);
          assert.equal(coords.length, 366);
          const dots = coords.filter((d) => d.tag === "circle");
          assert.equal(dots.length, 8);

          for (const [i, a] of dots.entries()) {
            for (const b of dots.slice(i + 1)) {
              assert.ok(
                Math.hypot(a.x - b.x, a.y - b.y) >= 10,
                "Holiday dots need at least 1 px of air"
              );
            }
          }

          const byDate = new Map(coords.map((d) => [d.date, d]));

          for (const d of calendarHeatDemo) {
            const mark = byDate.get(d.date);
            assert.ok(mark);
            const expected = 36 + ((d.value - 1300) * (width - 42)) / 950;
            assert.ok(
              Math.abs(mark.x - expected) <
                (mark.tag === "circle" ? 0.01 : 1.01),
              `${d.date} births`
            );
            const index = (new Date(d.date).getUTCDay() + 6) % 7;
            assert.ok(
              Math.abs(
                mark.y -
                  ((width < 520 ? 84 : 66) +
                    index * (width < 520 ? 34 : 40) +
                    (index > 4 ? 10 : 0))
              ) <= 11
            );
          }
        }

        if (!stock) {
          const svg = figure.locator("svg").first();
          await svg.focus();
          await svg.press("Home");
          const output = figure.locator("output");
          await output
            .filter({ hasText: name === "summer" ? "1 Jun" : "1 Jan" })
            .waitFor({ state: "attached", timeout: 2000 });
          await svg.press("ArrowRight");
          await output
            .filter({ hasText: name === "summer" ? "2 Jun" : "25 Mar" })
            .waitFor({ state: "attached", timeout: 2000 });
          await svg.press("Enter");
          await svg.press("Escape");
          await svg.evaluate((el) => {
            el.blur();
          });
        }
      }
    }

    await page.close();
  }
} finally {
  await browser.close();
}

/* oxlint-enable no-await-in-loop */
assert.deepEqual(errors, []);
