import { renderToStaticMarkup } from "react-dom/server.edge";

import { Chart } from "./chart";
import { FONT_URL } from "./pages/shell";
import type { Story } from "./story";

// The chart as a PNG, for email, which can't be trusted with SVG. It is drawn
// at phone width and three times over, so its labels read at arm's length.
import HAIRLINE_CSS from "@howells/hairline/hairline.css";

export const IMAGE = { height: 440, width: 360 };

/**
 * Marks the page once Inter has loaded. The screenshot waits for the mark, or
 * it can be taken in a fallback font. If Inter never comes, it fails.
 */
const MARK_READY = `Promise.all(["400", "600"].map((weight) => document.fonts.load(weight + " 16px Inter")))
  .then((faces) => { if (faces.every((found) => found.length > 0)) document.body.dataset.ready = ""; });`;

const page = (story: Story) =>
  `<!doctype html>${renderToStaticMarkup(
    <html className="hl-root" data-palette="pink" lang="en">
      <head>
        <link href={FONT_URL} rel="stylesheet" />
        <style
          // oxlint-disable-next-line react/no-danger -- our own stylesheet
          dangerouslySetInnerHTML={{
            __html: `${HAIRLINE_CSS} :root { --hl-font: Inter, sans-serif; } body { margin: 0; background: var(--hl-paper); }`,
          }}
        />
      </head>
      <body>
        <Chart chart={story.chart} id="i" {...IMAGE} />
        <script
          // oxlint-disable-next-line react/no-danger -- our own script
          dangerouslySetInnerHTML={{ __html: MARK_READY }}
        />
      </body>
    </html>
  )}`;

export const drawImage = async (env: Env, story: Story) => {
  const response = await env.BROWSER.quickAction("screenshot", {
    gotoOptions: { waitUntil: "networkidle0" },
    html: page(story),
    viewport: { ...IMAGE, deviceScaleFactor: 3 },
    waitForSelector: { selector: "body[data-ready]" },
  });

  if (!response.ok) {
    const reason = await response.text();

    throw new Error(
      `The chart's image failed: ${response.status} ${reason.slice(0, 300)}`
    );
  }

  return await response.arrayBuffer();
};
