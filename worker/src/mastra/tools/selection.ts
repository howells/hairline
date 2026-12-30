// A brief is evidence plus a question. No model, geometry or HTML crosses this
// boundary. A decline is a successful answer. Invalid input is a tool error.
import { chartBriefSchema, selectChart } from "@howells/hairline/schema";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { kindSchema } from "./charts";

const candidate = z.object({
  avoid: z.string(),
  kind: kindSchema,
  payload: z.record(z.string(), z.unknown()),
  why: z.string(),
});

export const selectionSchema = z.discriminatedUnion("result", [
  z.object({
    alternatives: z.array(candidate),
    primary: candidate,
    result: z.literal("chart"),
  }),
  z.object({
    avoid: z.string(),
    bindings: z.record(z.string(), z.unknown()),
    channels: z.record(z.string(), z.string()),
    parts: z.array(z.string()).readonly(),
    recipe: z.string(),
    result: z.literal("compose"),
    why: z.string(),
  }),
  z.object({ reason: z.string(), result: z.literal("none") }),
]);

export const selectChartTool = createTool({
  description:
    "Shortcut for the question types below, using the actual rows. For the full library, start with list-charts and get-chart-tool. Use change for gaps and overtake for crossings (subject is the one overtaken). Use trajectory for daily movement, volume only with a meaningful zero. Return primary and alternatives with reasons, or none. Pass a chart to render-chart as {kind, input: {payload}}. Check the drawing at its final sizes. A React composition is an authoring plan only.",
  execute: async ({ brief, target }) => selectChart(brief, target),
  id: "select-chart",
  inputSchema: z.strictObject({
    brief: chartBriefSchema,
    target: z
      .enum(["registry", "react"])
      .optional()
      .describe("Only react permits a custom kit plan. Defaults to registry."),
  }),
  mcp: {
    annotations: {
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      readOnlyHint: true,
      title: "Choose a chart",
    },
  },
  outputSchema: selectionSchema,
});
