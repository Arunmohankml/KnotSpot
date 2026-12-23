import { NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeBannedIdentifier,
  homeConfession,
  homeConfessionReport,
  homeDailyQuestion,
  homeEvent,
  homeProfile,
  homeQuestionOption,
  homeQuestionSuggestion,
  homeQuestionVote,
  homeUserReport,
} from "@/lib/db/schema";
import { asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff access required" }, { status: 403 });
  }

  const [
    totalUsersRow,
    pendingEventsRow,
    manualReviewProfiles,
    userReports,
    flaggedConfessions,
    confessionReports,
    allUsers,
    allProfiles,
    bannedIds,
    qotdQuestions,
    qotdSuggestions,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(authUser),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(homeEvent)
      .where(eq(homeEvent.status, "pending")),
    db
      .select()
      .from(homeProfile)
      .where(eq(homeProfile.verificationStatus, "manual_review"))
      .orderBy(desc(homeProfile.updatedAt)),
    db.select().from(homeUserReport).orderBy(desc(homeUserReport.createdAt)).limit(50),
    db
      .select()
      .from(homeConfession)
      .where(
        or(
          eq(homeConfession.isFlagged, true),
          eq(homeConfession.moderationStatus, "pending_review"),
          eq(homeConfession.moderationStatus, "rejected")
        )
      )
      .orderBy(desc(homeConfession.createdAt)),
    db.select().from(homeConfessionReport),
    db.select().from(authUser).orderBy(desc(authUser.dateJoined)),
    db.select().from(homeProfile),
    db
      .select()
      .from(homeBannedIdentifier)
      .orderBy(desc(homeBannedIdentifier.createdAt))
      .limit(50),
    db.select().from(homeDailyQuestion).orderBy(desc(homeDailyQuestion.date)).limit(15),
    db
      .select()
      .from(homeQuestionSuggestion)
      .orderBy(desc(homeQuestionSuggestion.createdAt))
      .limit(30),
  ]);

  const uMap = new Map(allUsers.map((u) => [u.id, u]));
  const pMap = new Map(allProfiles.map((p) => [p.userId, p]));

  const cReportMap = new Map<number, typeof confessionReports>();
  for (const r of confessionReports) {
    const arr = cReportMap.get(r.confessionId) || [];
    arr.push(r);
    cReportMap.set(r.confessionId, arr);
  }

  // QOTD options & votes
  const qIds = qotdQuestions.map((q) => q.id);
  const qOpts = qIds.length
    ? await db
        .select()
        .from(homeQuestionOption)
        .where(inArray(homeQuestionOption.questionId, qIds))
        .orderBy(asc(homeQuestionOption.order))
    : [];
  const optIds = qOpts.map((o) => o.id);
  const qVotes = optIds.length
    ? await db
        .select()
        .from(homeQuestionVote)
        .where(inArray(homeQuestionVote.optionId, optIds))
    : [];

  const optVoteCount = new Map<number, number>();
  for (const v of qVotes) {
    optVoteCount.set(v.optionId, (optVoteCount.get(v.optionId) || 0) + 1);
  }

  return NextResponse.json({
    success: true,
    is_full_admin: user.isAdmin,
    stats: {
      total_users: totalUsersRow[0]?.count ?? 0,
      pending_faces: manualReviewProfiles.length,
      user_reports: userReports.length,
      flagged_confessions: flaggedConfessions.length,
      pending_events: pendingEventsRow[0]?.count ?? 0,
      pending_qotd_suggestions: qotdSuggestions.filter((s) => s.status === "pending").length,
    },
    manual_reviews: manualReviewProfiles.map((p) => {
      const u = uMap.get(p.userId);
      const name = getDisplayName(p.name, u?.email);
      return {
        user_id: p.userId,
        name,
        email: u?.email || "",
        gender: p.gender,
        campus_display: formatCampusDisplay(p.campus),
        profile_pic: getProfilePicThumbUrl(p.profilePic, name),
        verification_image: p.verificationImage,
        verification_status: p.verificationStatus,
      };
    }),
    user_reports: userReports.map((r) => {
      const repU = uMap.get(r.reporterId);
      const repP = pMap.get(r.reporterId);
      const tgtU = uMap.get(r.reportedUserId);
      const tgtP = pMap.get(r.reportedUserId);
      return {
        id: r.id,
        reporter_id: r.reporterId,
        reporter_name: getDisplayName(repP?.name, repU?.email),
        reported_user_id: r.reportedUserId,
        reported_name: getDisplayName(tgtP?.name, tgtU?.email),
        reported_email: tgtU?.email || "",
        reasons: r.reasons,
        other_reason: r.otherReason,
        chat_snapshot: user.isAdmin ? r.chatSnapshot : [],
        created_at: r.createdAt.toISOString(),
      };
    }),
    flagged_confessions: flaggedConfessions.map((c) => {
      const reps = cReportMap.get(c.id) || [];
      const u = c.userId ? uMap.get(c.userId) : undefined;
      const p = c.userId ? pMap.get(c.userId) : undefined;
      const authorName = c.userId ? getDisplayName(p?.name, u?.email) : null;
      return {
        id: c.id,
        content: c.content,
        image: c.image,
        campus_display: formatCampusDisplay(c.campus),
        moderation_status: c.moderationStatus,
        moderation_reason: c.moderationReason,
        is_flagged: c.isFlagged,
        poster_fingerprint: c.posterFingerprint,
        report_count: reps.length,
        report_reasons: reps.flatMap((r) => r.reasons),
        created_at: c.createdAt.toISOString(),
        author:
          c.userId && authorName
            ? {
                user_id: c.userId,
                name: authorName,
                profile_pic: getProfilePicThumbUrl(p?.profilePic, authorName),
              }
            : null,
      };
    }),
    users: user.isAdmin
      ? allUsers.map((u) => {
          const p = pMap.get(u.id);
          const name = getDisplayName(p?.name, u.email);
          return {
            id: u.id,
            email: u.email,
            name,
            campus: p?.campus || "",
            campus_display: formatCampusDisplay(p?.campus),
            age: p?.age ?? null,
            gender: p?.gender || "",
            profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
            is_face_verified: Boolean(p?.isFaceVerified),
            is_banned: Boolean(p?.isBanned),
            is_discoverable: Boolean(p?.isDiscoverable),
            date_joined: u.dateJoined.toISOString(),
          };
        })
      : [],
    banned_identifiers: user.isAdmin
      ? bannedIds.map((b) => ({
          id: b.id,
          fingerprint: b.fingerprint,
          reason: b.reason,
          is_shadow_ban: b.isShadowBan,
          created_at: b.createdAt.toISOString(),
        }))
      : [],
    qotd: user.isAdmin
      ? {
          questions: qotdQuestions.map((q) => {
            const opts = qOpts
              .filter((o) => o.questionId === q.id)
              .map((o) => ({
                id: o.id,
                text: o.text,
                votes: optVoteCount.get(o.id) || 0,
              }));
            return {
              id: q.id,
              question_text: q.questionText,
              date: q.date,
              is_active: q.isActive,
              is_admin_question: q.isAdminQuestion,
              options: opts,
            };
          }),
          suggestions: qotdSuggestions.map((s) => {
            const su = uMap.get(s.suggestedById);
            const sp = pMap.get(s.suggestedById);
            return {
              id: s.id,
              question_text: s.questionText,
              options: s.options,
              status: s.status,
              suggested_by_name: getDisplayName(sp?.name, su?.email),
              suggested_by_id: s.suggestedById,
              created_at: s.createdAt.toISOString(),
            };
          }),
        }
      : null,
  });
}
