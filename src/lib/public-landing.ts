import { db, pool } from "@/lib/db";
import { authUser, homeConfession, homeProfile } from "@/lib/db/schema";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { formatCampusDisplay, getCampusNamesByOrg } from "./campus-config";
import { slugifyKnotTitle } from "./knots-sanitize";

export interface PublicLandingPulse {
  totalStudents: number;
  confessions: Array<{
    id: number;
    content: string;
    campusDisplay: string;
    likesCount: number;
  }>;
  knots: Array<{
    id: number;
    slug: string;
    title: string;
    category: string;
    campusDisplay: string;
    upvoteCount: number;
    commentCount: number;
  }>;
}

const PULSE_TTL_MS = 120 * 1000;
const pulseCache = new Map<string, { ts: number; data: PublicLandingPulse }>();

export async function getPublicLandingPulse(opts?: {
  org?: "SRM" | "VIT" | "Amrita" | null;
  campusName?: string | null;
  campusCode?: string | null;
}): Promise<PublicLandingPulse> {
  const key = `${opts?.org || "all"}:${opts?.campusCode || "all"}`;
  const hit = pulseCache.get(key);
  if (hit && Date.now() - hit.ts < PULSE_TTL_MS) {
    return hit.data;
  }

  try {
    const campusNames = opts?.campusName
      ? [opts.campusName, opts.campusCode || ""].filter(Boolean)
      : opts?.org
      ? getCampusNamesByOrg(opts.org)
      : null;

    const [totalUsersRow, scopedConfessions, globalConfessions, scopedKnotsRes, globalKnotsRes] =
      await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(authUser),
        campusNames && campusNames.length > 0
          ? db
              .select({
                id: homeConfession.id,
                content: homeConfession.content,
                campus: homeConfession.campus,
                likesCount: homeConfession.likesCount,
              })
              .from(homeConfession)
              .where(
                and(
                  eq(homeConfession.moderationStatus, "approved"),
                  inArray(homeConfession.campus, campusNames)
                )
              )
              .orderBy(desc(homeConfession.createdAt))
              .limit(3)
          : Promise.resolve([]),
        db
          .select({
            id: homeConfession.id,
            content: homeConfession.content,
            campus: homeConfession.campus,
            likesCount: homeConfession.likesCount,
          })
          .from(homeConfession)
          .where(eq(homeConfession.moderationStatus, "approved"))
          .orderBy(desc(homeConfession.createdAt))
          .limit(3),
        campusNames && campusNames.length > 0
          ? pool.query(
              `SELECT p.id, p.title, p.category, p.campus,
                      COALESCE(v.cnt, 0)::int AS upvote_count,
                      COALESCE(c.cnt, 0)::int AS comment_count
               FROM home_knotpost p
               LEFT JOIN (SELECT post_id, COUNT(*) AS cnt FROM home_knotvote GROUP BY post_id) v ON v.post_id = p.id
               LEFT JOIN (SELECT post_id, COUNT(*) AS cnt FROM home_knotcomment WHERE is_deleted = false GROUP BY post_id) c ON c.post_id = p.id
               WHERE p.campus = ANY($1::text[]) OR p.college = $2
               ORDER BY p.created_at DESC
               LIMIT 3`,
              [campusNames, opts?.org || ""]
            )
          : Promise.resolve({ rows: [] }),
        pool.query(
          `SELECT p.id, p.title, p.category, p.campus,
                  COALESCE(v.cnt, 0)::int AS upvote_count,
                  COALESCE(c.cnt, 0)::int AS comment_count
           FROM home_knotpost p
           LEFT JOIN (SELECT post_id, COUNT(*) AS cnt FROM home_knotvote GROUP BY post_id) v ON v.post_id = p.id
           LEFT JOIN (SELECT post_id, COUNT(*) AS cnt FROM home_knotcomment WHERE is_deleted = false GROUP BY post_id) c ON c.post_id = p.id
           ORDER BY p.created_at DESC
           LIMIT 3`
        ),
      ]);

    const confRows = scopedConfessions.length > 0 ? scopedConfessions : globalConfessions;
    const knotRows =
      scopedKnotsRes.rows.length > 0 ? scopedKnotsRes.rows : globalKnotsRes.rows;

    const data: PublicLandingPulse = {
      totalStudents: (totalUsersRow[0]?.count ?? 0) + 273,
      confessions: confRows.map((c) => ({
        id: c.id,
        content: c.content.length > 150 ? `${c.content.slice(0, 147)}…` : c.content,
        campusDisplay: formatCampusDisplay(c.campus) || "Campus",
        likesCount: c.likesCount,
      })),
      knots: (
        knotRows as Array<{
          id: number;
          title: string;
          category: string;
          campus: string;
          upvote_count: number;
          comment_count: number;
        }>
      ).map((k) => ({
        id: Number(k.id),
        slug: slugifyKnotTitle(k.title),
        title: k.title,
        category: k.category || "Discussion",
        campusDisplay: formatCampusDisplay(k.campus) || "All Campuses",
        upvoteCount: Number(k.upvote_count || 0),
        commentCount: Number(k.comment_count || 0),
      })),
    };

    pulseCache.set(key, { ts: Date.now(), data });
    return data;
  } catch {
    return {
      totalStudents: 2500,
      confessions: [],
      knots: [],
    };
  }
}

export async function getCampusStudentCounts(): Promise<Record<"SRM" | "VIT" | "Amrita", number>> {
  try {
    const rows = await db
      .select({ campus: homeProfile.campus, count: sql<number>`count(*)::int` })
      .from(homeProfile)
      .groupBy(homeProfile.campus);

    const counts: Record<"SRM" | "VIT" | "Amrita", number> = { SRM: 0, VIT: 0, Amrita: 0 };
    for (const org of ["SRM", "VIT", "Amrita"] as const) {
      const names = new Set(getCampusNamesByOrg(org).map((n) => n.toLowerCase()));
      for (const r of rows) {
        if (r.campus && names.has(r.campus.toLowerCase())) {
          counts[org] += r.count;
        }
      }
    }
    return counts;
  } catch {
    return { SRM: 0, VIT: 0, Amrita: 0 };
  }
}
