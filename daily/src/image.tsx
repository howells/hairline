import { renderToStaticMarkup } from "react-dom/server.edge";
import { z } from "zod";

import { isDrawing } from "../../src/edition";
import type { Drawing } from "../../src/edition";
import { sheetSchema } from "../../src/edition/payload";
import { printKey } from "../../src/edition/reading";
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
  references: z.array(z.object({ label: z.string().optional() })).optional(),
  rows: z.array(z.object({ name: z.string() })).optional(),
  unitNote: z.string(),
  xReferences: z.array(z.object({ label: z.string().optional() })).optional(),
  yLabel: z.string().optional(),
});

const sheetWords = (kind: Drawing, sheet: z.infer<typeof sheetSchema>) => {
  const { options, observations } = sheet;
  const words = new Set([options.unitNote]);
  const key = printKey(kind, sheet);

  if (key !== null) {
    words.add(key);
  }

  // A comparison of named items needs the names on the page. Events,
  // series and clouds can have more observations than individual labels.
  if (
    [
      "D6",
      "D16",
      "L2",
      "L14",
      "L15",
      "F4",
      "F6",
      "F7",
      "F9",
      "F15",
      "F19",
      "G3",
      "G4",
      "G5",
      "G10",
      "G13",
      "O2",
      "O4",
      "O10",
      "O11",
      "O12",
      "O13",
    ].includes(kind)
  ) {
    for (const { label } of observations) {
      if (label !== undefined) {
        words.add(z.string().parse(label));
      }
    }
  }

  if (["D15", "F18", "F19"].includes(kind)) {
    for (const { series } of observations) {
      if (series !== undefined) {
        words.add(z.string().parse(series));
      }
    }
  }

  return [...words];
};

// A value in the table does not count as a printed label in a static email.
const required = ({ kind, payload }: Story["chart"]) => {
  if (isDrawing(kind)) {
    return sheetWords(kind, sheetSchema.parse(payload));
  }

  const {
    data,
    hero,
    labels,
    rows,
    references,
    xReferences,
    unitNote,
    yLabel,
  } = evidence.parse(payload);

  const words = [
    unitNote,
    ...(labels ?? []),
    ...[...(references ?? []), ...(xReferences ?? [])].flatMap(
      (r) => r.label ?? []
    ),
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
            __html: `${HAIRLINE_CSS} :root { --hl-font: Inter, sans-serif; } body { margin: 0; background: var(--hl-paper);font:400 16px/1.5 var(--hl-font); } [data-size] {display:flow-root; overflow:hidden} [data-size]:not(:first-child) {position:fixed;top:0;left:-1024px} svg[role=img]{ overflow:visible }`,
          }}
        />
      </head>
      <body data-required={JSON.stringify(required(story.chart))}>
        {[IMAGE, phone, desktop].map((size) => (
          <div
            data-size={size.width}
            key={size.width}
            style={{ width: size.width }}
          >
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
    // The artwork sets the height. A map may be shallow, four shared
    // panels taller than a single chart. Keep the full phone resolution.
    screenshotOptions: { fullPage: true },
    viewport: { deviceScaleFactor: 3, height: 1, width: IMAGE.width },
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
