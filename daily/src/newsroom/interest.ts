// How interesting a fact is, by a decision model: it answers fixed questions
// with probabilities and writes nothing. The model that finds the facts is a
// poor judge of its own, so this one didn't write them.
import { z } from "zod";

import { isDrawing } from "../../../src/edition";
import { sheetSchema } from "../../../src/edition/payload";
import { printKey, printedRows } from "../../../src/edition/reading";
import type { Story } from "../story";

/** The thresholds below were calibrated on this model's answers. */
const JUDGE = "clef-2";

const QUESTIONS = {
  grim: {
    instructions: "Is `fact` about people being killed, hurt or made ill?",
    type: "noul",
  },
  guessable: {
    criteria: {
      false:
        "It contradicts or sidesteps what people assume, or concerns something they have no assumption about.",
      true: "It confirms what people already assume, such as a season, a famous record or a popular thing being popular.",
    },
    instructions:
      "Could most adults have guessed the fact in `fact` before reading it?",
    type: "noul",
  },
  level: {
    criteria: [
      "Common knowledge or a plain statistic that no editor would print",
      "Mildly interesting to people who already like the subject",
      "A curious detail that most readers would enjoy",
      "A strange and memorable fact that readers would tell other people",
    ],
    instructions:
      "How interesting is `fact` as an entry in a book of curious trivia?",
    type: "score",
  },
  odd: {
    criteria: {
      false:
        "A standard statistic, such as population, size, sales, temperature or popularity.",
      true: "An unlikely pairing, an overlooked detail of a familiar subject, or a strange thing to measure.",
    },
    instructions:
      "Is `fact` about something people rarely think to count or compare?",
    type: "noul",
  },
  picture: {
    criteria: {
      false: "The reader sees a ranking, a count of entries or a rate.",
      true: "The reader sees something: a person, creature or object in an unlikely size, age, place or role.",
    },
    instructions:
      "Does `fact` put a vivid or absurd picture in the reader's head?",
    type: "noul",
  },
  retold: {
    criteria: {
      false: "It is plain information that friends would shrug at.",
      true: "It is funny, absurd or delightful to hear said aloud.",
    },
    instructions:
      "Would someone repeat `fact` to friends at dinner because it is amusing?",
    type: "noul",
  },
} as const;

const noul = z.object({ noul: z.number().min(0).max(1) });

const answersSchema = z.object({
  grim: noul,
  guessable: noul,
  level: z.object({
    score: z
      .number()
      .min(0)
      .max(QUESTIONS.level.criteria.length - 1),
  }),
  odd: noul,
  picture: noul,
  retold: noul,
});

const resultSchema = z.object({ answers: answersSchema });

/**
 * Minimum interest for a finished headline. In trials on 36 real pitches the dull ones
 * reached 0.49 and the strong ones ran from 0.48 to 0.83.
 */
const BAR = 0.5;

/** Past this a pitch is dropped. A death toll scored 0.88, all else under 0.05. */
export const GRIM = 0.5;

/** The answers as one number, from 0, dull, to 1, a fact to repeat at dinner. */
export const weigh = ({
  guessable,
  level,
  odd,
  picture,
  retold,
}: z.infer<typeof answersSchema>) => {
  const parts = [
    1 - guessable.noul,
    level.score / (QUESTIONS.level.criteria.length - 1),
    odd.noul,
    picture.noul,
    retold.noul,
  ];

  return parts.reduce((sum, part) => sum + part, 0) / parts.length;
};

export const judge = async (ai: Ai, headline: string) => {
  const { answers } = resultSchema.parse(
    await ai.run(`@cf/cloudflare/${JUDGE}`, {
      model: JUDGE,
      questions: QUESTIONS,
      state: { fact: headline },
    })
  );

  return { grim: answers.grim.noul, interest: weigh(answers) };
};

const chartQuestions = {
  visible: {
    criteria: {
      false:
        "The numbers are on the same topic, but a key event, person, time, comparison or measurement that makes the claim interesting is absent. The words supply the surprise.",
      true: "The chart shows the quantities and groups behind the claim. A reader could point at the evidence, including the two sides of a ratio, a change, or an exception.",
    },
    instructions:
      "Could a reader work out the point of `headline` from the marks, labels and units in `chart` alone?",
    type: "noul",
  },
} as const;

const chartResponse = z.object({ answers: z.object({ visible: noul }) });

// The storm's December 30 headline with season totals scored 0.42.
// Its share of hours after New Year against hours by year scored 0.77.
const VISIBLE = 0.5;

/** Give the judge only what a reader sees. The caption, date hook, extra
 * SQL columns and supporting queries cannot make a missing comparison visible. */
export const plottedEvidence = (chart: Story["chart"]) => {
  if (!isDrawing(chart.kind)) {
    return chart;
  }

  const sheet = sheetSchema.parse(chart.payload);

  return {
    key: printKey(chart.kind, sheet),
    kind: chart.kind,
    observations: printedRows(chart.kind, sheet.observations),
    options: sheet.options,
  };
};

export const reviewStory = async (
  ai: Ai,
  { chart, headline }: Pick<Story, "chart" | "headline">
) => {
  const { grim, interest } = await judge(ai, headline);

  if (grim >= GRIM) {
    return { grim, rejected: "Leave this subject and try a different pitch." };
  }

  if (interest < BAR) {
    return {
      interest,
      rejected:
        "The fact is too ordinary. Drop the pitch and look for a different discovery.",
    };
  }

  const { answers } = chartResponse.parse(
    await ai.run(`@cf/cloudflare/${JUDGE}`, {
      model: JUDGE,
      questions: chartQuestions,
      state: { chart: plottedEvidence(chart), headline },
    })
  );

  const visible = answers.visible.noul;

  return visible < VISIBLE
    ? {
        interest,
        rejected:
          "The chart does not show what makes the headline interesting. Plot that comparison or change subjects.",
        visible,
      }
    : { filed: true, interest, visible };
};
