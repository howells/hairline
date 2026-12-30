// What agents read, from the registry: the details block at the top of
// llms.txt, and the Markdown form of the site's own components, so the .md
// mirror and llms-full.txt carry each props table as a table.
import type { ChartEntry } from "@howells/hairline/schema";
import type { ComponentMarkdown } from "blume";
import { z } from "zod";

/** The llms.txt details: when to reach for Hairline, and every kind with its JSON Schema. */
export const agentDetails = (registry: readonly ChartEntry[]) =>
  [
    "Hairline (`@howells/hairline`) is an engraved chart library for React. Reach for it when a page, a slide or an export needs one of the charts below in a fixed house style, drawn from validated JSON. Install it with `npm install @howells/hairline react react-dom`.",
    "[Choose a chart](https://hairline.danielhowells.com/docs/choosing) or read the [Hairline skill](https://hairline.danielhowells.com/.well-known/agent-skills/hairline/SKILL.md).",
    "Connect to [Hairline MCP](https://hairline-mcp.daniel-0c0.workers.dev/api/mcp/hairline/mcp) over Streamable HTTP without a key. Keep private data local. Chart links contain the input.",
    "Call `select-chart` with a question and source rows in `brief`. For `chart`, send the primary choice to `render-chart` as `{kind, input: {payload, width}}` and share the returned `url`. For `none`, explain why and stop. A `compose` plan is for React authors.",
    "For a known chart, use `list-charts` and `get-chart-tool` to check the kind and its schema. The gallery also includes React examples that require code.",
    "`@howells/hairline/json-schema/index.json` lists every registered kind and its schema file. Supply real data for every chart.",
    "For a known kind, validate with `getChart(kind).validate(payload)` from `@howells/hairline/schema`. Check the rendered numbers and labels at desktop and phone widths.",
    "Every chart in the registry:",
    registry
      .map(
        (chart) =>
          `- \`${chart.kind}\` (${chart.component}): import \`@howells/hairline/${chart.kind}\`, JSON Schema \`@howells/hairline/json-schema/${chart.kind}.json\`. Jobs: ${chart.jobs.join(", ")}. ${chart.whenToUse}`
      )
      .join("\n"),
  ].join("\n\n");

const Rows = z.array(
  z.object({
    description: z.string(),
    name: z.string(),
    required: z.boolean(),
    type: z.string(),
  })
);

/** A table cell: pipes escaped, so a union type stays in its column. */
const cell = (text: string) => text.replaceAll("|", String.raw`\|`);

/** <Props rows={…}> as a Markdown table. */
const props: ComponentMarkdown = (context) => {
  const rows = Rows.parse(context.props.rows);

  return [
    "| Prop | Type | Required | Description |",
    "| --- | --- | --- | --- |",
    ...rows.map(
      (row) =>
        `| \`${row.name}\` | \`${cell(row.type)}\` | ${row.required ? "yes" : "no"} | ${cell(row.description)} |`
    ),
  ].join("\n");
};

/** The live chart has no Markdown form; the code under it is the example. */
const chartExample: ComponentMarkdown = () => "";

export const markdownComponents = {
  ChartExample: chartExample,
  Props: props,
};
