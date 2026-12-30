// What the MCP server lists: the index, selector, schema loader and one render tool,
// so a client receives one chart's schema only when it picks that chart.
import type { ToolsInput } from "@mastra/core/agent";
import { MCPServer } from "@mastra/mcp";
import { CfWorkerJsonSchemaValidator } from "@modelcontextprotocol/server/validators/cf-worker";

import { isFailed } from "./problem";
import { getChartTool, renderChart } from "./tools/catalogue";
import { listCharts } from "./tools/charts";
import { selectChartTool } from "./tools/selection";

export const catalogueTools = {
  "get-chart-tool": getChartTool,
  "list-charts": listCharts,
  "render-chart": renderChart,
  "select-chart": selectChartTool,
};

/**
 * The server, served at /api/mcp/hairline/mcp. Call it inside `new Mastra()`:
 * MCPServer draws random bytes, which Workers forbid at module load. It takes
 * CfWorkerJsonSchemaValidator because the default (Ajv) generates code, which
 * Workers also forbid.
 */
export const hairlineServer = (tools: ToolsInput) =>
  new MCPServer({
    description:
      "Choose and draw an engraved Hairline chart from a question and data.",
    id: "hairline",
    instructions:
      "Use only shareable data. Chart links contain the input. Browse the full library with list-charts filtered by shape, job or rows. Call get-chart-tool({kind}) for the schema, example, variants and phone advice. Replace example figures with the user's observations. For simple comparison, change, trend, relationship or uncertainty briefs, select-chart is a shortcut. Draw with render-chart({kind, input:{payload,width}}). Check labels and values at 720 and 342 pixels. Share url when present. If the evidence does not support a chart, explain why and stop. For custom React work use list-charts({kitRole}). Only suggest-chart calls a model.",
    jsonSchemaValidator: new CfWorkerJsonSchemaValidator(),
    legacy: "stateless",
    name: "Hairline",
    // A tool that returns { problem } failed: say so, with the problem as
    // both the text and the structured content.
    toolResult: {
      transform: ({ output }) =>
        isFailed(output)
          ? {
              content: [{ text: JSON.stringify(output.problem), type: "text" }],
              isError: true,
              structuredContent: { problem: output.problem },
            }
          : undefined,
    },
    tools,
    version: "0.1.0",
  });
