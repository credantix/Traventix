-- PostgreSQL. Prepared for durable search sessions when the transactional backend is connected.
BEGIN;

CREATE TABLE flight_search_sessions (
    id uuid PRIMARY KEY,
    mode text NOT NULL CHECK (mode IN ('demo', 'sandbox', 'live')),
    origin text NOT NULL,
    destination text NOT NULL CHECK (destination <> origin),
    departure_date date NOT NULL,
    return_date date CHECK (return_date >= departure_date),
    travellers integer NOT NULL CHECK (travellers BETWEEN 1 AND 6),
    cabin text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, mode)
);

CREATE TABLE flight_quotes (
    id uuid PRIMARY KEY,
    search_id uuid NOT NULL,
    mode text NOT NULL,
    supplier text NOT NULL,
    supplier_offer_ref text NOT NULL,
    amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
    currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    quoted_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL CHECK (expires_at > quoted_at),
    FOREIGN KEY (search_id, mode) REFERENCES flight_search_sessions (id, mode) ON DELETE CASCADE
);

CREATE INDEX flight_quotes_search_idx ON flight_quotes (search_id);
CREATE INDEX flight_quotes_expiry_idx ON flight_quotes (expires_at);

COMMIT;
