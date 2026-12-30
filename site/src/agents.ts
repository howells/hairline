// What agents read, from the registry: the details block at the top of
// llms.txt, and the Markdown form of the site's own components, so the .md
// mirror and llms-full.txt carry each props table as a table.
import type { ChartEntry } from "@howells/hairline/schema";
import type { ComponentMarkdown } from "blume";
import { z } from "zod";

const entryPoint = (chart: ChartEntry) =>
  chart.standalone === true
    ? `import \`@howells/hairline/${chart.kind}\``
    : `use \`drawers["${chart.kind}"]\` from \`@howells/hairline/draw\``;

/** The llms.txt details: when to reach for Hairline, and every kind with its JSON Schema. */
export const agentDetails = (registry: readonly ChartEntry[]) =>
  [
    "Hairline (`@howells/hairline`) is an engraved chart library for React. Reach for it when a page, a slide or an export needs one of the charts below in a fixed house style, drawn from validated JSON. Install it with `npm install @howells/hairline react react-dom`.",
    "[Choose a chart](https://hairline.danielhowells.com/docs/choosing) or read the [Hairline skill](https://hairline.danielhowells.com/.well-known/agent-skills/hairline/SKILL.md).",
    "Connect to [Hairline MCP](https://hairline-mcp.daniel-0c0.workers.dev/api/mcp/hairline/mcp) over Streamable HTTP without a key. Keep private data local. Chart links contain the input.",
    "Browse the full library with `list-charts` by shape, job or rows. Call `get-chart-tool` for one kind's schema, working example and phone advice. Replace the illustrative values with the supplied data. Pass the result to `render-chart`.",
    "For simple comparisons and daily series, call `select-chart` with a question and source rows in `brief`. For `chart`, send the primary choice to `render-chart` as `{kind, input: {payload, width}}` and share the returned `url`. For `none`, explain why and stop. A `compose` plan is for React authors.",
    "For a custom React composition, call `list-charts` with only `kitRole` to inspect the kit’s building blocks. The server only renders registered kinds.",
    "Before using a local drawer, check the installed `@howells/hairline/json-schema/index.json` for its kind. If the hosted renderer is ahead of your version, use its fragment or document with shareable data. Supply real data for every chart.",
    "For a known kind, validate with `getChart(kind).validate(payload)` from `@howells/hairline/schema`. Check the rendered numbers and labels at desktop and phone widths.",
    "Every chart in the registry:",
    registry
      .map(
        (chart) =>
          `- \`${chart.kind}\` (${chart.component}): ${entryPoint(chart)}, JSON Schema \`@howells/hairline/json-schema/${chart.kind}.json\`. Jobs: ${chart.jobs.join(", ")}. ${chart.whenToUse}`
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
