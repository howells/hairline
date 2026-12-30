// The morning's work: find a story, draw it, and send it for approval. Runs on
// a timer until the day has an edition, so a failed or turned-down try is
// followed by another without anyone asking.
import { today } from "./dates";
import {
  claimDay,
  moveEdition,
  recentStories,
  saveFailure,
  saveStory,
  triesLeft,
} from "./editions";
import { approvalEmail } from "./emails";
import { drawImage } from "./image";
import { sendOne } from "./mail";
import { readBrief } from "./newsroom/brief";
import { findStory } from "./newsroom/desk";
import type { Story } from "./story";
import { signToken } from "./tokens";

/** Last scheduled run in wrangler.jsonc, in UTC. */
const LAST_RUN = "10:45";

export const imageUrl = (env: Env, id: string) =>
  `${env.PUBLIC_URL}/daily/image/${id}.png`;

const askForApproval = async (
  env: Env,
  edition: { date: string; id: string; story: Story }
) => {
  const token = await signToken(env.SIGNING_KEY, "approve", edition.id, 1);

  await sendOne(env, {
    ...approvalEmail({
      date: edition.date,
      image: imageUrl(env, edition.id),
      link: `${env.PUBLIC_URL}/daily/review?token=${token}`,
      story: edition.story,
    }),
    to: env.APPROVER_EMAIL,
  });
};

/** Whether the timer will still try again today. */
export const willTryAgain = async (env: Env) =>
  new Date().toISOString().slice(11, 16) < LAST_RUN &&
  (await triesLeft(env.DB, today())) > 0;

export const runMorning = async (env: Env) => {
  const date = today();
  const id = await claimDay(env.DB, date);

  if (id === null) {
    return;
  }

  try {
    const brief = await readBrief(date, await recentStories(env.DB));
    const story = await findStory(env, date, brief);

    const image = story === undefined ? null : await drawImage(env, story);

    if (story === undefined || image === null) {
      const status = (await willTryAgain(env)) ? "rejected" : "skipped";

      if (!(await moveEdition(env.DB, id, "writing", status))) {
        throw new Error("The empty edition was no longer being written.");
      }

      return;
    }

    await saveStory(env.DB, id, story, image);
    await askForApproval(env, { date, id, story });
  } catch (error) {
    await saveFailure(env.DB, id, String(error));

    if ((await triesLeft(env.DB, date)) <= 0) {
      const text = `The desk has used its tries and has nothing for today, so no email will go out. The last try ended with: ${String(error)}`;

      await sendOne(env, {
        html: `<p>${text.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</p>`,
        subject: "No chart today",
        text,
        to: env.APPROVER_EMAIL,
      });
    }

    throw error;
  }
};
