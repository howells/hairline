// Optional full-size proofs. Use the production page and snapshot CSS, with
// Inter from the site build served locally to keep the suite offline.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { chromium } from "@playwright/test";
import type { Page } from "@playwright/test";

import { imagePage } from "../src/image";
import { FONT_URL } from "../src/pages/shell";
import { edition, examples } from "./examples";

const fonts = path.resolve(
  import.meta.dirname,
  "../../site/.blume/.astro/fonts"
);

const sheet = path.resolve(import.meta.dirname, "../../lib/hairline.css");

const prepare = async (page: Page) => {
  const face = readdirSync(fonts).find((name) =>
    name.startsWith("blume-ff-inter-400-700-normal-latin-")
  );

  if (face === undefined) {
    throw new Error("Build the site to obtain the Inter proof font.");
  }

  const data = readFileSync(path.join(fonts, face)).toString("base64");
  const css = `@font-face{font-family:Inter;font-weight:400 700;src:url(data:font/woff2;base64,${data})}`;
  await page.route("**/*", async (route) => {
    await (route.request().url() === FONT_URL
      ? route.fulfill({ body: css, contentType: "text/css" })
      : route.abort());
  });
};

const openProof = async (page: Page, html: string) => {
  await page.goto("about:blank");
  await page.setContent(html);
  await page.waitForSelector("#proof[data-ready]", { state: "attached" });
};

export const printGallery = async (folder: string) => {
  mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch();
  const failures: string[] = [];

  try {
    const page = await browser.newPage({
      deviceScaleFactor: 3,
      viewport: { height: 1, width: 360 },
    });

    await prepare(page);
    page.setDefaultTimeout(6000);
    const css = readFileSync(sheet, "utf-8");

    /* oxlint-disable eslint/no-await-in-loop -- one Chromium page and one proof at a time */
    for (const example of examples) {
      const { id } = example;

      const html = imagePage(edition(example)).replace(
        "<style>",
        () => `<style>${css}`
      );

      await openProof(page, html);

      const result = await page.evaluate(() => ({
        panels: Array.from(
          document.querySelectorAll<HTMLElement>("[data-size]"),
          (panel) => ({
            height: panel.clientHeight,
            problem: panel.dataset.problem,
            width: panel.dataset.size,
          })
        ),
        status: document.querySelector("#proof")?.textContent,
        width: document.documentElement.scrollWidth,
      }));

      if (result.status !== "clear" || result.width !== 360) {
        failures.push(
          `${id} ${result.status} ${JSON.stringify(result.panels)} width=${result.width}`
        );
      }

      writeFileSync(path.join(folder, `${id}.html`), html);

      const png = await page.screenshot({
        fullPage: true,
        path: path.join(folder, `${id}.png`),
      });

      const width = png.readUInt32BE(16);
      const height = png.readUInt32BE(20);

      if (width !== 1080 || height !== 3 * result.panels[0].height) {
        failures.push(
          `${id} image ${width}×${height}, page height ${result.panels[0].height}`
        );
      }

      if (id === "F5") {
        // The first panel has lost its UK row. A longer name still contains UK.
        const missing = html.replaceAll("Road", "UK").replace(">UK<", ">UKR<");
        await openProof(page, missing);

        if ((await page.locator("#proof").textContent()) !== "missing") {
          failures.push("UKR cannot stand in for a missing UK label.");
        }
      }
    }
    /* oxlint-enable eslint/no-await-in-loop */
  } finally {
    await browser.close();
  }

  return failures;
};
