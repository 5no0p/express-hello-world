-- migrate:up
CREATE TABLE IF NOT EXISTS "session" (
    "sid" varchar NOT NULL COLLATE "default",
    "sess" json NOT NULL,
    "expire" timestamp(6) NOT NULL,
    CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
);

CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
CREATE INDEX IF NOT EXISTS "session_user_id_idx" ON "session" ((sess->>'userId'));

-- migrate:down
DROP TABLE IF EXISTS "session";
DROP INDEX IF EXISTS "session_user_id_idx";
