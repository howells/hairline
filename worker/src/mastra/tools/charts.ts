// The chart index, and one render tool per registered chart whose inputSchema
// is that chart's own Zod schema, so a caller sees the exact data shape and a
// bad payload is rejected before anything is drawn. None of them calls a model.
import { registry } from "@howells/hairline/schema";
import type { ChartEntry } from "@howells/hairline/schema";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import {
  browse,
  partsFor,
  roles,
  shapes,
} from "../../../../src/gallery/catalog";
import { publicOrigin } from "../origin";
import { render, renderDocument, THEMES } from "../render";
import { viewUrl } from "../view-link";

const JOBS = [
  "change-over-time",
  "correlation",
  "deviation",
  "distribution",
  "flow",
  "magnitude",
  "part-to-whole",
  "ranking",
  "spatial",
] as const;

export const renderToolId = (chart: ChartEntry) => `render-${chart.kind}`;

/** Every registered kind, as a Zod enum. */
export const kindSchema = z
  .enum(registry.map((chart) => chart.kind))
  .describe("A chart kind from list-charts.");

const partGroup = z.object({
  role: z.string(),
  parts: z.array(z.string()),
  semantics: z.string(),
  input: z.string(),
  constraint: z.string(),
});

export const listCharts = createTool({
  description:
    "Browse every drawing by question (job), data shape and row count. Narrow the list before choosing. Get a schema and working example with get-chart-tool. For a custom React composition, pass kitRole alone to inspect the kit's parts and constraints.",
  execute: async ({ job, shape, rows, kitRole }) => {
    if (kitRole !== undefined) {
      return { charts: [], parts: partsFor(kitRole) };
    }

    const matches = browse({ shape, rows });

    const charts = registry.flatMap((chart) => {
      if (job !== undefined && !chart.jobs.includes(job)) {
        return [];
      }

      const examples = matches.filter((row) => row.kind === chart.kind);

      if (examples.length === 0) {
        return [];
      }

      return [
        {
          kind: chart.kind,
          shapes: [...new Set(examples.map((row) => row.shape))],
          jobs: [...chart.jobs],
          whenToUse:
            examples.length === 1 ? examples[0].question : chart.whenToUse,
        },
      ];
    });

    return { charts };
  },
  id: "list-charts",
  inputSchema: z
    .strictObject({
      job: z.enum(JOBS).optional().describe("Only charts that do this job."),
      shape: z
        .enum(Object.keys(shapes))
        .optional()
        .describe(
          "The arrangement of the observations. Use regions for maps, ohlc for price candles, or network for nodes with links."
        ),
      rows: z
        .number()
        .int()
        .positive()
        .optional()
        .describe(
          "Number of observations, before aggregation. Check series limits with get-chart-tool."
        ),
      kitRole: z
        .enum(roles)
        .optional()
        .describe(
          "Use alone to list React kit parts in this role instead of charts."
        ),
    })
    .refine(
      (p) =>
        p.kitRole === undefined ||
        (p.job === undefined && p.shape === undefined && p.rows === undefined),
      "Use kitRole alone to inspect the React kit."
    ),
  mcp: {
    annotations: {
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      readOnlyHint: true,
      title: "Browse charts or React parts",
    },
  },
  outputSchema: z.object({
    charts: z.array(
      z.object({
        jobs: z.array(z.enum(JOBS)),
        kind: z.string(),
        shapes: z.array(z.string()),
        whenToUse: z.string(),
      })
    ),
    parts: z.array(partGroup).optional(),
  }),
});

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/u, "a #rrggbb colour");

const renderOptions = {
  format: z
    .enum(["fragment", "document", "react"])
    .default("fragment")
    .describe(
      "fragment (default): the chart's HTML and SVG, and the URL of the stylesheet it needs, to place in your own page. document: a standalone HTML page with the stylesheet inlined (about 35 KB more). react: a component snippet and install steps. Every format also returns url, a link to the chart as a page: to show a person the chart, share url instead of copying the HTML."
    ),
  height: z
    .number()
    .int()
    .min(120)
    .max(2000)
    .optional()
    .describe(
      "Optional height in CSS pixels, 120 to 2000. Omit to fit the chart to its data."
    ),
  theme: z
    .union([
      z.enum(["light", "dark"]),
      z.object({
        alert: hex
          .optional()
          .describe(
            "Colour for thresholds and regressions, e.g. #c05951. Optional."
          ),
        hero: hex
          .optional()
          .describe(
            "Colour of the one highlighted element, e.g. #b4532f. Optional; defaults to the ink."
          ),
        ink: hex.describe("The strongest mark and text colour, e.g. #1d1b18."),
        mode: z
          .enum(["light", "dark"])
          .describe("Whether the paper is light or dark."),
        paper: hex.describe("The background colour, e.g. #fbfbf9."),
      }),
    ])
    .default("light")
    .describe(
      '"light", "dark", or your own paper, ink and optional hero and alert colours.'
    ),
  title: z
    .string()
    .max(200)
    .optional()
    .describe("The document's <title>; used by format document only."),
  width: z
    .number()
    .int()
    .min(240)
    .max(2400)
    .default(720)
    .describe(
      "Largest width in CSS pixels, 240 to 2400. Default 720. The chart shrinks to fit a narrower container, keeping its aspect ratio."
    ),
};

/** What a render tool takes: the chart's own payload schema, and how to draw it. */
export const renderInputSchema = (chart: ChartEntry) =>
  z.strictObject({
    payload: chart.schema.describe(
      `The ${chart.component} chart's data and options. ${chart.dataShape}`
    ),
    ...renderOptions,
  });

export type RenderInput = z.infer<ReturnType<typeof renderInputSchema>>;

export const renderedSchema = z.discriminatedUnion("format", [
  z.object({
    format: z.literal("fragment"),
    html: z
      .string()
      .describe("The chart: a div.hl-root holding its SVG and labels."),
    stylesheet: z
      .string()
      .describe("The URL of the stylesheet the fragment needs, once per page."),
    url: z
      .string()
      .optional()
      .describe(
        "A link that opens the chart as a web page. Give a person this link rather than copying the HTML. Absent when the data is too large for a link."
      ),
  }),
  z.object({
    format: z.literal("document"),
    html: z.string().describe("A standalone HTML page."),
    url: z
      .string()
      .optional()
      .describe(
        "A link that opens the chart as a web page. Give a person this link rather than copying the HTML. Absent when the data is too large for a link."
      ),
  }),
  z.object({
    code: z.string().describe("A React component that draws the chart."),
    format: z.literal("react"),
    install: z.string().describe("How to install and set up the package."),
    url: z
      .string()
      .optional()
      .describe(
        "A link that opens the chart as a web page. Give a person this link rather than copying the HTML. Absent when the data is too large for a link."
      ),
  }),
]);

const resolveTheme = (theme: RenderInput["theme"]) =>
  theme === "light" || theme === "dark" ? THEMES[theme] : theme;

/** Draw a validated render input as a standalone HTML document (used by /view). */
export const drawDocument = (chart: ChartEntry, input: RenderInput) =>
  renderDocument({
    chart,
    height: input.height,
    payload: z.json().parse(input.payload),
    theme: resolveTheme(input.theme),
    title: input.title,
    width: input.width,
  });

/** Draw a validated render input, with a link that opens it as a page. */
export const drawChart = async (chart: ChartEntry, input: RenderInput) => {
  // The chart's schema already accepted it; this proves it is JSON, which the drawer takes.
  const payload = z.json().parse(input.payload);
  const origin = publicOrigin();

  const drawn = render(
    {
      chart,
      format: input.format,
      height: input.height,
      payload,
      theme: resolveTheme(input.theme),
      title: input.title,
      width: input.width,
    },
    origin
  );

  const url = await viewUrl(chart.kind, input, origin);

  return { ...drawn, url };
};

const renderTool = (chart: ChartEntry) =>
  createTool({
    description: `Draw a ${chart.component} chart. ${chart.whenToUse} Limits and cautions. ${chart.whenNotToUse} For other data, call list-charts to find a better chart.`,
    execute: async (input) => await drawChart(chart, input),
    id: renderToolId(chart),
    inputSchema: renderInputSchema(chart),
    mcp: {
      annotations: {
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
        readOnlyHint: true,
        title: `Draw a ${chart.component}`,
      },
    },
    outputSchema: renderedSchema,
  });

/** One render tool per registered chart, keyed by tool id: Mastra's HTTP routes serve each. */
export const renderTools = Object.fromEntries(
  registry.map((chart) => [renderToolId(chart), renderTool(chart)])
);
