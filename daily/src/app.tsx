// Everything under /daily: the charts, signing up, and approving the day's.
import { Hono } from "hono";
import type { Context } from "hono";
import { z } from "zod";

import { today } from "./dates";
import {
  allSent,
  editionById,
  imageOf,
  latestSent,
  moveEdition,
  saveBroadcast,
  sentOn,
} from "./editions";
import type { Edition } from "./editions";
import { confirmEmail, editionEmail } from "./emails";
import {
  addReader,
  draftBroadcast,
  mayConfirm,
  sendBroadcast,
  sendOne,
} from "./mail";
import { imageUrl, willTryAgain } from "./morning";
import {
  Archive,
  Confirm,
  EditionView,
  Message,
  Review,
  Welcome,
} from "./pages/pages";
import { renderPage } from "./pages/shell";
import type { PageDetails } from "./pages/shell";
import { readToken, signToken } from "./tokens";

type DailyContext = Context<{ Bindings: Env }>;

const PUBLIC_CACHE = "public, max-age=60";

const show = (
  c: DailyContext,
  page: PageDetails,
  status: 200 | 400 | 404 | 502 = 200
) =>
  c.html(renderPage(page), status, {
    "cache-control":
      page.private === true || status !== 200 ? "no-store" : PUBLIC_CACHE,
  });

const say = (
  c: DailyContext,
  title: string,
  detail?: string,
  status: 200 | 400 | 404 | 502 = 200
) =>
  show(
    c,
    {
      body: <Message detail={detail} title={title} />,
      private: true,
      title,
    },
    status
  );

const showEdition = (c: DailyContext, { date, id, story }: Edition) =>
  show(c, {
    body: <EditionView story={story} />,
    date,
    description: story.standfirst,
    image: imageUrl(c.env, id),
    title: story.headline,
  });

const textSchema = z.string().catch("");

/** One text field of a submitted form; empty when it is missing. */
const field = async (c: DailyContext, name: string) => {
  const form = await c.req.parseBody();

  return textSchema.parse(form[name]);
};

const LINK_SPENT = "This link has run out";

export const app = new Hono<{ Bindings: Env }>({ strict: false }).basePath(
  "/daily"
);

app.get("/", async (c) => {
  const edition = await latestSent(c.env.DB);

  return edition === undefined
    ? show(c, { body: <Welcome />, title: "Hairline Daily" })
    : showEdition(c, edition);
});

app.get("/archive", async (c) =>
  show(c, {
    body: <Archive editions={await allSent(c.env.DB)} />,
    title: "All charts – Hairline Daily",
  })
);

app.get("/image/:file{[0-9a-f-]+\\.png}", async (c) => {
  const image = await imageOf(
    c.env.DB,
    c.req.param("file").replace(".png", "")
  );

  return image === undefined
    ? await c.notFound()
    : c.body(image, 200, {
        "cache-control": "public, max-age=31536000, immutable",
        "content-type": "image/png",
      });
});

app.post("/signup", async (c) => {
  const typed = await field(c, "email");
  const email = z.email().max(320).safeParse(typed.trim().toLowerCase());

  if (!email.success) {
    return say(
      c,
      "That email address doesn’t look right",
      "Go back and check it.",
      400
    );
  }

  if (await mayConfirm(c.env.DB, email.data)) {
    const token = await signToken(c.env.SIGNING_KEY, "confirm", email.data, 2);

    await sendOne(c.env, {
      ...confirmEmail(`${c.env.PUBLIC_URL}/daily/confirm?token=${token}`),
      to: email.data,
    });
  }

  return c.redirect("/daily/check-your-email", 303);
});

app.get("/check-your-email", (c) =>
  say(
    c,
    "Check your email",
    "We’ve sent you a link to confirm. It works for two days."
  )
);

// Opening the link only shows a button: mail scanners open links too.
app.get("/confirm", async (c) => {
  const token = c.req.query("token") ?? "";
  const email = await readToken(c.env.SIGNING_KEY, "confirm", token);

  return email === undefined
    ? say(c, LINK_SPENT, "Sign up again for a new one.", 400)
    : show(c, {
        body: <Confirm email={email} token={token} />,
        private: true,
        title: "Confirm your email",
      });
});

app.post("/confirm", async (c) => {
  const email = await readToken(
    c.env.SIGNING_KEY,
    "confirm",
    await field(c, "token")
  );

  if (email === undefined) {
    return say(c, LINK_SPENT, "Sign up again for a new one.", 400);
  }

  return (await addReader(c.env, email)) === "added"
    ? say(c, "You’re on the list", "The next chart will come to your inbox.")
    : say(
        c,
        "This address has opted out of our emails",
        "Use a different one to get the daily chart.",
        400
      );
});

const waiting = async (env: Env, token: string) => {
  const id = await readToken(env.SIGNING_KEY, "approve", token);

  return id === undefined ? undefined : await editionById(env.DB, id);
};

const OUTCOMES = {
  failed: "This one was replaced",
  ready: "This one is from another day",
  rejected: "You turned this one down",
  sending: "This one is on its way out",
  sent: "This one has been sent",
  skipped: "You skipped this day",
  writing: "This one isn’t ready",
} as const satisfies Record<Edition["status"], string>;

const open = (edition: Edition) =>
  edition.status === "ready" && edition.date === today();

app.get("/review", async (c) => {
  const token = c.req.query("token") ?? "";
  const edition = await waiting(c.env, token);

  if (edition === undefined) {
    return say(c, LINK_SPENT, undefined, 400);
  }

  return open(edition)
    ? show(c, {
        body: <Review story={edition.story} token={token} />,
        date: edition.date,
        private: true,
        title: "For approval",
      })
    : say(c, OUTCOMES[edition.status]);
});

/** Sends an edition to the list and publishes it. Safe to repeat after a failure. */
const publish = async (env: Env, { broadcastId, date, id, story }: Edition) => {
  const link = `${env.PUBLIC_URL}/daily/${date}`;
  let broadcast = broadcastId;

  if (broadcast === null) {
    broadcast = await draftBroadcast(env, {
      ...editionEmail({ date, image: imageUrl(env, id), link, story }),
      name: `Hairline Daily ${date}`,
    });
    await saveBroadcast(env.DB, id, broadcast);
  }

  await sendBroadcast(env, broadcast);
  await moveEdition(env.DB, id, "sending", "sent");
};

app.post("/review", async (c) => {
  const edition = await waiting(c.env, await field(c, "token"));

  if (edition === undefined) {
    return say(c, LINK_SPENT, undefined, 400);
  }

  if (!open(edition)) {
    return say(c, OUTCOMES[edition.status]);
  }

  const { env } = c;

  switch (await field(c, "decision")) {
    case "send": {
      if (!(await moveEdition(env.DB, edition.id, "ready", "sending"))) {
        return say(c, OUTCOMES.sending);
      }

      try {
        await publish(env, edition);
      } catch (error) {
        console.error(error);
        await moveEdition(env.DB, edition.id, "sending", "ready");

        return say(c, "It wasn’t sent", String(error).slice(0, 300), 502);
      }

      return c.redirect(`/daily/${edition.date}`, 303);
    }

    case "again": {
      await moveEdition(env.DB, edition.id, "ready", "rejected");

      return (await willTryAgain(env))
        ? say(
            c,
            "Looking for another",
            "It will be in your inbox within half an hour."
          )
        : say(c, "That was today’s last try", "Nothing will go out today.");
    }

    case "skip": {
      await moveEdition(env.DB, edition.id, "ready", "skipped");

      return say(c, "Skipped", "Nothing will go out today.");
    }

    default: {
      return say(c, "Choose one of the three buttons", undefined, 400);
    }
  }
});

app.get("/:date{\\d{4}-\\d{2}-\\d{2}}", async (c) => {
  const edition = await sentOn(c.env.DB, c.req.param("date"));

  return edition === undefined ? await c.notFound() : showEdition(c, edition);
});

app.notFound((c) => say(c, "There’s no page here", undefined, 404));

app.onError((failure, c) => {
  console.error(failure);

  return c.html(
    renderPage({
      body: (
        <Message detail="Try again in a minute." title="That didn’t work" />
      ),
      private: true,
      title: "That didn’t work",
    }),
    500
  );
});
