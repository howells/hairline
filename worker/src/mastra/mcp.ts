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
      "Engraved charts from data: list the charts, load one chart's schema, draw it.",
    id: "hairline",
    instructions:
      "Use select-chart with a question and source rows. Respect none. Only render a chart result with render-chart. A compose result guides a React author. For a known chart use list-charts and get-chart-tool. Optional suggest-chart uses a model to interpret a brief and match column names.",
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
