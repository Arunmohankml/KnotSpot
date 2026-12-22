import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeGiveawayEntry,
  homeGiveawayState,
  homeGiveawayWinner,
  homeProfile,
} from "@/lib/db/schema";
import { desc, eq, inArray } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";

async function getOrCreateState() {
  const rows = await db.select().from(homeGiveawayState).limit(1);
  if (rows[0]) return rows[0];
  const [inserted] = await db
    .insert(homeGiveawayState)
    .values({
      isActive: false,
      winnerSelectionInProgress: false,
      currentWinnerType: "none",
      showTimer: false,
      timerDuration: 30,
      updatedAt: new Date(),
    })
    .returning();
  return inserted;
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }

  const params = req.nextUrl.searchParams;
  if (params.get("participants") === "1") {
    const q = (params.get("q") || "").trim().toLowerCase();
    const page = Math.max(1, Number(params.get("page") || 1));
    const perPage = 20;

    const entries = await db
      .select()
      .from(homeGiveawayEntry)
      .orderBy(desc(homeGiveawayEntry.createdAt));
    const uIds = entries.map((e) => e.userId);
    const [users, profiles] = uIds.length
      ? await Promise.all([
          db.select().from(authUser).where(inArray(authUser.id, uIds)),
          db.select().from(homeProfile).where(inArray(homeProfile.userId, uIds)),
        ])
      : [[], []];
    const uMap = new Map(users.map((u) => [u.id, u]));
    const pMap = new Map(profiles.map((p) => [p.userId, p]));

    const filtered = entries.filter((e) => {
      if (!q) return true;
      const u = uMap.get(e.userId);
      const p = pMap.get(e.userId);
      const hay = `${e.instagramUsername} ${u?.email || ""} ${p?.name || ""}`.toLowerCase();
      return hay.includes(q);
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    const paged = filtered.slice((page - 1) * perPage, page * perPage);

    return NextResponse.json({
      success: true,
      total: filtered.length,
      page,
      total_pages: totalPages,
      participants: paged.map((e) => {
        const u = uMap.get(e.userId);
        const p = pMap.get(e.userId);
        const name = getDisplayName(p?.name, u?.email);
        return {
          user_id: e.userId,
          name,
          email: u?.email || "",
          instagram_username: e.instagramUsername,
          profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
          created_at: e.createdAt.toISOString(),
        };
      }),
    });
  }

  const st = await getOrCreateState();
  const [entries, winners] = await Promise.all([
    db.select().from(homeGiveawayEntry),
    db.select().from(homeGiveawayWinner),
  ]);
  const wIds = winners.map((w) => w.userId);
  const [wUsers, wProfs] = wIds.length
    ? await Promise.all([
        db.select().from(authUser).where(inArray(authUser.id, wIds)),
        db.select().from(homeProfile).where(inArray(homeProfile.userId, wIds)),
      ])
    : [[], []];
  const wuMap = new Map(wUsers.map((u) => [u.id, u]));
  const wpMap = new Map(wProfs.map((p) => [p.userId, p]));

  return NextResponse.json({
    success: true,
    is_full_admin: user.isAdmin,
    state: {
      is_active: st.isActive,
      show_timer: st.showTimer,
      timer_duration: st.timerDuration,
      timer_end_time: st.timerEndTime ? st.timerEndTime.toISOString() : null,
      total_entries: entries.length,
    },
    winners: winners.map((w) => {
      const p = wpMap.get(w.userId);
      const u = wuMap.get(w.userId);
      const name = getDisplayName(p?.name, u?.email);
      return {
        id: w.id,
        winner_type: w.winnerType,
        user_id: w.userId,
        name,
        email: u?.email || "",
        instagram_username: w.instagramUsername,
        profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
        won_at: w.wonAt.toISOString(),
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }

  const body = await req.json();
  const action = String(body?.action || "");
  const st = await getOrCreateState();
  const now = new Date();

  if (action === "toggle_active") {
    const next = !st.isActive;
    await db
      .update(homeGiveawayState)
      .set({ isActive: next, updatedAt: now, updatedById: user.id })
      .where(eq(homeGiveawayState.id, st.id));
    return NextResponse.json({ success: true, is_active: next });
  }

  if (action === "set_timer") {
    const showTimer = Boolean(body?.show_timer);
    const duration = Math.max(5, Number(body?.duration || 30));
    const endTime = showTimer ? new Date(Date.now() + duration * 1000) : null;
    await db
      .update(homeGiveawayState)
      .set({
        showTimer,
        timerDuration: duration,
        timerEndTime: endTime,
        updatedAt: now,
        updatedById: user.id,
      })
      .where(eq(homeGiveawayState.id, st.id));
    return NextResponse.json({
      success: true,
      show_timer: showTimer,
      timer_end_time: endTime ? endTime.toISOString() : null,
    });
  }

  if (action === "select_winner") {
    const winnerType = body?.winner_type === "second" ? "second" : "first";
    const winnerEmail = String(body?.winner_email || "").trim().toLowerCase();
    const isLive = Boolean(body?.is_live);

    const entries = await db.select().from(homeGiveawayEntry);
    if (entries.length === 0) {
      return NextResponse.json({ success: false, error: "No giveaway entries yet." }, { status: 400 });
    }

    const uIds = entries.map((e) => e.userId);
    const [users, profiles] = await Promise.all([
      db.select().from(authUser).where(inArray(authUser.id, uIds)),
      db.select().from(homeProfile).where(inArray(homeProfile.userId, uIds)),
    ]);
    const uMap = new Map(users.map((u) => [u.id, u]));
    const pMap = new Map(profiles.map((p) => [p.userId, p]));

    let chosenEntry = entries[Math.floor(Math.random() * entries.length)];
    if (winnerEmail) {
      const targetUser = users.find((u) => u.email.toLowerCase() === winnerEmail);
      const foundEntry = targetUser && entries.find((e) => e.userId === targetUser.id);
      if (!foundEntry) {
        return NextResponse.json(
          { success: false, error: "No giveaway entry found for that email." },
          { status: 404 }
        );
      }
      chosenEntry = foundEntry;
    }

    await db
      .delete(homeGiveawayWinner)
      .where(eq(homeGiveawayWinner.winnerType, winnerType));

    await db.insert(homeGiveawayWinner).values({
      winnerType,
      userId: chosenEntry.userId,
      instagramUsername: chosenEntry.instagramUsername,
      wonAt: now,
      wonById: user.id,
    });

    const wUser = uMap.get(chosenEntry.userId);
    const wProf = pMap.get(chosenEntry.userId);
    const name = getDisplayName(wProf?.name, wUser?.email);
    const pic = getProfilePicThumbUrl(wProf?.profilePic, name);

    if (isLive) {
      const noise = entries.slice(0, 12).map((e) => {
        const p = pMap.get(e.userId);
        const u = uMap.get(e.userId);
        return getDisplayName(p?.name, u?.email);
      });
      await triggerPusher("giveaway", "winner_announced", {
        winner_type: winnerType,
        user_id: chosenEntry.userId,
        name,
        pic,
        ig: chosenEntry.instagramUsername,
        noise,
      });
    }

    return NextResponse.json({
      success: true,
      winner: {
        winner_type: winnerType,
        user_id: chosenEntry.userId,
        name,
        pic,
        instagram_username: chosenEntry.instagramUsername,
      },
    });
  }

  if (action === "reset_winner") {
    const winnerType = body?.winner_type === "second" ? "second" : "first";
    await db
      .delete(homeGiveawayWinner)
      .where(eq(homeGiveawayWinner.winnerType, winnerType));
    return NextResponse.json({ success: true });
  }

  if (action === "clear_all") {
    if (!user.isAdmin) {
      return NextResponse.json({ success: false, error: "Full admin required" }, { status: 403 });
    }
    await db.delete(homeGiveawayWinner);
    await db.delete(homeGiveawayEntry);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
}
