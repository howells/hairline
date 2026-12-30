import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { SQLInputValue } from "node:sqlite";

import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { runMorning } from "../src/morning";
import type { Story } from "../src/story";

// Run the real edition queries, including the one-live-edition constraint.
const migration = readFileSync(
  path.join(import.meta.dirname, "../migrations/0001_editions.sql"),
  "utf-8"
);

const Database = vi.fn<new () => D1Database>();
const Browser = vi.fn<new () => BrowserRun>();
const Models = vi.fn<new () => Ai>();

const binding = (db: DatabaseSync) =>
  Object.assign(new Database(), {
    prepare(sql: string) {
      const statement = db.prepare(sql);

      const bind = (...values: (SQLInputValue | ArrayBuffer)[]) => {
        const args = values.map((v) =>
          v instanceof ArrayBuffer ? new Uint8Array(v) : v
        );

        return {
          all: () => ({ results: statement.all(...args) }),
          first: () => statement.get(...args) ?? null,
          run: () => ({ meta: statement.run(...args) }),
        };
      };

      return { ...bind(), bind };
    },
  });

const rows = [
  { label: "2020 season", value: 30 },
  { label: "2005 season", value: 28 },
  { label: "2021 season", value: 21 },
];

const filing = {
  figures: [],
  headline: "2005's 28th tropical storm formed on 30 December; 2020 had 30",
  options: {
    emphasis: "2005 season",
    format: "integer",
    unit: 1,
    unitNote: "Tropical storms",
  },
  question: "compare",
  sourceNote: "Atlantic hurricane seasons",
  sql: "SELECT label, value, formed FROM seasons",
  standfirst: "Zeta was active from 30 December.",
  whyToday: "Zeta formed on this day.",
};

const rating = (interest: number, grim = 0) => ({
  answers: {
    grim: { noul: grim },
    guessable: { noul: 1 - interest },
    level: { score: 3 * interest },
    odd: { noul: interest },
    picture: { noul: interest },
    retold: { noul: interest },
  },
});

const match = (visible: number) => ({
  answers: { visible: { noul: visible } },
});

const say = (content: string) => ({
  finish_reason: "stop",
  message: { content },
});

const call = (
  name: string,
  input: typeof filing | { name: string; sparql: string }
) => ({
  finish_reason: "tool_calls",
  message: {
    tool_calls: [
      {
        function: { arguments: JSON.stringify(input), name },
        id: crypto.randomUUID(),
        type: "function",
      },
    ],
  },
});

type Decision = { fact: string } | Pick<Story, "chart" | "headline">;

type Answer = ReturnType<typeof rating | typeof match>;

const pitch = "An odd storm";

// Only the Worker bindings and outside HTTP calls are simulated. The desk
// still has to fetch, query, fact-check, judge and claim each day's edition.
const capture = (text: string) =>
  Response.json({
    result: { scrape: [{ results: [{ text }] }], screenshot: "iVBORw0KGgo=" },
    success: true,
  });

const morning = (at = "06:00") => {
  vi.setSystemTime(new Date(`2026-12-30T${at}:00Z`));
  const db = new DatabaseSync(":memory:");
  const scratch = new DatabaseSync(":memory:");
  onTestFinished(() => {
    db.close();
    scratch.close();
  });
  db.exec(migration);
  const mail = vi.fn<(body: string) => void>();

  const quickAction = vi
    .fn<() => Promise<Response>>()
    .mockImplementation(async () => capture("clear"));

  const judge = vi.fn<(state: Decision) => Promise<Answer>>();
  const replies: ReturnType<typeof say | typeof call>[] = [];

  const run = async (_model: string, { state }: { state?: Decision }) => {
    if (state !== undefined) {
      return "fact" in state && state.fact === pitch
        ? rating(0.8)
        : await judge(state);
    }

    const reply = replies.shift();

    if (reply === undefined) {
      throw new Error("Unexpected model request");
    }

    return Response.json({ choices: [reply] });
  };

  const env: Env = {
    AI: Object.assign(new Models(), { run }),
    APPROVER_EMAIL: "editor@example.com",
    BROWSER: Object.assign(new Browser(), { quickAction }),
    DB: binding(db),
    PUBLIC_URL: "https://example.com",
    RESEND_API_KEY: "test",
    RESEND_FROM: "daily@example.com",
    RESEND_SEGMENT_ID: "test",
    RESEND_TOPIC_ID: "test",
    SCRATCH: binding(scratch),
    SIGNING_KEY: "test",
  };

  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const host = new URL(url instanceof Request ? url.url : url).hostname;

    if (host === "api.resend.com") {
      mail(await new Response(init?.body).text());

      return Response.json({ id: "email" });
    }

    if (host === "query.wikidata.org") {
      return Response.json({
        results: {
          bindings: rows.map(({ label, value }) => ({
            formed: { value: label === "2005 season" ? "30 December" : "" },
            label: { value: label },
            value: {
              datatype: "http://www.w3.org/2001/XMLSchema#integer",
              value: String(value),
            },
          })),
        },
      });
    }

    return Response.json({ items: [] });
  });

  const attempt = async (
    headlines = [filing.headline],
    output = `${pitch} | Count the storms`
  ) => {
    const suggestion = say(output);
    replies.push(
      suggestion,
      suggestion,
      call("wikidata", {
        name: "seasons",
        sparql: "SELECT ?label ?value ?formed WHERE {}",
      }),
      ...headlines.flatMap((headline) => [
        call("file-story", { ...filing, headline }),
        say("PASS"),
      ]),
      say("Nothing else worth filing.")
    );

    try {
      await runMorning(env);
    } finally {
      replies.length = 0;
    }
  };

  return {
    attempt,
    judge,
    mail,
    quickAction,
    statuses: () =>
      db
        .prepare("SELECT status FROM editions ORDER BY rowid")
        .all()
        .map(({ status }) => status),
  };
};

describe(runMorning, () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("quietly leaves a day empty after three tries below the bar", async () => {
    const { attempt, judge, mail, quickAction, statuses } = morning();
    judge.mockResolvedValue(rating(0.29));
    await attempt();
    await attempt();
    await attempt();
    await attempt();
    expect(statuses()).toStrictEqual(["rejected", "rejected", "skipped"]);
    expect(judge).toHaveBeenCalledTimes(3);
    expect(quickAction).not.toHaveBeenCalled();
    expect(mail).not.toHaveBeenCalled();
  });

  it("skips quietly if the final timer finds nothing to file", async () => {
    const { attempt, judge, mail, statuses } = morning("10:45");
    await attempt([]);
    expect(statuses()).toStrictEqual(["skipped"]);
    expect(judge).not.toHaveBeenCalled();
    expect(mail).not.toHaveBeenCalled();
  });

  it("reports empty pitch output separately from an editorial skip", async () => {
    const { attempt, mail, quickAction, statuses } = morning();
    await expect(
      attempt([], " | missing headline\nmissing plan | ")
    ).rejects.toThrow("No pitches came back");
    expect(statuses()).toStrictEqual(["failed"]);
    expect(quickAction).not.toHaveBeenCalled();
    expect(mail).not.toHaveBeenCalled();
  });

  it("distinguishes failed data requests from a fruitless search", async () => {
    const { attempt, mail, statuses } = morning();
    vi.mocked(fetch).mockImplementation(async (url) =>
      new URL(url instanceof Request ? url.url : url).hostname ===
      "query.wikidata.org"
        ? new Response("Blocked", { status: 403 })
        : Response.json({ items: [] })
    );

    await expect(attempt([])).rejects.toThrow("403");
    expect(statuses()).toStrictEqual(["failed"]);
    expect(mail).not.toHaveBeenCalled();
  });

  it("rejects a compelling headline when the hook is in an unplotted column", async () => {
    const { attempt, judge, mail, statuses } = morning();
    judge.mockResolvedValueOnce(rating(0.8)).mockResolvedValueOnce(match(0.42));
    await attempt();
    expect(statuses()).toStrictEqual(["rejected"]);
    expect(judge).toHaveBeenLastCalledWith({
      chart: {
        kind: "tick-rows",
        payload: {
          ...filing.options,
          data: rows,
          unitNote: "Tropical storms · 1 per tick",
        },
      },
      headline: filing.headline,
    });
    expect(mail).not.toHaveBeenCalled();
  });

  it("drops a weak filing and requests approval only for a later one passing both checks", async () => {
    const { attempt, judge, mail, quickAction, statuses } = morning();
    judge
      .mockResolvedValueOnce(rating(0.49))
      .mockResolvedValueOnce(rating(0.5))
      .mockResolvedValueOnce(match(0.5));
    const better = "Two Atlantic seasons had at least 28 storms";
    await attempt([filing.headline, better]);
    expect(statuses()).toStrictEqual(["ready"]);
    expect(quickAction).toHaveBeenCalledOnce();
    expect(mail).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining(`For approval: ${better}`)
    );
  });

  it.each(["clipped", "missing", "overlap", "inaccessible"])(
    "skips approval on a %s drawing even after both judges pass",
    async (fit) => {
      const { attempt, judge, mail, quickAction, statuses } = morning("10:45");
      judge
        .mockResolvedValueOnce(rating(0.8))
        .mockResolvedValueOnce(match(0.8));
      quickAction.mockResolvedValueOnce(capture(fit));
      await attempt();
      expect(statuses()).toStrictEqual(["skipped"]);
      expect(mail).not.toHaveBeenCalled();
    }
  );

  it("records a broken capture as a failure, not an editorial decision", async () => {
    const { attempt, judge, mail, quickAction, statuses } = morning();
    judge.mockResolvedValueOnce(rating(0.8)).mockResolvedValueOnce(match(0.8));
    quickAction.mockResolvedValueOnce(capture("missing response"));
    await expect(attempt()).rejects.toThrow("scrape");
    expect(statuses()).toStrictEqual(["failed"]);
    expect(mail).not.toHaveBeenCalled();
  });

  it("fails closed when the chart judge returns an invalid score", async () => {
    const { attempt, judge, mail, statuses } = morning();
    judge.mockResolvedValueOnce(rating(0.9)).mockResolvedValueOnce(match(1.1));
    await expect(attempt()).rejects.toThrow("visible");
    expect(statuses()).toStrictEqual(["failed"]);
    expect(mail).not.toHaveBeenCalled();
  });

  it("reports a broken judge as a failure, never a quiet skip", async () => {
    const { attempt, judge, mail, statuses } = morning();
    judge.mockResolvedValue(rating(0.8, 0.8));
    await attempt();
    await attempt();
    expect(statuses()).toStrictEqual(["rejected", "rejected"]);
    expect(mail).not.toHaveBeenCalled();
    judge
      .mockResolvedValueOnce(rating(0.8))
      .mockRejectedValueOnce(new Error("Judge offline"));
    await expect(attempt()).rejects.toThrow("Judge offline");
    expect(statuses()).toStrictEqual(["rejected", "rejected", "failed"]);
    expect(mail).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("No chart today")
    );
  });
});
