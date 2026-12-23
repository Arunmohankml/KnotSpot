import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getTodayISTDateString } from "@/lib/auth";
import { db, pool } from "@/lib/db";
import {
  homeBannedIdentifier,
  homeConfession,
  homeConfessionComment,
  homeConfessionLike,
  homeConfessionReport,
  homeDailyQuestion,
  homeProfile,
  homeQuestionOption,
  homeQuestionSuggestion,
  homeQuestionVote,
  homeUserReport,
} from "@/lib/db/schema";
import { eq, inArray, or } from "drizzle-orm";
import { analyzeConfessionWithAI } from "@/lib/confession-ai";

const ADMIN_ONLY_ACTIONS = new Set([
  "clear_wall",
  "ban_user",
  "unban_user",
  "delete_user",
  "ban_fingerprint",
  "shadow_ban_fingerprint",
  "unban_fingerprint",
  "reset_verification",
  "qotd_post_question",
  "qotd_toggle_active",
  "qotd_approve_suggestion",
  "qotd_reject_suggestion",
  "qotd_delete_suggestion",
  "qotd_delete_question",
]);

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff access required" }, { status: 403 });
  }

  const body = await req.json();
  const action = String(body?.action || "");

  if (ADMIN_ONLY_ACTIONS.has(action) && !user.isAdmin) {
    return NextResponse.json({ success: false, error: "Full admin required" }, { status: 403 });
  }

  try {
    switch (action) {
      case "approve_confession": {
        const cid = Number(body.confession_id);
        await db
          .update(homeConfession)
          .set({ moderationStatus: "approved", isFlagged: false, moderationReason: "" })
          .where(eq(homeConfession.id, cid));
        await db.delete(homeConfessionReport).where(eq(homeConfessionReport.confessionId, cid));
        return NextResponse.json({ success: true, message: "Confession approved." });
      }
      case "reject_confession":
      case "delete_confession": {
        const cid = Number(body.confession_id);
        await db.delete(homeConfessionComment).where(eq(homeConfessionComment.confessionId, cid));
        await db.delete(homeConfessionLike).where(eq(homeConfessionLike.confessionId, cid));
        await db.delete(homeConfessionReport).where(eq(homeConfessionReport.confessionId, cid));
        await db.delete(homeConfession).where(eq(homeConfession.id, cid));
        return NextResponse.json({ success: true, message: "Confession deleted." });
      }
      case "bulk_delete_confessions": {
        const ids = Array.isArray(body.confession_ids)
          ? body.confession_ids.map(Number).filter((n: number) => Number.isFinite(n) && n > 0)
          : [];
        if (ids.length === 0) {
          return NextResponse.json({ success: false, error: "No confessions selected." }, { status: 400 });
        }
        await db.delete(homeConfessionComment).where(inArray(homeConfessionComment.confessionId, ids));
        await db.delete(homeConfessionLike).where(inArray(homeConfessionLike.confessionId, ids));
        await db.delete(homeConfessionReport).where(inArray(homeConfessionReport.confessionId, ids));
        await db.delete(homeConfession).where(inArray(homeConfession.id, ids));
        return NextResponse.json({
          success: true,
          message: `Deleted ${ids.length} confessions.`,
        });
      }
      case "bulk_approve_confessions": {
        const ids = Array.isArray(body.confession_ids)
          ? body.confession_ids.map(Number).filter((n: number) => Number.isFinite(n) && n > 0)
          : [];
        if (ids.length === 0) {
          return NextResponse.json({ success: false, error: "No confessions selected." }, { status: 400 });
        }
        await db
          .update(homeConfession)
          .set({ moderationStatus: "approved", isFlagged: false, moderationReason: "" })
          .where(inArray(homeConfession.id, ids));
        await db.delete(homeConfessionReport).where(inArray(homeConfessionReport.confessionId, ids));
        return NextResponse.json({
          success: true,
          message: `Approved ${ids.length} confessions.`,
        });
      }
      case "dismiss_confession": {
        const cid = Number(body.confession_id);
        await db
          .update(homeConfession)
          .set({ isFlagged: false })
          .where(eq(homeConfession.id, cid));
        await db.delete(homeConfessionReport).where(eq(homeConfessionReport.confessionId, cid));
        return NextResponse.json({ success: true, message: "Reports dismissed." });
      }
      case "delete_user_report": {
        const rid = Number(body.report_id);
        await db.delete(homeUserReport).where(eq(homeUserReport.id, rid));
        return NextResponse.json({ success: true, message: "Report dismissed." });
      }
      case "approve_face": {
        const uid = Number(body.user_id);
        await db
          .update(homeProfile)
          .set({ isFaceVerified: true, verificationStatus: "verified", updatedAt: new Date() })
          .where(eq(homeProfile.userId, uid));
        return NextResponse.json({ success: true, message: "Face verified!" });
      }
      case "reject_face": {
        const uid = Number(body.user_id);
        await db
          .update(homeProfile)
          .set({
            isFaceVerified: false,
            isDiscoverable: false,
            verificationStatus: "rejected",
            updatedAt: new Date(),
          })
          .where(eq(homeProfile.userId, uid));
        return NextResponse.json({ success: true, message: "Face rejected." });
      }
      case "reset_verification": {
        const uid = Number(body.user_id);
        await db
          .update(homeProfile)
          .set({
            isFaceVerified: false,
            isDiscoverable: false,
            verificationStatus: "pending",
            verificationImage: null,
            profilePic: null,
            updatedAt: new Date(),
          })
          .where(eq(homeProfile.userId, uid));
        return NextResponse.json({ success: true, message: "Verification reset." });
      }
      case "ban_user": {
        const uid = Number(body.user_id);
        await db
          .update(homeProfile)
          .set({ isBanned: true, isDiscoverable: false, updatedAt: new Date() })
          .where(eq(homeProfile.userId, uid));
        return NextResponse.json({ success: true, message: "User banned." });
      }
      case "unban_user": {
        const uid = Number(body.user_id);
        await db
          .update(homeProfile)
          .set({ isBanned: false, updatedAt: new Date() })
          .where(eq(homeProfile.userId, uid));
        return NextResponse.json({ success: true, message: "User unbanned." });
      }
      case "delete_user": {
        const uid = Number(body.user_id);
        if (uid === user.id) {
          return NextResponse.json({ success: false, error: "Cannot delete yourself." }, { status: 400 });
        }
        await pool.query("DELETE FROM home_profile WHERE user_id = $1", [uid]);
        await pool.query("DELETE FROM auth_user WHERE id = $1", [uid]);
        return NextResponse.json({ success: true, message: "User deleted." });
      }
      case "ban_fingerprint":
      case "shadow_ban_fingerprint": {
        const fp = String(body.fingerprint || "").trim();
        const reason = String(body.reason || "Admin action").trim();
        const isShadow = action === "shadow_ban_fingerprint";
        if (!fp) return NextResponse.json({ success: false, error: "Fingerprint required" }, { status: 400 });
        const existing = await db
          .select()
          .from(homeBannedIdentifier)
          .where(eq(homeBannedIdentifier.fingerprint, fp))
          .limit(1);
        if (existing.length > 0) {
          await db
            .update(homeBannedIdentifier)
            .set({ isShadowBan: isShadow, reason })
            .where(eq(homeBannedIdentifier.id, existing[0].id));
        } else {
          await db.insert(homeBannedIdentifier).values({
            fingerprint: fp,
            reason,
            isShadowBan: isShadow,
            createdAt: new Date(),
          });
        }
        return NextResponse.json({
          success: true,
          message: isShadow ? "Shadow ban applied." : "Hard ban applied.",
        });
      }
      case "unban_fingerprint": {
        const bid = Number(body.ban_id);
        await db.delete(homeBannedIdentifier).where(eq(homeBannedIdentifier.id, bid));
        return NextResponse.json({ success: true, message: "Device unbanned." });
      }
      case "qotd_post_question": {
        const text = String(body.question_text || "").trim();
        const dateStr = String(body.date || getTodayISTDateString()).trim();
        const options = (Array.isArray(body.options) ? body.options : [])
          .map((o: unknown) => String(o || "").trim())
          .filter(Boolean);
        if (!text || options.length < 2) {
          return NextResponse.json(
            { success: false, error: "Question and at least 2 options required." },
            { status: 400 }
          );
        }
        await db.update(homeDailyQuestion).set({ isActive: false });
        // Remove existing question for that date if any to respect unique date constraint
        const [existingDateQ] = await db
          .select()
          .from(homeDailyQuestion)
          .where(eq(homeDailyQuestion.date, dateStr))
          .limit(1);
        if (existingDateQ) {
          await db
            .update(homeDailyQuestion)
            .set({ questionText: text, isActive: true, isAdminQuestion: true, createdById: user.id })
            .where(eq(homeDailyQuestion.id, existingDateQ.id));
          const oldOpts = await db
            .select({ id: homeQuestionOption.id })
            .from(homeQuestionOption)
            .where(eq(homeQuestionOption.questionId, existingDateQ.id));
          const oldOptIds = oldOpts.map((o) => o.id);
          if (oldOptIds.length > 0) {
            await db
              .delete(homeQuestionVote)
              .where(inArray(homeQuestionVote.optionId, oldOptIds));
          }
          await db
            .delete(homeQuestionOption)
            .where(eq(homeQuestionOption.questionId, existingDateQ.id));
          for (let i = 0; i < options.length; i++) {
            await db.insert(homeQuestionOption).values({
              questionId: existingDateQ.id,
              text: options[i].slice(0, 200),
              order: i,
            });
          }
        } else {
          const [insertedQ] = await db
            .insert(homeDailyQuestion)
            .values({
              questionText: text,
              isAdminQuestion: true,
              createdById: user.id,
              date: dateStr,
              isActive: true,
              createdAt: new Date(),
            })
            .returning();
          for (let i = 0; i < options.length; i++) {
            await db.insert(homeQuestionOption).values({
              questionId: insertedQ.id,
              text: options[i].slice(0, 200),
              order: i,
            });
          }
        }
        return NextResponse.json({ success: true, message: "Question posted!" });
      }
      case "qotd_toggle_active": {
        const qid = Number(body.question_id);
        const [q] = await db
          .select()
          .from(homeDailyQuestion)
          .where(eq(homeDailyQuestion.id, qid))
          .limit(1);
        if (!q) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
        const nextActive = !q.isActive;
        if (nextActive) {
          await db.update(homeDailyQuestion).set({ isActive: false });
        }
        await db
          .update(homeDailyQuestion)
          .set({ isActive: nextActive })
          .where(eq(homeDailyQuestion.id, qid));
        return NextResponse.json({ success: true, is_active: nextActive });
      }
      case "qotd_approve_suggestion": {
        const sid = Number(body.suggestion_id);
        const [sug] = await db
          .select()
          .from(homeQuestionSuggestion)
          .where(eq(homeQuestionSuggestion.id, sid))
          .limit(1);
        if (!sug) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
        await db
          .update(homeQuestionSuggestion)
          .set({ status: "approved" })
          .where(eq(homeQuestionSuggestion.id, sid));
        await db.update(homeDailyQuestion).set({ isActive: false });
        const todayStr = getTodayISTDateString();
        const [existingToday] = await db
          .select()
          .from(homeDailyQuestion)
          .where(eq(homeDailyQuestion.date, todayStr))
          .limit(1);
        let qId: number;
        if (existingToday) {
          await db
            .update(homeDailyQuestion)
            .set({
              questionText: sug.questionText,
              isAdminQuestion: false,
              createdById: sug.suggestedById,
              isActive: true,
            })
            .where(eq(homeDailyQuestion.id, existingToday.id));
          const oldOpts = await db
            .select({ id: homeQuestionOption.id })
            .from(homeQuestionOption)
            .where(eq(homeQuestionOption.questionId, existingToday.id));
          const oldOptIds = oldOpts.map((o) => o.id);
          if (oldOptIds.length > 0) {
            await db
              .delete(homeQuestionVote)
              .where(inArray(homeQuestionVote.optionId, oldOptIds));
          }
          await db
            .delete(homeQuestionOption)
            .where(eq(homeQuestionOption.questionId, existingToday.id));
          qId = existingToday.id;
        } else {
          const [insertedQ] = await db
            .insert(homeDailyQuestion)
            .values({
              questionText: sug.questionText,
              isAdminQuestion: false,
              createdById: sug.suggestedById,
              date: todayStr,
              isActive: true,
              createdAt: new Date(),
            })
            .returning();
          qId = insertedQ.id;
        }
        for (let i = 0; i < sug.options.length; i++) {
          await db.insert(homeQuestionOption).values({
            questionId: qId,
            text: String(sug.options[i]).slice(0, 200),
            order: i,
          });
        }
        return NextResponse.json({ success: true, message: "Suggestion approved & published!" });
      }
      case "qotd_reject_suggestion": {
        const sid = Number(body.suggestion_id);
        await db
          .update(homeQuestionSuggestion)
          .set({ status: "rejected" })
          .where(eq(homeQuestionSuggestion.id, sid));
        return NextResponse.json({ success: true });
      }
      case "qotd_delete_suggestion": {
        const sid = Number(body.suggestion_id);
        await db.delete(homeQuestionSuggestion).where(eq(homeQuestionSuggestion.id, sid));
        return NextResponse.json({ success: true });
      }
      case "qotd_delete_question": {
        const qid = Number(body.question_id);
        const oldOpts = await db
          .select({ id: homeQuestionOption.id })
          .from(homeQuestionOption)
          .where(eq(homeQuestionOption.questionId, qid));
        const oldOptIds = oldOpts.map((o) => o.id);
        if (oldOptIds.length > 0) {
          await db
            .delete(homeQuestionVote)
            .where(inArray(homeQuestionVote.optionId, oldOptIds));
        }
        await db.delete(homeQuestionOption).where(eq(homeQuestionOption.questionId, qid));
        await db.delete(homeDailyQuestion).where(eq(homeDailyQuestion.id, qid));
        return NextResponse.json({ success: true });
      }
      case "ai_audit_confessions": {
        const approvedRows = await db
          .select({
            id: homeConfession.id,
            content: homeConfession.content,
            userId: homeConfession.userId,
          })
          .from(homeConfession)
          .where(eq(homeConfession.moderationStatus, "approved"));
        const authorIds = Array.from(
          new Set(approvedRows.map((r) => r.userId).filter((id): id is number => id !== null))
        );
        const authorProfiles = authorIds.length
          ? await db
              .select({ userId: homeProfile.userId, gender: homeProfile.gender })
              .from(homeProfile)
              .where(inArray(homeProfile.userId, authorIds))
          : [];
        const genderMap = new Map(authorProfiles.map((p) => [p.userId, p.gender]));

        let flaggedCount = 0;
        for (const row of approvedRows) {
          const res = await analyzeConfessionWithAI(row.content, {
            authorGender: row.userId ? genderMap.get(row.userId) : null,
          });
          if (!res.isConfession) {
            flaggedCount++;
            await db
              .update(homeConfession)
              .set({
                moderationStatus: "pending_review",
                moderationReason: res.reason || `ai_non_confession:${res.category}`,
                isFlagged: true,
              })
              .where(eq(homeConfession.id, row.id));
          }
        }
        return NextResponse.json({
          success: true,
          flagged_count: flaggedCount,
          scanned_count: approvedRows.length,
          message: `AI scanned ${approvedRows.length} confessions and moved ${flaggedCount} non-confessions to admin review.`,
        });
      }
      case "ai_recheck_held_confessions": {
        const heldRows = await db
          .select({
            id: homeConfession.id,
            content: homeConfession.content,
            userId: homeConfession.userId,
            moderationReason: homeConfession.moderationReason,
          })
          .from(homeConfession)
          .where(
            or(
              eq(homeConfession.moderationStatus, "pending_review"),
              eq(homeConfession.moderationStatus, "rejected")
            )
          );
        const authorIds = Array.from(
          new Set(heldRows.map((r) => r.userId).filter((id): id is number => id !== null))
        );
        const authorProfiles = authorIds.length
          ? await db
              .select({ userId: homeProfile.userId, gender: homeProfile.gender })
              .from(homeProfile)
              .where(inArray(homeProfile.userId, authorIds))
          : [];
        const genderMap = new Map(authorProfiles.map((p) => [p.userId, p.gender]));

        let restoredCount = 0;
        for (const row of heldRows) {
          if (row.moderationReason === "shadow_ban") continue;
          const res = await analyzeConfessionWithAI(row.content, {
            authorGender: row.userId ? genderMap.get(row.userId) : null,
          });
          if (res.isConfession) {
            restoredCount++;
            await db
              .update(homeConfession)
              .set({
                moderationStatus: "approved",
                moderationReason: "",
                isFlagged: false,
              })
              .where(eq(homeConfession.id, row.id));
          }
        }
        return NextResponse.json({
          success: true,
          restored_count: restoredCount,
          scanned_count: heldRows.length,
          message: `Re-checked ${heldRows.length} held confessions and restored ${restoredCount} valid confessions to Live.`,
        });
      }
      case "clear_wall": {
        return NextResponse.json({
          success: false,
          error: "Public drawing wall is temporarily disabled.",
        });
      }
      default:
        return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
    }
  } catch (err) {
    console.error("master/action error:", err);
    return NextResponse.json({ success: false, error: "Action failed" }, { status: 500 });
  }
}
