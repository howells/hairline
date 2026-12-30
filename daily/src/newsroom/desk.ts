// The chart desk. It takes the morning's pitches to public data and files the
// first that holds up and is interesting enough. It picks the question and
// writes the words; every number comes from a query it wrote, run by the
// database.
import { createAI } from "agents/models/ai-sdk";
import { generateText, isStepCount, tool } from "ai";
import type { LanguageModel } from "ai";
import { z } from "zod";

import { optionsSchema } from "../../../src/edition/payload";
import type { Story } from "../story";
import { browseDrawings, browseSchema, drawingId, menu } from "./catalog";
import { checkDrawings, composeChart } from "./chart";
import { readBy, select } from "./datasets";
import type { Datasets, Row } from "./datasets";
import { unsupportedNumbers } from "./figures";
import { reviewStory } from "./interest";
import { bestPitches, TASTE } from "./pitches";
import { sourceTools } from "./sources";

const MODEL = "@cf/deepseek-ai/deepseek-v4.1-flash-1214";

/**
 * What one run may use. At MODEL's prices (30 cents a million tokens in, $1.20
 * out) this and the pitches hold a run to about 15 cents. RUNS_A_MONTH in
 * editions.ts holds the month.
 */
const MAX_STEPS = 36;
const MAX_TOKENS = 320_000;

/** From here on it may only look at what it has and file. */
const WRAP_UP_TOKENS = 220_000;

const RESEARCH = `${TASTE}

You have today's pitches, best first. Each is the headline it hopes to print and a plan. The headline is a guess until the data bears it out. File one only if the data turns up something worth showing. You may finish without filing.

How to work:
1. Start with the best pitch. Find the article or ids first, then fetch. If three calls haven't produced its data, or the result is dull, drop it for good and take the next. After two dropped pitches, take one whose source always answers (wildlife sightings, page views, weather, electricity). A better question may turn up in a table on the way; follow it.
2. Look at results with run-query (SQLite). Do every sum in SQL: ages, shares, averages, rankings. Table cells are text unless they are plain numbers, so pull numbers and dates out with substr, instr, replace and CAST, and check that every row survived. No rowid, and at most 5 terms in a UNION: use VALUES or CASE for more.
3. Check the claim. Is it exactly true of these numbers? Is something missing, double-counted or defined oddly? Compare like with like.
4. Never type a name, date or number from memory into the SQL. Select the comparison group by the rule the reader is told. If you claim all years above a threshold, query that threshold instead of naming years by hand.
5. Cover the words. Can you point to the surprise in the chart? If the story is how late something happened, show dates or durations. Annual totals cannot show that. Drop a pitch if its best fact is a footnote to an ordinary list.
6. File with file-story when you have something odd, true and visible. Fix any problems it reports. On rejection, follow its advice. Never dress up a rejected fact with livelier words. You have room for about 25 calls. Keep results small.

The words:
- Headline: a plain, dry sentence stating the odd fact, one a reader needs no chart to follow, under 65 characters, sentence case, no full stop, question, pun or colon. American spelling.
- Standfirst: one or two short sentences saying what is counted and what to compare it with. No opinion, no "surprisingly".
- Every number in the words must be in the chart's rows, or in the results of a figures query. Write numbers as digits. Don't claim a cause the data can't show.

Draw the discovery:
- Choose the visual comparison the reader needs. Use browse-drawings by job or shape for alternatives, then by ids for SQL aliases, options and phone limits. Once you have a shortlist, try the drawings together on the same SELECT with run-query before looking up more. Choose the one that reveals the discovery most clearly. File its exact id.
- Read the recent editions. Prefer a different treatment when it reveals the point at least as well. Never manufacture variety. If all you have is another ordinary ranking, look for a better question in the data or stop.
- A static picture must show the point without hover or playback. A race shows its final ranking. Name important dates, groups and units in the picture. Keep names short and sort in SQL. Every plotted value, target, event and membership flag must come from the source or a calculation over it. Never infer a whole from an incomplete list.

Hairline by data shape:
${menu}`;

const CHECK = `You check facts for a daily chart. You are given a headline, a standfirst, the SQL that drew the chart, its rows, and samples of the data it read. Decide whether it can be published.

Object only if:
- the headline or standfirst is not exactly what the rows show, or a reader would take it to mean something the rows don't show
- the SQL counts something wrongly: rows dropped or counted twice, values typed in by hand that the data doesn't contain, unlike things compared, a group merged or left out without the standfirst saying so, or a handpicked list passed off as every qualifying result
- a figure is implausible against what you know well
- the headline makes light of recent death, disaster, war, crime or illness
- a reader could not tell from the words what is being counted
- whyToday is not a real tie to the date given, or is false

Don't object to taste, style or things you merely can't confirm. Answer with the single word PASS, or with one line for each objection saying what to change.`;

/** A second reading by a model that didn't write it: its objections, or none. */
const objections = async (
  model: LanguageModel,
  filed: string
): Promise<string[]> => {
  const { text } = await generateText({
    instructions: CHECK,
    maxOutputTokens: 12_000,
    model,
    prompt: filed,
  });

  const verdict = text.trim();

  if (verdict === "") {
    throw new Error("The fact check came back empty.");
  }

  return verdict === "PASS"
    ? []
    : verdict.split("\n").filter((line) => line.trim() !== "");
};

const filingSchema = z.object({
  drawing: drawingId.describe("The exact drawing id from browse-drawings."),
  figures: z
    .array(z.string())
    .max(4)
    .describe(
      "Extra SELECTs that work out numbers used in the words but not in the chart. Usually empty."
    ),
  headline: z.string().max(70),
  options: optionsSchema,
  sourceNote: z
    .string()
    .max(160)
    .describe(
      'What the data is and the period it covers: "Views of each film’s English Wikipedia article, December 24, 2025 to December 23, 2026."'
    ),
  sql: z.string().max(6000),
  standfirst: z.string().max(200),
  whyToday: z
    .string()
    .max(140)
    .describe(
      "What ties it to today, for the editor: December 25 is the anniversary of William I's coronation."
    ),
});

type Filing = z.infer<typeof filingSchema>;

/** The story a filing makes, or what is wrong with it. */
const checkFiling = async (
  filing: Filing,
  desk: {
    datasets: Datasets;
    date: string;
    model: LanguageModel;
    run: (sql: string) => Promise<Row[]>;
  }
): Promise<{ problems: string[] } | { story: Story }> => {
  const { drawing, headline, options, sourceNote, sql, standfirst, whyToday } =
    filing;

  const rows = await desk.run(sql);
  const composed = composeChart(drawing, rows, options);

  if (!composed.ok) {
    return { problems: composed.problems };
  }

  const figures = await Promise.all(filing.figures.map(desk.run));

  const unsupported = unsupportedNumbers(`${headline} ${standfirst}`, [
    ...rows,
    ...figures.flat(),
  ]);

  if (unsupported.length > 0) {
    return {
      problems: [
        `No query result has these numbers from the words: ${unsupported.join(", ")}. Correct them, or add a figures query that works them out.`,
      ],
    };
  }

  const read = readBy(desk.datasets, sql);
  const [[, { source }]] = read;

  const problems = await objections(
    desk.model,
    JSON.stringify({
      date: desk.date,
      drawing,
      headline,
      options,
      rows,
      samples: read.map(([dataset, { rows: all, source: from }]) => ({
        dataset,
        rowCount: all.length,
        rows: all.slice(0, 5),
        source: from.title,
      })),
      sourceNote,
      sql,
      standfirst,
      unitNote: options.unitNote,
      whyToday,
    })
  );

  return problems.length > 0
    ? { problems }
    : {
        story: {
          chart: composed.chart,
          headline,
          query: sql,
          source: { ...source, note: sourceNote },
          standfirst,
          whyToday,
        },
      };
};

const queryTool = (run: (sql: string) => Promise<Row[]>) =>
  tool({
    description:
      "Run one SELECT (SQLite) over the datasets you have fetched, each a table under its own name. Returns up to 40 rows. Optionally test proposed drawings on all rows before filing.",
    execute: async ({ sql, drawings }) => {
      try {
        const rows = await run(sql);

        return {
          drawings:
            drawings === undefined ? undefined : checkDrawings(rows, drawings),
          rowCount: rows.length,
          rows: rows.slice(0, 40),
        };
      } catch (error) {
        return { error: String(error).slice(0, 600) };
      }
    },
    inputSchema: z.object({
      drawings: z
        .array(filingSchema.pick({ drawing: true, options: true }))
        .min(1)
        .max(8)
        .optional(),
      sql: filingSchema.shape.sql,
    }),
  });

const spent = (steps: { usage: { totalTokens?: number } }[]) =>
  steps.reduce((sum, { usage }) => sum + (usage.totalTokens ?? 0), 0);

/** A completed search can turn up nothing worth sending. Failures still throw. */
export const findStory = async (
  env: Pick<Env, "AI" | "SCRATCH">,
  date: string,
  brief: string
): Promise<Story | undefined> => {
  const datasets: Datasets = new Map();
  const accepted: { interest: number; story: Story }[] = [];
  let filingError: string | undefined;

  const run = async (sql: string) => await select(env.SCRATCH, datasets, sql);

  const model = createAI({ binding: env.AI })(MODEL);

  const pitches = await bestPitches(env.AI, model, brief);

  if (pitches.length === 0) {
    return undefined;
  }

  const result = await generateText({
    instructions: RESEARCH,
    maxOutputTokens: 8000,
    model,
    prepareStep: ({ steps }) => {
      // Reserve the next step for the data once the desk has full contracts.
      const wrappingUp = spent(steps) > WRAP_UP_TOKENS;

      const hasGuides =
        datasets.size > 0 &&
        steps
          .at(-1)
          ?.staticToolResults.some(
            (r) =>
              r.toolName === "browse-drawings" &&
              r.input.ids !== undefined &&
              r.output.drawings !== undefined
          );

      return wrappingUp || hasGuides === true
        ? {
            activeTools: ["file-story", "run-query"],
            instructions: `${RESEARCH}\n\n${wrappingUp ? "Time is nearly up. Use only what you have." : "Test the shortlist against the data now. Include drawings in run-query or file a choice."} Finish without filing if nothing qualifies.`,
          }
        : undefined;
    },
    prompt: `${brief}\n\nToday's pitches, best first:\n${pitches.map(({ headline, plan }) => `- ${headline} | ${plan}`).join("\n")}`,
    stopWhen: [
      isStepCount(MAX_STEPS),
      () => accepted.length > 0,
      ({ steps }) => spent(steps) > MAX_TOKENS,
    ],
    tools: {
      ...sourceTools(datasets),
      "browse-drawings": tool({
        description:
          "Find alternatives by question or shape. Pass ids for full contracts, SQL aliases and phone guidance.",
        execute: async (input) => browseDrawings(input),
        inputSchema: browseSchema,
      }),
      "file-story": tool({
        description:
          "File the drawing id and SQL that proves the headline. Use the column names and options in its contract.",
        execute: async (filing) => {
          try {
            const checked = await checkFiling(filing, {
              datasets,
              date,
              model,
              run,
            });

            if ("problems" in checked) {
              return checked;
            }

            const review = await reviewStory(env.AI, checked.story);
            filingError = undefined;

            if (review.filed === true) {
              accepted.push({
                interest: review.interest,
                story: checked.story,
              });
            }

            return review;
          } catch (error) {
            filingError = String(error).slice(0, 600);

            return { problems: [filingError] };
          }
        },
        inputSchema: filingSchema,
      }),
      "run-query": queryTool(run),
    },
  });

  const [best] = accepted.toSorted((a, b) => b.interest - a.interest);
  const calls = result.steps.flatMap((step) => step.staticToolResults);

  console.log(
    JSON.stringify({
      event: "desk-run",
      filed: best?.story.headline ?? null,
      finish: result.finishReason,
      pitches,
      steps: calls.map(({ input, output, toolName }) => ({
        input,
        output: JSON.stringify(output).slice(0, 400),
        toolName,
      })),
      usage: result.usage,
    })
  );

  if (best === undefined && filingError !== undefined) {
    throw new Error(filingError);
  }

  if (best === undefined && result.finishReason === "length") {
    throw new Error("The desk ran out of output before finishing its search.");
  }

  if (result.finishReason === "error") {
    throw new Error("The desk could not finish its search.");
  }

  // A source can fail while the desk goes on to find another. Report the
  // failure when the desk never got any data to judge.
  if (datasets.size === 0) {
    for (const { output } of calls) {
      if ("error" in output) {
        throw new Error(output.error);
      }
    }
  }

  return best?.story;
};
