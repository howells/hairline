// The morning's pitches: odd questions with no data in hand, each led by the
// headline it hopes to print, put in order by a judge that didn't write them.
import { generateText } from "ai";
import type { LanguageModel } from "ai";

import { GRIM, judge } from "./interest";

export const TASTE = `You edit a tiny daily chart in the spirit of Schott's Original Miscellany: the arcane, the precise and the deadpan. One odd, exact fact a day, tied to the date, that a reader repeats at dinner.

What belongs:
- The overlooked corner of a familiar subject, counted with a straight face: which animals have most often been the Downing Street mouser's rival; how long the tenures of popes named Pius ran against those named John; which of the twelve days of Christmas's gifts people look up; how old each James Bond was when he first ordered the drink; the heights of world-record snowmen; the ages at which Doctors Who regenerate.
- A reversal between two dates, a run broken on a particular day, two measurements that move in opposite directions, a gap that disappears inside the margins of error. Find the rows needed to see it. A list of totals can hide each of these.
- A straight-faced comparison of two things that never meet.
- A real hook to today's date or this week's news: a feast day, an anniversary, a season, a match, a birthday, an odd story. The reader sees at once why it is today's. No hook, no chart.
- A story, not a league table. "X has the most Y" is a league table; "the oldest Doctor was younger than the youngest pope" is a story.
- The chart must show what made you stop. If the surprise depends on comparing two people, places or times, both must be in the data. An anniversary cannot rescue an ordinary ranking.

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

The whole answer must sit in one place: one table, one Wikidata query, or one call to another source. A question that needs facts gathered one by one, from several articles or from your own memory, is no use, however good. At least five must use a Wikipedia table you are sure exists and has the needed columns; at least two must use wildlife sightings, page views, weather or electricity, which always answer. For each, write one line in two parts split by " | ":
- first the headline you hope to print: a plain, dry sentence stating the odd fact as if the data had borne it out, under 65 characters
- then the plan: the exact article or source, the quantities to plot, and what the reader could point to in the chart that would reveal the odd fact. Use only the rows the comparison needs.

The test of a headline: would a well-read person say "I had no idea", and laugh a little? Vary the comparisons as well as the subjects. Look for crossings, gaps, daily traces and relationships before another list of totals. Answer with only the ten lines, with no numbering.`;

/** Rounds of ten. The rounds differ, and the judge has more to choose from. */
const ROUNDS = 2;

/** Pitches the desk takes to the data. */
const TAKEN = 8;

const round = async (model: LanguageModel, brief: string) => {
  const { finishReason, text } = await generateText({
    instructions: PITCH,
    maxOutputTokens: 16_000,
    model,
    prompt: brief,
  });

  const pitches = text.split("\n").flatMap((line) => {
    const [headline, ...pieces] = line.split("|");
    const plan = pieces.join("|").trim();

    return plan === "" || headline.trim() === ""
      ? []
      : [{ headline: headline.trim(), plan }];
  });

  if (pitches.length === 0) {
    console.error(`A round of pitches came back empty (${finishReason}).`);
  }

  return pitches;
};

/** No usable response is an error. A full set of unsuitable pitches can be declined. */
export const bestPitches = async (
  ai: Ai,
  model: LanguageModel,
  brief: string
) => {
  const rounds = await Promise.all(
    Array.from({ length: ROUNDS }, async () => await round(model, brief))
  );

  const pitches = new Map(
    rounds.flat().map((pitch) => [pitch.headline, pitch])
  );

  const judged = await Promise.all(
    [...pitches.values()].map(async (pitch) => ({
      ...pitch,
      ...(await judge(ai, pitch.headline)),
    }))
  );

  if (judged.length === 0) {
    throw new Error("No pitches came back.");
  }

  return judged
    .filter(({ grim }) => grim < GRIM)
    .toSorted((a, b) => b.interest - a.interest)
    .slice(0, TAKEN);
};
