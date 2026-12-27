import { db, pool } from "@/lib/db";
import {
  homeAutoConfessionQueue,
  homeAutoConfessionState,
  homeConfession,
} from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

// Human-like random gaps (minimum 60 seconds, up to 30 minutes)
const HUMAN_DELAY_SECONDS = [60, 90, 120, 180, 300, 420, 600, 900, 1200, 1800];

export function pickHumanDelaySeconds(): number {
  return HUMAN_DELAY_SECONDS[Math.floor(Math.random() * HUMAN_DELAY_SECONDS.length)];
}

const globalForAuto = globalThis as unknown as {
  lastAutoTickMs?: number;
};

export async function postNextAutomatedNow(): Promise<{
  posted: boolean;
  confession_id?: number;
  next_post_at?: string;
}> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const pickRes = await client.query<{ id: number; campus: string; content: string }>(
      `SELECT id, campus, content
       FROM home_auto_confession_queue
       WHERE status = 'pending'
       ORDER BY RANDOM()
       LIMIT 1
       FOR UPDATE SKIP LOCKED`
    );
    const item = pickRes.rows[0];
    if (!item) {
      await client.query(
        `UPDATE home_auto_confession_state
         SET is_running = FALSE, next_post_at = NULL, updated_at = NOW()
         WHERE id = 1`
      );
      await client.query("COMMIT");
      return { posted: false };
    }

    const [created] = await db
      .insert(homeConfession)
      .values({
        content: item.content,
        campus: item.campus,
        isAnonymous: true,
        isBot: true,
        likesCount: 0,
        moderationStatus: "approved",
        moderationReason: "",
        isFlagged: false,
        createdAt: new Date(),
      })
      .returning({ id: homeConfession.id });

    await client.query(
      `UPDATE home_auto_confession_queue
       SET status = 'posted', posted_confession_id = $1, posted_at = NOW()
       WHERE id = $2`,
      [created.id, item.id]
    );

    const delaySec = pickHumanDelaySeconds();
    const nextAt = new Date(Date.now() + delaySec * 1000);
    await client.query(
      `UPDATE home_auto_confession_state
       SET last_post_at = NOW(), next_post_at = $1, updated_at = NOW()
       WHERE id = 1`,
      [nextAt.toISOString()]
    );

    await client.query("COMMIT");
    return {
      posted: true,
      confession_id: created.id,
      next_post_at: nextAt.toISOString(),
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function tickAutomatedConfessions(): Promise<void> {
  const now = Date.now();
  if (globalForAuto.lastAutoTickMs && now - globalForAuto.lastAutoTickMs < 15000) {
    return;
  }
  globalForAuto.lastAutoTickMs = now;

  try {
    const [state] = await db
      .select()
      .from(homeAutoConfessionState)
      .where(eq(homeAutoConfessionState.id, 1))
      .limit(1);

    if (!state || !state.isRunning) return;
    if (state.nextPostAt && state.nextPostAt.getTime() > now) return;

    await postNextAutomatedNow();
  } catch {
    // ignore transient tick errors
  }
}
