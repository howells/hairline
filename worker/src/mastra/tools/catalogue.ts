// Lazy loading for MCP clients. Sending every chart's render tool up front
// costs 7-12 KB of schema per chart, so MCP lists these two instead: one hands
// over a single chart's exact input schema, the other validates against that
// same Zod schema and draws.
import { getChart } from "@howells/hairline/schema";
import type { ChartEntry } from "@howells/hairline/schema";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { exampleFor } from "../../../../examples";
import { browse } from "../../../../src/gallery/catalog";
import { orProblem, pointerOfPath, problem } from "../problem";
import type { Failed, InvalidField } from "../problem";
import {
  drawChart,
  kindSchema,
  renderedSchema,
  renderInputSchema,
  renderToolId,
} from "./charts";

// kindSchema already limits `kind` to registered charts; this covers a
// registry that changes under a running Worker.
const chartOf = (kind: string): ChartEntry | Failed =>
  getChart(kind) ?? {
    problem: problem("chart-not-found", {
      detail: `No chart of kind "${kind}".`,
      is_retriable: false,
      suggestions: ["Call list-charts for the kinds."],
    }),
  };

const bounds = z.object({ min: z.number(), max: z.number() });

export const getChartTool = createTool({
  description:
    "Get a working render-chart call, exact input schema, limits, gallery treatments and phone guidance for one kind. Use the example to learn the structure. Replace its figures with the user's data.",
  execute: async ({ kind }) => {
    const chart = chartOf(kind);

    if ("problem" in chart) {
      return chart;
    }

    return {
      description: `${chart.whenToUse} ${chart.dataShape} Limits and cautions. ${chart.whenNotToUse}`,
      example: {
        kind: chart.kind,
        input: { payload: exampleFor(chart.kind), width: 720 },
      },
      limits: chart.limits,
      variants: browse({}).flatMap(
        ({
          id,
          title,
          kind: variant,
          question,
          shape,
          input,
          values,
          look,
          phone,
        }) =>
          variant === chart.kind
            ? [{ id, title, question, shape, input, values, look, phone }]
            : []
      ),
      inputSchema: z.toJSONSchema(renderInputSchema(chart), { io: "input" }),
      kind: chart.kind,
      tool: renderToolId(chart),
    };
  },
  id: "get-chart-tool",
  inputSchema: z.object({ kind: kindSchema }),
  mcp: {
    annotations: {
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      readOnlyHint: true,
      title: "Get a chart’s schema and example",
    },
  },
  outputSchema: orProblem(
    z.object({
      description: z.string(),
      example: z.object({
        kind: z.string(),
        input: z.object({
          payload: z.record(z.string(), z.unknown()),
          width: z.number(),
        }),
      }),
      limits: z.object({ categories: bounds.optional(), series: bounds }),
      variants: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          shape: z.string(),
          question: z.string(),
          input: z.string(),
          values: z.string(),
          phone: z.string(),
          look: z.string(),
        })
      ),
      inputSchema: z
        .record(z.string(), z.unknown())
        .describe("JSON Schema for render-chart's `input`."),
      kind: z.string(),
      tool: z
        .string()
        .describe(
          "The same chart's own render tool over HTTP: POST /api/tools/<tool>/execute."
        ),
    })
  ),
});

export const renderChart = createTool({
  description:
    "Draw any kind returned by list-charts with {kind, input: {payload, width}}. Use get-chart-tool for the exact fields or pass a select-chart result through unchanged. For custom input or a field error, check get-chart-tool for this kind. The default response includes a url to share. It encodes the data, so use only public data. Request format 'document' only for standalone HTML.",
  execute: async ({ input, kind }) => {
    const chart = chartOf(kind);

    if ("problem" in chart) {
      return chart;
    }

    const parsed = renderInputSchema(chart).safeParse(input);

    if (!parsed.success) {
      const fields: InvalidField[] = parsed.error.issues.map((issue) => ({
        code: issue.code,
        message: issue.message,
        pointer: pointerOfPath(["input", ...issue.path.map(String)]),
      }));

      return {
        problem: problem("invalid-input", {
          detail: `The input does not match the ${kind} schema: ${fields.map((f) => `${f.pointer} ${f.message}`).join("; ")}`,
          invalid_fields: fields,
          is_retriable: false,
          suggestions: [
            `Fix the fields in invalid_fields and call render-chart again; get-chart-tool returns the ${kind} schema.`,
          ],
        }),
      };
    }

    return await drawChart(chart, parsed.data);
  },
  id: "render-chart",
  inputSchema: z.object({
    input: z
      .record(z.string(), z.unknown())
      .describe(
        "The render input, matching get-chart-tool's inputSchema for this kind."
      ),
    kind: kindSchema,
  }),
  mcp: {
    annotations: {
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      readOnlyHint: true,
      title: "Draw a chart",
    },
  },
  outputSchema: orProblem(renderedSchema),
});
