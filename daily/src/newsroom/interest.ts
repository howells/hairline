// How interesting a fact is, by a decision model: it answers fixed questions
// with probabilities and writes nothing. The model that finds the facts is a
// poor judge of its own, so this one didn't write them.
import { z } from "zod";

/** Pinned: BAR and GRIM were set on this model's answers and don't carry to another. */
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

const noul = z.object({ noul: z.number() });

const answersSchema = z.object({
  grim: noul,
  guessable: noul,
  level: z.object({ score: z.number() }),
  odd: noul,
  picture: noul,
  retold: noul,
});

const resultSchema = z.object({ answers: answersSchema });

/**
 * Interest at which the desk stops looking. Too high costs tokens on a longer
 * hunt; too low files a dull chart. In trials on 36 real pitches the dull ones
 * reached 0.49 and the strong ones ran from 0.48 to 0.83.
 */
export const BAR = 0.5;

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
