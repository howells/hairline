// The editions table: one live edition a day, and every attempt kept.
import { storySchema } from "./story";
import type { Story } from "./story";

export type Status =
  | "failed"
  | "ready"
  | "rejected"
  | "sending"
  | "sent"
  | "skipped"
  | "writing";

export interface Edition {
  broadcastId: string | null;
  date: string;
  id: string;
  status: Status;
  story: Story;
}

interface EditionRow {
  broadcast_id: string | null;
  date: string;
  id: string;
  status: Status;
  story: string;
}

const COLUMNS = "id, date, status, story, broadcast_id";

const edition = (row: EditionRow): Edition => ({
  broadcastId: row.broadcast_id,
  date: row.date,
  id: row.id,
  status: row.status,
  story: storySchema.parse(JSON.parse(row.story)),
});

const first = async (statement: D1PreparedStatement) => {
  const row = await statement.first<EditionRow>();

  return row === null ? undefined : edition(row);
};

/** Tries the desk gets at one day. */
export const MAX_ATTEMPTS = 3;

/** At about 15 cents a run at most, this keeps a month under $10. */
const RUNS_A_MONTH = 60;

/** A run is cut off by the platform after 15 minutes; past this it is dead. */
const DEAD_AFTER_MS = 20 * 60 * 1000;

/** Tries left for a day, within what the month has left. */
export const triesLeft = async (db: D1Database, date: string) => {
  const row = await db
    .prepare(
      `SELECT count(*) FILTER (WHERE date = ?1) AS day, count(*) AS month
       FROM editions WHERE substr(date, 1, 7) = substr(?1, 1, 7)`
    )
    .bind(date)
    .first<{ day: number; month: number }>();

  if (row === null) {
    throw new Error("Counting the day's tries returned nothing.");
  }

  return Math.min(MAX_ATTEMPTS - row.day, RUNS_A_MONTH - row.month);
};

/**
 * Takes the day for one run of the desk and returns the new edition's id, or
 * nothing when the day is already in hand or has had its tries.
 */
export const claimDay = async (db: D1Database, date: string) => {
  const now = Date.now();

  await db
    .prepare(
      "UPDATE editions SET status = 'failed', error = 'The run was cut off.' WHERE status = 'writing' AND created_at < ?"
    )
    .bind(now - DEAD_AFTER_MS)
    .run();

  if ((await triesLeft(db, date)) <= 0) {
    return null;
  }

  // One live edition a day is the table's own rule, so a second run loses here.
  const claimed = await db
    .prepare(
      `INSERT INTO editions (id, date, status, created_at)
       VALUES (?, ?, 'writing', ?)
       ON CONFLICT DO NOTHING
       RETURNING id`
    )
    .bind(crypto.randomUUID(), date, now)
    .first<{ id: string }>();

  return claimed?.id ?? null;
};

export const saveStory = async (
  db: D1Database,
  id: string,
  story: Story,
  image: ArrayBuffer
) => {
  await db
    .prepare(
      "UPDATE editions SET status = 'ready', story = ?, image = ? WHERE id = ?"
    )
    .bind(JSON.stringify(story), image, id)
    .run();
};

export const saveFailure = async (
  db: D1Database,
  id: string,
  error: string
) => {
  await db
    .prepare("UPDATE editions SET status = 'failed', error = ? WHERE id = ?")
    .bind(error, id)
    .run();
};

/** Moves an edition on, only from the status given. False when it had already moved. */
export const moveEdition = async (
  db: D1Database,
  id: string,
  from: Status,
  to: Status
) => {
  const { meta } = await db
    .prepare("UPDATE editions SET status = ? WHERE id = ? AND status = ?")
    .bind(to, id, from)
    .run();

  return meta.changes === 1;
};

export const saveBroadcast = async (
  db: D1Database,
  id: string,
  broadcastId: string
) => {
  await db
    .prepare("UPDATE editions SET broadcast_id = ? WHERE id = ?")
    .bind(broadcastId, id)
    .run();
};

export const editionById = async (db: D1Database, id: string) =>
  await first(
    db
      .prepare(
        `SELECT ${COLUMNS} FROM editions WHERE id = ? AND story IS NOT NULL`
      )
      .bind(id)
  );

export const sentOn = async (db: D1Database, date: string) =>
  await first(
    db
      .prepare(
        `SELECT ${COLUMNS} FROM editions WHERE date = ? AND status = 'sent'`
      )
      .bind(date)
  );

export const latestSent = async (db: D1Database) =>
  await first(
    db.prepare(
      `SELECT ${COLUMNS} FROM editions WHERE status = 'sent' ORDER BY date DESC LIMIT 1`
    )
  );

export const allSent = async (db: D1Database) => {
  const { results } = await db
    .prepare(
      "SELECT date, story ->> '$.headline' AS headline FROM editions WHERE status = 'sent' ORDER BY date DESC"
    )
    .all<{ date: string; headline: string }>();

  return results;
};

/** Headlines the desk shouldn't repeat: sent, waiting or turned down. */
export const recentStories = async (db: D1Database) => {
  const { results } = await db
    .prepare(
      "SELECT story ->> '$.headline' AS headline, story ->> '$.chart.kind' AS kind FROM editions WHERE story IS NOT NULL ORDER BY created_at DESC LIMIT 40"
    )
    .all<{ headline: string; kind: string }>();

  return results.map(({ headline, kind }) => `${headline} (${kind})`);
};

export const imageOf = async (db: D1Database, id: string) => {
  const row = await db
    .prepare("SELECT image FROM editions WHERE id = ? AND image IS NOT NULL")
    .bind(id)
    .first<{ image: number[] }>();

  return row === null ? undefined : new Uint8Array(row.image);
};
