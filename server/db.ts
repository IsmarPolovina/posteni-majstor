import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const defaultPath = join(import.meta.dirname, 'data', 'app.db')
const path = process.env.DB_PATH ?? defaultPath
if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })

export const db = new DatabaseSync(path)

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 3000;
`)

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS addresses (
    id        INTEGER PRIMARY KEY,
    street    TEXT NOT NULL,
    floor     TEXT NOT NULL,
    apartment TEXT NOT NULL,
    note      TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY,
    role          TEXT NOT NULL CHECK (role IN ('customer', 'handyman')),
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    phone         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    city          TEXT NOT NULL,
    address_id    INTEGER REFERENCES addresses(id),
    bio           TEXT NOT NULL DEFAULT '',
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS handyman_categories (
    user_id  INTEGER NOT NULL REFERENCES users(id),
    category TEXT NOT NULL,
    PRIMARY KEY (user_id, category)
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id),
    expires_at TEXT NOT NULL
  );

  -- Which browsers each account has been used from. Used to catch people
  -- who review themselves from a second account.
  CREATE TABLE IF NOT EXISTS devices (
    user_id   INTEGER NOT NULL REFERENCES users(id),
    device_id TEXT NOT NULL,
    PRIMARY KEY (user_id, device_id)
  );

  CREATE TABLE IF NOT EXISTS jobs (
    id                  INTEGER PRIMARY KEY,
    customer_id         INTEGER NOT NULL REFERENCES users(id),
    invited_handyman_id INTEGER REFERENCES users(id),
    category            TEXT NOT NULL,
    task                TEXT,
    title               TEXT NOT NULL,
    description         TEXT NOT NULL,
    city                TEXT NOT NULL,
    address_id          INTEGER NOT NULL REFERENCES addresses(id),
    urgent_bonus        INTEGER CHECK (urgent_bonus >= 0),
    status              TEXT NOT NULL DEFAULT 'open'
      CHECK (status IN ('open', 'in_progress', 'completed', 'problem', 'cancelled')),
    accepted_offer_id   INTEGER REFERENCES offers(id),
    -- final_price is what the customer says, received_price what the handyman says.
    final_price         INTEGER,
    received_price      INTEGER,
    payment_status      TEXT CHECK (payment_status IN ('confirmed', 'disputed')),
    problem_reason      TEXT,
    is_contested        INTEGER NOT NULL DEFAULT 0,
    created_at          TEXT NOT NULL,
    finished_at         TEXT,
    closed_at           TEXT
  );

  -- AUTOINCREMENT never reuses an id. A changed offer gets a new id, so a
  -- customer cannot accept a price that changed a second ago by accident.
  CREATE TABLE IF NOT EXISTS offers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id      INTEGER NOT NULL REFERENCES jobs(id),
    handyman_id INTEGER NOT NULL REFERENCES users(id),
    price       INTEGER NOT NULL CHECK (price >= 0),
    start_date  TEXT NOT NULL,
    days        INTEGER NOT NULL CHECK (days >= 1),
    message     TEXT NOT NULL,
    guarantee_months INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL,
    UNIQUE (job_id, handyman_id)
  );

  CREATE TABLE IF NOT EXISTS day_changes (
    id          INTEGER PRIMARY KEY,
    job_id      INTEGER NOT NULL REFERENCES jobs(id),
    proposed_by TEXT NOT NULL CHECK (proposed_by IN ('customer', 'handyman')),
    old_day     TEXT NOT NULL,
    new_day     TEXT NOT NULL,
    status      TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined')),
    created_at  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS materials (
    id        INTEGER PRIMARY KEY,
    offer_id  INTEGER NOT NULL REFERENCES offers(id),
    name      TEXT NOT NULL,
    price     INTEGER NOT NULL CHECK (price >= 0),
    buyer     TEXT NOT NULL DEFAULT 'handyman' CHECK (buyer IN ('customer', 'handyman')),
    is_bought INTEGER NOT NULL DEFAULT 0
  );

  -- Jobs a handyman accepted and then cancelled. is_late: on the agreed day.
  CREATE TABLE IF NOT EXISTS cancellations (
    id          INTEGER PRIMARY KEY,
    job_id      INTEGER NOT NULL REFERENCES jobs(id),
    handyman_id INTEGER NOT NULL REFERENCES users(id),
    reason      TEXT NOT NULL,
    is_late     INTEGER NOT NULL,
    created_at  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS guarantee_claims (
    id             INTEGER PRIMARY KEY,
    job_id         INTEGER NOT NULL REFERENCES jobs(id),
    description    TEXT NOT NULL,
    status         TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'fixed', 'declined')),
    decline_reason TEXT,
    created_at     TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reminders (
    id          INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES users(id),
    handyman_id INTEGER REFERENCES users(id),
    category    TEXT NOT NULL,
    title       TEXT NOT NULL,
    due_day     TEXT NOT NULL,
    months      INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS buildings (
    id   INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE
  );

  -- user_id is the key, so everybody is in one building at most.
  CREATE TABLE IF NOT EXISTS building_members (
    user_id     INTEGER PRIMARY KEY REFERENCES users(id),
    building_id INTEGER NOT NULL REFERENCES buildings(id)
  );

  CREATE TABLE IF NOT EXISTS building_issues (
    id          INTEGER PRIMARY KEY,
    building_id INTEGER NOT NULL REFERENCES buildings(id),
    author_id   INTEGER NOT NULL REFERENCES users(id),
    job_id      INTEGER REFERENCES jobs(id),
    category    TEXT NOT NULL,
    title       TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    solved_at   TEXT
  );

  CREATE TABLE IF NOT EXISTS issue_supporters (
    issue_id INTEGER NOT NULL REFERENCES building_issues(id),
    user_id  INTEGER NOT NULL REFERENCES users(id),
    PRIMARY KEY (issue_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id         INTEGER PRIMARY KEY,
    job_id     INTEGER NOT NULL REFERENCES jobs(id),
    author_id  INTEGER NOT NULL REFERENCES users(id),
    subject_id INTEGER NOT NULL REFERENCES users(id),
    rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment    TEXT NOT NULL,
    created_at TEXT NOT NULL,
    prev_hash  TEXT NOT NULL,
    hash       TEXT NOT NULL,
    UNIQUE (job_id, author_id)
  );

  CREATE TABLE IF NOT EXISTS review_replies (
    review_id  INTEGER PRIMARY KEY REFERENCES reviews(id),
    text       TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS days_off (
    handyman_id INTEGER NOT NULL REFERENCES users(id),
    day         TEXT NOT NULL,
    PRIMARY KEY (handyman_id, day)
  );

  CREATE TABLE IF NOT EXISTS price_changes (
    id         INTEGER PRIMARY KEY,
    job_id     INTEGER NOT NULL REFERENCES jobs(id),
    new_price  INTEGER NOT NULL CHECK (new_price > 0),
    reason     TEXT NOT NULL,
    status     TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'declined')),
    created_at TEXT NOT NULL
  );

  -- known_free_day is set while the customer waits for an earlier day.
  CREATE TABLE IF NOT EXISTS saved_handymen (
    customer_id    INTEGER NOT NULL REFERENCES users(id),
    handyman_id    INTEGER NOT NULL REFERENCES users(id),
    known_free_day TEXT,
    created_at     TEXT NOT NULL,
    PRIMARY KEY (customer_id, handyman_id)
  );

  -- Older work a handyman shows on the profile. It never affects the score.
  CREATE TABLE IF NOT EXISTS work_samples (
    id          INTEGER PRIMARY KEY,
    handyman_id INTEGER NOT NULL REFERENCES users(id),
    category    TEXT NOT NULL,
    title       TEXT NOT NULL,
    created_at  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS photos (
    id         INTEGER PRIMARY KEY,
    job_id     INTEGER REFERENCES jobs(id),
    sample_id  INTEGER REFERENCES work_samples(id),
    kind       TEXT NOT NULL CHECK (kind IN ('before', 'after')),
    image      BLOB NOT NULL,
    created_at TEXT NOT NULL,
    CHECK ((job_id IS NULL) <> (sample_id IS NULL))
  );

  CREATE INDEX IF NOT EXISTS idx_price_changes_job ON price_changes(job_id);
  CREATE INDEX IF NOT EXISTS idx_materials_offer ON materials(offer_id);
  CREATE INDEX IF NOT EXISTS idx_photos_job ON photos(job_id);
  CREATE INDEX IF NOT EXISTS idx_photos_sample ON photos(sample_id);
  CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
  CREATE INDEX IF NOT EXISTS idx_jobs_customer ON jobs(customer_id);
  CREATE INDEX IF NOT EXISTS idx_offers_handyman ON offers(handyman_id);
  CREATE INDEX IF NOT EXISTS idx_reviews_subject ON reviews(subject_id);

  -- Reviews are permanent: the database itself refuses edits and deletes.
  CREATE TRIGGER IF NOT EXISTS reviews_no_update BEFORE UPDATE ON reviews
    BEGIN SELECT RAISE(ABORT, 'Reviews cannot be edited'); END;
  CREATE TRIGGER IF NOT EXISTS reviews_no_delete BEFORE DELETE ON reviews
    BEGIN SELECT RAISE(ABORT, 'Reviews cannot be deleted'); END;
`

db.exec(SCHEMA)

/** Deletes everything and starts empty. Only used by the seed script. */
export function resetDatabase() {
  const tables = [
    'day_changes', 'issue_supporters', 'building_issues', 'building_members', 'buildings', 'reminders', 'guarantee_claims',
    'cancellations', 'materials', 'saved_handymen', 'days_off', 'photos', 'work_samples', 'price_changes', 'review_replies', 'reviews', 'offers', 'jobs',
    'devices', 'sessions', 'handyman_categories', 'users', 'addresses',
  ]
  db.exec('PRAGMA foreign_keys = OFF')
  for (const table of tables) db.exec(`DROP TABLE IF EXISTS ${table}`)
  db.exec(SCHEMA)
  db.exec('PRAGMA foreign_keys = ON')
}

/** Runs several queries as one unit: either all succeed or none do. */
export function transaction<T>(work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

/** ISO timestamp, optionally shifted by a number of days. */
export function timestamp(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000).toISOString()
}
