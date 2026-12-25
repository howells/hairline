// Everything that goes through Resend. Hairline Daily has its own segment and
// its own topic in an account other newsletters share, so it only ever writes
// to its own readers, and leaving it leaves the others alone.
import { Resend } from "resend";

const CONFIRMATIONS_A_DAY = 200;

/** Resend returns its errors; this raises them. */
const orThrow = <T>(result: {
  data: T | null;
  error: { message: string } | null;
}): T => {
  if (result.error !== null || result.data === null) {
    throw new Error(`Resend: ${result.error?.message ?? "no data"}`);
  }

  return result.data;
};

const client = (env: Env) => new Resend(env.RESEND_API_KEY);

export const sendOne = async (
  env: Env,
  email: { html: string; subject: string; text: string; to: string }
) => {
  orThrow(await client(env).emails.send({ from: env.RESEND_FROM, ...email }));
};

const hex = (bytes: ArrayBuffer) =>
  [...new Uint8Array(bytes)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

/** Whether this address may have a confirmation email today. Remembers that it asked. */
export const mayConfirm = async (db: D1Database, address: string) => {
  const date = new Date().toISOString().slice(0, 10);

  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(address)
  );

  const { meta } = await db
    .prepare(
      `INSERT INTO confirmations (address_hash, date)
       SELECT ?1, ?2
       WHERE (SELECT count(*) FROM confirmations WHERE date = ?2) < ?3
       ON CONFLICT DO NOTHING`
    )
    .bind(hex(digest), date, CONFIRMATIONS_A_DAY)
    .run();

  return meta.changes === 1;
};

/**
 * Puts a confirmed address on the list. "opted-out" means the address has left
 * every newsletter in the account; only its owner can undo that, so we don't.
 */
export const addReader = async (
  env: Env,
  email: string
): Promise<"added" | "opted-out"> => {
  const { contacts } = client(env);

  const topics = [{ id: env.RESEND_TOPIC_ID, subscription: "opt_in" as const }];

  const existing = await contacts.get({ email });

  if (existing.error !== null && existing.error.name !== "not_found") {
    throw new Error(`Resend: ${existing.error.message}`);
  }

  if (existing.data === null) {
    orThrow(
      await contacts.create({
        email,
        segments: [{ id: env.RESEND_SEGMENT_ID }],
        topics,
      })
    );

    return "added";
  }

  if (existing.data.unsubscribed) {
    return "opted-out";
  }

  orThrow(
    await contacts.segments.add({ email, segmentId: env.RESEND_SEGMENT_ID })
  );
  orThrow(await contacts.topics.update({ email, topics }));

  return "added";
};

export const draftBroadcast = async (
  env: Env,
  email: { html: string; name: string; subject: string; text: string }
) => {
  const { id } = orThrow(
    await client(env).broadcasts.create({
      from: env.RESEND_FROM,
      segmentId: env.RESEND_SEGMENT_ID,
      topicId: env.RESEND_TOPIC_ID,
      ...email,
    })
  );

  return id;
};

/** Sends a drafted broadcast. Resend refuses to send the same one twice. */
export const sendBroadcast = async (env: Env, id: string) => {
  orThrow(await client(env).broadcasts.send(id));
};
