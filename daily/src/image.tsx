import { renderToStaticMarkup } from "react-dom/server.edge";
import { z } from "zod";

import { Chart } from "./chart";
import { FONT_URL } from "./pages/shell";
import { checkDrawing } from "./proof";
import { desktop, phone } from "./sizes";
import type { Story } from "./story";

// The chart as a PNG, for email, which can't be trusted with SVG. It is drawn
// at phone width and three times over, so its labels read at arm's length.
import HAIRLINE_CSS from "@howells/hairline/hairline.css";

const IMAGE = { height: 440, width: 360 };

const evidence = z.object({
  data: z.array(z.object({ label: z.string().optional() })).optional(),
  hero: z.array(z.string()).optional(),
  labels: z.array(z.string()).optional(),
  rows: z.array(z.object({ name: z.string() })).optional(),
  unitNote: z.string(),
  yLabel: z.string().optional(),
});

// A value in the table does not count as a printed label in a static email.
const required = ({ kind, payload }: Story["chart"]) => {
  const { data, hero, labels, rows, unitNote, yLabel } =
    evidence.parse(payload);

  const words = [
    unitNote,
    ...(labels ?? []),
    ...(rows ?? []).map((row) => row.name),
  ];

  if (kind === "plumb-scatter") {
    words.push(...(hero ?? []));

    if (yLabel !== undefined) {
      words.push(yLabel);
    }
  } else if (kind !== "hairline-line" && kind !== "hairline-area") {
    for (const row of data ?? []) {
      if (row.label !== undefined) {
        words.push(row.label);
      }
    }
  }

  return words;
};

export const imagePage = (story: Story) =>
  `<!doctype html>${renderToStaticMarkup(
    <html className="hl-root" data-palette="pink" lang="en">
      <head>
        <link href={FONT_URL} rel="stylesheet" />
        <style
          // oxlint-disable-next-line react/no-danger -- our own stylesheet
          dangerouslySetInnerHTML={{
            __html: `${HAIRLINE_CSS} :root { --hl-font: Inter, sans-serif; } body { margin: 0; background: var(--hl-paper); } [data-size] {overflow:hidden} [data-size]:not(:first-child) {position:fixed;top:0;left:0;visibility:hidden}`,
          }}
        />
      </head>
      <body data-required={JSON.stringify(required(story.chart))}>
        {[IMAGE, phone, desktop].map((size) => (
          <div data-size={size.width} key={size.width} style={size}>
            <Chart chart={story.chart} id={`i${size.width}`} {...size} />
          </div>
        ))}
        <output hidden id="proof" />
        <script
          // oxlint-disable-next-line react/no-danger -- our own script
          dangerouslySetInnerHTML={{ __html: checkDrawing }}
        />
      </body>
    </html>
  )}`;

const snapshot = z.object({
  result: z.object({
    scrape: z.tuple([
      z.object({
        results: z.tuple([
          z.object({
            text: z.enum([
              "clear",
              "clipped",
              "overlap",
              "missing",
              "inaccessible",
            ]),
          }),
        ]),
      }),
    ]),
    screenshot: z.string().startsWith("iVBORw0KGgo"),
  }),
  success: z.literal(true),
});

export const drawImage = async (env: Env, story: Story) => {
  const response = await env.BROWSER.quickAction("snapshot", {
    elements: [{ selector: "#proof" }],
    formats: ["screenshot", "scrape"],
    gotoOptions: { waitUntil: "networkidle0" },
    html: imagePage(story),
    viewport: { ...IMAGE, deviceScaleFactor: 3 },
    waitForSelector: { selector: "#proof[data-ready]" },
  });

  if (!response.ok) {
    const reason = await response.text();

    throw new Error(
      `The chart's image failed: ${response.status} ${reason.slice(0, 300)}`
    );
  }

  const { result } = snapshot.parse(await response.json());
  const fit = result.scrape[0].results[0].text;

  if (fit !== "clear") {
    console.log(
      JSON.stringify({ event: "drawing-rejected", fit, kind: story.chart.kind })
    );

    return null;
  }

  return Uint8Array.from(
    atob(result.screenshot),
    (ch) => ch.codePointAt(0) ?? 0
  ).buffer;
};
