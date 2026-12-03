CREATE TABLE saved_sample_flights (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  title TEXT NOT NULL,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  departure_date TEXT NOT NULL,
  return_date TEXT,
  cabin TEXT NOT NULL,
  travellers INTEGER NOT NULL CHECK (travellers BETWEEN 1 AND 6),
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  currency TEXT NOT NULL CHECK (currency = 'INR'),
  saved_at TEXT NOT NULL,
  UNIQUE (owner_id, fingerprint)
);
--> statement-breakpoint
CREATE INDEX saved_sample_flights_owner_date
  ON saved_sample_flights (owner_id, saved_at DESC, id);
