// The chart desk. First it pitches odd questions, with no data in hand; then it
// takes the pitches to public data and files the first that holds up. It picks
// the question and writes the words; every number comes from a query it wrote,
// run by the database.
import { createAI } from "agents/models/ai-sdk";
import { generateText, isStepCount, tool } from "ai";
import type { LanguageModel } from "ai";
import { z } from "zod";

import type { Story } from "../story";
import {
  COLUMNS,
  composeChart,
  EDITION_KINDS,
  guideTo,
  optionsSchema,
} from "./chart";
import { readBy, select } from "./datasets";
import type { Datasets, Row } from "./datasets";
import { unsupportedNumbers } from "./figures";
import { sourceTools } from "./sources";

const MODEL = "@cf/deepseek-ai/deepseek-v4.1-flash-1214";

/**
 * What one run may use. At MODEL's prices (30 cents a million tokens in, $1.20
 * out) this holds a run to about 15 cents. RUNS_A_MONTH in editions.ts holds
 * the month.
 */
const MAX_STEPS = 36;
const MAX_TOKENS = 400_000;

/** From here on it may only look at what it has and file. */
const WRAP_UP_TOKENS = 250_000;

const CHARTS = EDITION_KINDS.map((kind) => {
  const { max, whenToUse } = guideTo(kind);

  return `- ${kind} (columns ${COLUMNS[kind].join(", ")}; up to ${max} rows). ${whenToUse}`;
}).join("\n");

const TASTE = `You edit a tiny daily chart in the spirit of Schott's Original Miscellany: the arcane, the precise and the deadpan. One odd, exact fact a day, tied to the date, that a reader repeats at dinner.

What belongs:
- The overlooked corner of a familiar subject, counted with a straight face: which animals have most often been the Downing Street mouser's rival; how long the tenures of popes named Pius ran against those named John; which of the twelve days of Christmas's gifts people look up; how old each James Bond was when he first ordered the drink; the heights of world-record snowmen; the ages at which Doctors Who regenerate.
- Lists nobody thought to rank: official state foods, mascots, patron saints, record vegetables, flags with weapons on them, polar expeditions' dogs, last words, eponymous diseases of trades, chess openings, Eurovision's nul points.
- A straight-faced comparison of two things that never meet.
- A real hook to today's date or this week's news: a feast day, an anniversary, a season, a match, a birthday, an odd story. The reader sees at once why it is today's. No hook, no chart.
- A story, not a league table. "X has the most Y" is a league table; "the oldest Doctor was younger than the youngest pope" is a story.

What doesn't:
- The obvious (snow falls in winter; a film is popular when it comes out), anything a newspaper would run as its lead, totals of views "because it was in the news", national statistics with a moral.
- Real suffering: no recent deaths, disasters, wars, crimes, illness or party politics. If the news is grim, leave it alone and use the calendar.
- Whimsy in the wording. The fact is odd; the sentence is dry.`;

const PITCH = `${TASTE}

Pitch ten questions for today, each answerable from one of these:
- any table in an English Wikipedia article (lists of people, records, winners, episodes, champions, species, kings, buildings, songs). This is the richest source by far.
- Wikidata (dates, ages, heights, counts, places of named things)
- daily views of Wikipedia articles since 2015
- daily weather anywhere since 1940
- iNaturalist wildlife sightings by month
- Great Britain's electricity demand each half hour
- earthquakes, asteroid passes, World Bank yearly country figures

The whole answer must sit in one place: one table, one Wikidata query, or one call to another source. A question that needs facts gathered one by one, from several articles or from your own memory, is no use, however good. At least five must use a Wikipedia table you are sure exists and has the needed columns; at least two must use wildlife sightings, page views, weather or electricity, which always answer. For each give one line: the question, the exact article or source, the comparison that would be charted (5 to 12 named things with one or two numbers each, or a daily series), and the surprise you hope for. Then put the best four first, judged by this: would a well-read person say "I had no idea", and laugh a little? Answer with only the ten lines.`;

const RESEARCH = `${TASTE}

You have today's pitches. Take the best to the data and file one.

How to work:
1. Start with the best pitch. Find the article or ids first, then fetch. If three calls haven't produced its data, or the result is dull, drop it for good and take the next. After two dropped pitches, take one whose source always answers (wildlife sightings, page views, weather, electricity). A better question may turn up in a table on the way; follow it.
2. Look at results with run-query (SQLite). Do every sum in SQL: ages, shares, averages, rankings. Table cells are text unless they are plain numbers, so pull numbers and dates out with substr, instr, replace and CAST, and check that every row survived. No rowid, and at most 5 terms in a UNION: use VALUES or CASE for more.
3. Check the claim. Is it exactly true of these numbers? Is something missing, double-counted or defined oddly? Compare like with like.
4. Never type a name, date or number from memory into the SQL: every value must come out of a dataset, and a filing that breaks this is turned down. If the data isn't in one table or query, the pitch is dead.
5. File with file-story as soon as you have something odd and true. If it comes back with problems, fix them and file again. You have room for about 25 calls; keep results small.

The words:
- Headline: a plain, dry sentence stating the odd fact, one a reader needs no chart to follow, under 65 characters, sentence case, no full stop, question, pun or colon. American spelling.
- Standfirst: one or two short sentences saying what is counted and what to compare it with. No opinion, no "surprisingly".
- Every number in the words must be in the chart's rows, or in the results of a figures query. Write numbers as digits. Don't claim a cause the data can't show.

The charts:
${CHARTS}

Choose the chart whose shape shows the oddity at a glance. dumbbell-queue and slope need two real points for each thing, not a baseline repeated. tick-rows takes labels up to 26 characters, the others 16. Write names as people do, with spaces. Sort in the SQL so the shape reads: usually largest first, or in date order.`;

const CHECK = `You check facts for a daily chart. You are given a headline, a standfirst, the SQL that drew the chart, its rows, and samples of the data it read. Decide whether it can be published.

Object only if:
- the headline or standfirst is not exactly what the rows show, or a reader would take it to mean something the rows don't show
- the SQL counts something wrongly: rows dropped or counted twice, values typed in by hand that the data doesn't contain, unlike things compared, a group merged or left out without the standfirst saying so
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

  return /^\W*PASS\b/u.test(verdict)
    ? []
    : verdict.split("\n").filter((line) => line.trim() !== "");
};

const filingSchema = z.object({
  figures: z
    .array(z.string())
    .max(4)
    .describe(
      "Extra SELECTs that work out numbers used in the words but not in the chart. Usually empty."
    ),
  headline: z.string().max(70),
  kind: z.enum(EDITION_KINDS),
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
  const { headline, kind, options, sourceNote, sql, standfirst, whyToday } =
    filing;

  const rows = await desk.run(sql);
  const composed = composeChart(kind, rows, options);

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
      headline,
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

const spent = (steps: { usage: { totalTokens?: number } }[]) =>
  steps.reduce((sum, { usage }) => sum + (usage.totalTokens ?? 0), 0);

/** Runs the desk once. Throws, with its reason, when nothing good enough turned up. */
export const findStory = async (
  env: Pick<Env, "AI" | "SCRATCH">,
  date: string,
  brief: string
): Promise<Story> => {
  const datasets: Datasets = new Map();
  let story: Story | undefined;

  const run = async (sql: string) => await select(env.SCRATCH, datasets, sql);

  const model = createAI({ binding: env.AI })(MODEL);

  const pitches = await generateText({
    instructions: PITCH,
    maxOutputTokens: 12_000,
    model,
    prompt: brief,
  });

  const result = await generateText({
    instructions: RESEARCH,
    maxOutputTokens: 8000,
    model,
    prepareStep: ({ steps }) =>
      spent(steps) > WRAP_UP_TOKENS
        ? {
            activeTools: ["file-story", "run-query"],
            instructions: `${RESEARCH}\n\nTime is nearly up. Fetch nothing more. File the best true story you have now.`,
          }
        : undefined,
    prompt: `${brief}\n\nToday's pitches, best first:\n${pitches.text}`,
    stopWhen: [
      isStepCount(MAX_STEPS),
      () => story !== undefined,
      ({ steps }) => spent(steps) > MAX_TOKENS,
    ],
    tools: {
      ...sourceTools(datasets),
      "file-story": tool({
        description:
          "File the finished chart. The query's rows become the chart, so name its columns as the chart needs.",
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

            ({ story } = checked);

            return { filed: true };
          } catch (error) {
            return { problems: [String(error).slice(0, 600)] };
          }
        },
        inputSchema: filingSchema,
      }),
      "run-query": tool({
        description:
          "Run one SELECT (SQLite) over the datasets you have fetched, each a table under its own name. Returns up to 40 rows.",
        execute: async ({ sql }) => {
          try {
            const rows = await run(sql);

            return { rowCount: rows.length, rows: rows.slice(0, 40) };
          } catch (error) {
            return { error: String(error).slice(0, 600) };
          }
        },
        inputSchema: z.object({ sql: z.string().max(6000) }),
      }),
    },
  });

  console.log(
    JSON.stringify({
      event: "desk-run",
      filed: story?.headline,
      pitches: pitches.text,
      steps: result.steps.flatMap((step) =>
        step.toolResults.map(({ input, output, toolName }) => ({
          input,
          output: JSON.stringify(output).slice(0, 400),
          toolName,
        }))
      ),
      usage: result.usage,
    })
  );

  if (story === undefined) {
    throw new Error(
      `The desk filed nothing. ${result.text.slice(0, 800) || "It ran out of steps."}`
    );
  }

  return story;
};
