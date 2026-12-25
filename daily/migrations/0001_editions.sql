-- One row per attempt at a day's chart. A day has at most one live edition:
-- being written, waiting for approval, being sent, sent, or skipped.
CREATE TABLE editions (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (
    status IN ('writing', 'ready', 'sending', 'sent', 'skipped', 'rejected', 'failed')
  ),
  created_at INTEGER NOT NULL,
  -- The Story, as JSON; null until it is written.
  story TEXT,
  image BLOB,
  broadcast_id TEXT,
  error TEXT
);

CREATE UNIQUE INDEX one_live_edition_a_day ON editions (date)
WHERE status IN ('writing', 'ready', 'sending', 'sent', 'skipped');

-- Confirmation emails asked for, by address hash, so nobody can be sent a
-- stream of them and a bot can't use up the day's sending.
CREATE TABLE confirmations (
  address_hash TEXT NOT NULL,
  date TEXT NOT NULL,
  PRIMARY KEY (date, address_hash)
);
