// Exercise every tool over Streamable HTTP. Inject only Workers AI responses.
import { createServer } from "node:http";
import type { Server } from "node:net";

import { registry } from "@howells/hairline/schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import gallery from "../../src/gallery/charts.json";
import { suggestChart } from "../src/mastra/agents/chartist";
import { catalogueTools, hairlineServer } from "../src/mastra/mcp";
import { env } from "./cloudflare-workers";

const json = z.json();

type Json = z.infer<typeof json>;

interface JsonObject {
  [key: string]: Json;
}

const addressSchema = z.object({ port: z.number() });

const rpcSchema = z.object({ result: z.unknown() });

const toolsSchema = z.object({
  tools: z.array(
    z.object({
      annotations: z.looseObject({}),
      name: z.string(),
      outputSchema: z.unknown(),
    })
  ),
});

const callSchema = z.object({
  content: z.array(z.object({ text: z.string() })),
  isError: z.boolean().optional(),
  structuredContent: z.looseObject({}).optional(),
});

const chartsSchema = z.object({
  charts: z.array(z.object({ kind: z.string() })),
});

const inputSchemaResultSchema = z.object({
  inputSchema: z.object({ properties: z.looseObject({}) }),
});

const htmlResultSchema = z.object({ html: z.string() });

const answer = (content: string) =>
  env.AI.run.mockResolvedValueOnce(
    Response.json({
      choices: [
        { finish_reason: "stop", message: { content, role: "assistant" } },
      ],
    })
  );

describe("hairline MCP server", () => {
  let http: Server;
  let endpoint: string;
  let id = 0;

  beforeAll(async () => {
    const server = hairlineServer({
      ...catalogueTools,
      "suggest-chart": suggestChart,
    });

    http = createServer((req, res) => {
      void server.startHTTP({
        httpPath: "/mcp",
        req,
        res,
        url: new URL(req.url ?? "/", endpoint),
      });
    });
    await new Promise<void>((resolve) => {
      http.listen(0, resolve);
    });
    endpoint = `http://localhost:${addressSchema.parse(http.address()).port}/mcp`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      http.close(() => {
        resolve();
      });
    });
  });

  const version = "2026-07-28";

  const rpc = async (
    method: "server/discover" | "tools/call" | "tools/list",
    params?: { arguments: JsonObject; name: string }
  ) => {
    id += 1;

    const response = await fetch(endpoint, {
      body: JSON.stringify({
        id,
        jsonrpc: "2.0",
        method,
        params: {
          ...params,
          _meta: {
            "io.modelcontextprotocol/clientCapabilities": {},
            "io.modelcontextprotocol/protocolVersion": version,
          },
        },
      }),
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-method": method,
        "mcp-protocol-version": version,
        ...(params && { "mcp-name": params.name }),
      },
      method: "POST",
    });

    const text = await response.text();
    const line = text.split("\n").find((l) => l.startsWith("data: "));
    const body: unknown = JSON.parse(line === undefined ? text : line.slice(6));

    return rpcSchema.parse(body).result;
  };

  const call = async (name: string, args: JsonObject) =>
    callSchema.parse(await rpc("tools/call", { arguments: args, name }));

  it("explains the data boundary and how to draw a selection on discovery", async () => {
    const discovery = await rpc("server/discover");

    expect(discovery).toMatchObject({
      instructions: expect.stringContaining("Chart links contain the input"),
      supportedVersions: expect.arrayContaining([version]),
    });
    expect(discovery).toMatchObject({
      instructions: expect.stringMatching(/select-chart.*render-chart/u),
    });
  });

  it("lists all five tools, each with annotations and an output schema", async () => {
    const { tools } = toolsSchema.parse(await rpc("tools/list"));

    expect(tools).toHaveLength(5);
    expect(tools.map((t) => t.name)).toStrictEqual(
      expect.arrayContaining([
        "get-chart-tool",
        "list-charts",
        "render-chart",
        "select-chart",
        "suggest-chart",
      ])
    );

    for (const tool of tools) {
      expect(tool.annotations).toMatchObject({
        destructiveHint: false,
        readOnlyHint: true,
      });
      expect(tool.outputSchema).toBeDefined();
    }
  });

  it("lists every registered chart", async () => {
    const result = await call("list-charts", {});
    const { charts } = chartsSchema.parse(result.structuredContent);

    expect(charts.map((c) => c.kind)).toStrictEqual(
      registry.map((chart) => chart.kind)
    );
    expect(result.isError).toBe(false);
  });

  it("finds maps by shape, job and observation count without calling a model", async () => {
    const result = await call("list-charts", {
      shape: "regions",
      job: "spatial",
      rows: 6,
    });

    const { charts } = chartsSchema.parse(result.structuredContent);

    expect(charts.map((c) => c.kind)).toStrictEqual([
      "us-choropleth",
      "world-choropleth",
    ]);

    const none = await call("list-charts", { shape: "regions", rows: 300 });

    expect(none.structuredContent).toMatchObject({ charts: [] });
  });

  it("distinguishes a React part from a renderable kind", async () => {
    const result = await call("list-charts", { kitRole: "mark" });

    expect(result.structuredContent).toMatchObject({
      charts: [],
      parts: expect.arrayContaining([
        expect.objectContaining({
          parts: expect.arrayContaining(["Stem"]),
          input: expect.any(String),
          constraint: expect.any(String),
        }),
      ]),
    });

    const wrong = await call("list-charts", {
      kitRole: "mark",
      job: "magnitude",
    });

    expect(wrong.isError).toBe(true);
  });

  const exampleSchema = z.object({
    example: z.object({
      kind: z.string(),
      input: z.object({
        payload: z.record(z.string(), json),
        width: z.number(),
      }),
    }),
    variants: z.array(
      z.object({
        id: z.string(),
        input: z.string().min(1),
        values: z.string().min(1),
      })
    ),
  });

  it.each(registry.map((chart) => chart.kind))(
    "replays the %s example across the MCP boundary",
    async (kind) => {
      const lookup = await call("get-chart-tool", { kind });

      const { example, variants } = exampleSchema.parse(
        lookup.structuredContent
      );

      expect(example.kind).toBe(kind);
      expect(variants.map((v) => v.id)).toStrictEqual(
        gallery.flatMap((v) => (v.kind === kind ? [v.id] : []))
      );

      const result = await call("render-chart", example);

      expect(result.isError).toBe(false);

      const { html } = htmlResultSchema.parse(result.structuredContent);

      expect(html).toContain("<svg");
      expect(html).toContain("<table");
    }
  );

  it("gives a usable React import for a map with no individual subpath", async () => {
    const lookup = await call("get-chart-tool", { kind: "us-choropleth" });
    const { example } = exampleSchema.parse(lookup.structuredContent);

    const result = await call("render-chart", {
      ...example,
      input: { ...example.input, format: "react" },
    });

    const { code } = z
      .object({ code: z.string() })
      .parse(result.structuredContent);

    expect(code).toContain('import { drawers } from "@howells/hairline/draw"');
    expect(code).toContain('drawers["us-choropleth"](payload)');
    expect(code).toContain('"state": "CA"');
  });

  const brief = {
    periods: ["2019", "2025"],
    question: "overtake",
    rows: [
      { after: 5.99, before: 8.85, label: "Tate" },
      { after: 6.44, before: 6.24, label: "British Museum" },
    ],
    subject: "Tate",
    unit: "Visits in millions",
  };

  it("selects a crossing, then draws the original source rows over MCP", async () => {
    const choice = await call("select-chart", { brief });

    const { primary } = z
      .object({
        primary: z.object({
          kind: z.string(),
          payload: z.record(z.string(), json),
        }),
        result: z.literal("chart"),
      })
      .parse(choice.structuredContent);

    expect(primary.kind).toBe("slope");
    expect(primary.payload.rows).toStrictEqual([
      { from: 8.85, name: "Tate", to: 5.99 },
      { from: 6.24, name: "British Museum", to: 6.44 },
    ]);

    const drawn = await call("render-chart", {
      input: { payload: primary.payload, width: 342 },
      kind: primary.kind,
    });

    expect(drawn.isError).toBe(false);
    expect(drawn.content[0].text).toContain("British Museum");
  });

  const source = {
    point: "Which museum overtook Tate?",
    rows: brief.rows.map((row) => ({
      "2019": row.before,
      "2025": row.after,
      group: row.label,
    })),
    unit: brief.unit,
  };

  it("runs Chartist with just a field mapping and reads the original values", async () => {
    answer(
      JSON.stringify({
        fields: { after: "2025", before: "2019", label: "group" },
        question: "overtake",
        subject: "Tate",
      })
    );
    const result = await call("suggest-chart", source);

    expect(env.AI.run.mock.calls.at(-1)?.[1]).toMatchObject({
      chat_template_kwargs: { enable_thinking: false },
      max_tokens: 1024,
      temperature: 0,
    });

    const messages = JSON.stringify(env.AI.run.mock.calls.at(-1)?.[1].messages);

    expect(messages).not.toContain("British Museum");
    expect(messages).not.toContain("8.85");
    expect(result.isError).toBe(false);
    expect(result.structuredContent).toMatchObject({
      primary: {
        kind: "slope",
        payload: {
          rows: [
            { from: 8.85, name: "Tate", to: 5.99 },
            { from: 6.24, name: "British Museum", to: 6.44 },
          ],
        },
      },
      result: "chart",
    });
  });

  it("reports an empty model answer as a tool failure", async () => {
    answer("");
    const result = await call("suggest-chart", source);

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      problem: { status: 502 },
    });
  });

  it("returns a decline as an answer, and a composition only for an author", async () => {
    const none = await call("select-chart", {
      brief: { ...brief, subject: "British Museum" },
    });

    expect(none.isError).toBe(false);
    expect(none.structuredContent).toMatchObject({
      reason: expect.stringContaining("reversed"),
      result: "none",
    });

    const custom = {
      question: "peak-and-run",
      series: [
        [
          { date: "2020-07-01", value: 30 },
          { date: "2020-07-02", value: 23 },
        ],
        [
          { date: "2021-07-01", value: 27 },
          { date: "2021-07-02", value: 26 },
        ],
      ],
      threshold: 25,
      unit: "°C",
    };

    const plan = await call("select-chart", { brief: custom, target: "react" });

    expect(plan.structuredContent).toMatchObject({
      bindings: custom,
      parts: expect.arrayContaining(["Bar", "Tick"]),
      result: "compose",
    });

    const stock = await call("select-chart", { brief: custom });

    expect(stock.structuredContent).toMatchObject({
      result: "none",
    });
  });

  it("hands over one chart's input schema", async () => {
    const result = await call("get-chart-tool", { kind: "rung-bars" });
    const parsed = inputSchemaResultSchema.parse(result.structuredContent);
    const { properties } = parsed.inputSchema;

    expect(Object.keys(properties)).toStrictEqual(
      expect.arrayContaining(["payload", "format", "theme"])
    );
  });

  it("draws a fragment that links its stylesheet", async () => {
    const result = await call("render-chart", {
      input: { payload: { data: [{ label: "Mars", value: 2 }] } },
      kind: "rung-bars",
    });

    expect(result.isError).toBe(false);
    expect(result.structuredContent).toMatchObject({
      format: "fragment",
      stylesheet: "https://hairline.test/hairline.css",
    });
    expect(htmlResultSchema.parse(result.structuredContent).html).toContain(
      "<svg"
    );
  });

  it("returns a problem naming each field at fault", async () => {
    const result = await call("render-chart", {
      input: { payload: { data: [{ label: "A", value: "x" }] } },
      kind: "rung-bars",
    });

    const details: unknown = JSON.parse(result.content[0]?.text ?? "{}");

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      problem: { status: 422 },
    });
    expect(details).toMatchObject({
      invalid_fields: [
        { code: "invalid_type", pointer: "input.payload.data[0].value" },
      ],
      is_retriable: false,
      status: 422,
    });
  });

  it("rejects a kind that is not registered", async () => {
    const result = await call("render-chart", { input: {}, kind: "pie" });

    expect(result.isError).toBe(true);
  });
});
