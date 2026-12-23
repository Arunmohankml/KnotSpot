import { pool } from "@/lib/db";

const globalForAnon = globalThis as unknown as {
  anonTablesReady?: Promise<void> | null;
};

export function ensureAnonChatTables(): Promise<void> {
  if (!globalForAnon.anonTablesReady) {
    globalForAnon.anonTablesReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS home_anon_conversation (
          id BIGSERIAL PRIMARY KEY,
          user1_id INTEGER NOT NULL,
          user2_id INTEGER NOT NULL,
          source_type VARCHAR(30) NOT NULL DEFAULT 'confession',
          source_id BIGINT,
          user1_revealed BOOLEAN NOT NULL DEFAULT FALSE,
          user2_revealed BOOLEAN NOT NULL DEFAULT FALSE,
          user1_note VARCHAR(60) NOT NULL DEFAULT '',
          user2_note VARCHAR(60) NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        ALTER TABLE home_anon_conversation ADD COLUMN IF NOT EXISTS user1_note VARCHAR(60) NOT NULL DEFAULT '';
        ALTER TABLE home_anon_conversation ADD COLUMN IF NOT EXISTS user2_note VARCHAR(60) NOT NULL DEFAULT '';
        CREATE UNIQUE INDEX IF NOT EXISTS idx_home_anon_conv_pair
          ON home_anon_conversation (user1_id, user2_id);
        CREATE TABLE IF NOT EXISTS home_anon_message (
          id BIGSERIAL PRIMARY KEY,
          conversation_id BIGINT NOT NULL REFERENCES home_anon_conversation(id) ON DELETE CASCADE,
          sender_id INTEGER NOT NULL,
          text TEXT NOT NULL DEFAULT '',
          image VARCHAR(500),
          is_read BOOLEAN NOT NULL DEFAULT FALSE,
          timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_home_anon_msg_conv
          ON home_anon_message (conversation_id, id DESC);
      `);
    })().catch((err) => {
      globalForAnon.anonTablesReady = null;
      throw err;
    });
  }
  return globalForAnon.anonTablesReady;
}
