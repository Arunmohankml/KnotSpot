import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { db } from "./db";
import {
  authUser,
  homeProfile,
  homeProfileImage,
  homeStaffMember,
  homeDailyLoginReward,
} from "./db/schema";
import { eq, sql } from "drizzle-orm";
import { applyCloudinaryTransform } from "./cloudinary";
import { formatCampusDisplay } from "./campus-config";
import { checkHardBan } from "./moderation";

export const SESSION_COOKIE_NAME = "knotspot_session";
export const ANON_SESSION_COOKIE_NAME = "knotspot_anon_sid";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function getSecretKey(): Uint8Array {
  const secret =
    process.env.SECRET_KEY || "knotspot-fallback-dev-secret-change-in-prod";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: number;
  email: string;
  skippedVerification?: boolean;
  roundsShown?: number;
  collegePreference?: string;
  confessionsFilter?: string;
  currentMatchId?: number | null;
  seenMatchIds?: number[];
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return await new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.userId !== "number") return null;
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getSessionPayload(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  return await verifySessionToken(raw);
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function updateSessionPayload(
  partial: Partial<SessionPayload>
): Promise<SessionPayload | null> {
  const current = await getSessionPayload();
  if (!current) return null;
  const next = { ...current, ...partial };
  await setSessionCookie(next);
  return next;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getOrCreateAnonSessionKey(): Promise<string> {
  const cookieStore = await cookies();
  let sid = cookieStore.get(ANON_SESSION_COOKIE_NAME)?.value;
  if (!sid) {
    sid = `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    cookieStore.set(ANON_SESSION_COOKIE_NAME, sid, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return sid;
}

export function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}

const STAFF_CACHE_TTL_MS = 60 * 1000;
let staffEmailCache: { ts: number; set: Set<string> } | null = null;
let staffEmailInflight: Promise<Set<string>> | null = null;

async function getStaffEmailSet(): Promise<Set<string>> {
  if (staffEmailCache && Date.now() - staffEmailCache.ts < STAFF_CACHE_TTL_MS) {
    return staffEmailCache.set;
  }
  if (staffEmailInflight) return staffEmailInflight;
  staffEmailInflight = db
    .select({ email: homeStaffMember.email })
    .from(homeStaffMember)
    .then((rows) => {
      const set = new Set(rows.map((r) => r.email.trim().toLowerCase()));
      staffEmailCache = { ts: Date.now(), set };
      return set;
    })
    .finally(() => {
      staffEmailInflight = null;
    });
  return staffEmailInflight;
}

export async function isStaffEmail(email?: string | null): Promise<boolean> {
  if (!email) return false;
  if (isAdminEmail(email)) return true;
  const staffSet = await getStaffEmailSet();
  return staffSet.has(email.trim().toLowerCase());
}

export function parseTags(raw?: string | null): string[] {
  if (!raw) return [];
  const cleaned = String(raw)
    .trim()
    .replace(/[\[\]'"]/g, "");
  return cleaned
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && t.toLowerCase() !== "none" && t !== "[]");
}

export function getProfilePicUrl(
  profilePic?: string | null,
  name?: string | null
): string {
  if (
    typeof profilePic === "string" &&
    (profilePic.startsWith("http://") || profilePic.startsWith("https://"))
  ) {
    return applyCloudinaryTransform(profilePic, "f_auto,q_auto,w_400");
  }
  const param = encodeURIComponent(name?.trim() || "User");
  return `https://ui-avatars.com/api/?name=${param}&background=e8f0d6&color=131512&size=256`;
}

export function getProfilePicThumbUrl(
  profilePic?: string | null,
  name?: string | null
): string {
  if (
    typeof profilePic === "string" &&
    (profilePic.startsWith("http://") || profilePic.startsWith("https://"))
  ) {
    return applyCloudinaryTransform(profilePic, "f_webp,q_40,w_300");
  }
  const param = encodeURIComponent(name?.trim() || "User");
  return `https://ui-avatars.com/api/?name=${param}&background=e8f0d6&color=131512&size=80`;
}

export function getGalleryImageUrl(image?: string | null): string {
  if (
    typeof image === "string" &&
    (image.startsWith("http://") || image.startsWith("https://"))
  ) {
    return applyCloudinaryTransform(image, "f_auto,q_auto,w_800");
  }
  return "https://placehold.co/600x600/e8f0d6/131512?text=Image+Not+Found";
}

export function getDisplayName(
  name?: string | null,
  email?: string | null,
  hideName?: boolean | null
): string {
  const base =
    name && name.trim() && name.trim().toLowerCase() !== "no name"
      ? name.trim()
      : email && email.includes("@")
      ? email.split("@")[0] || "User"
      : "No Name";
  if (hideName) {
    const first = base.charAt(0).toUpperCase() || "A";
    return `${first}***`;
  }
  return base;
}

export function isBasicProfileComplete(
  profile: typeof homeProfile.$inferSelect | null | undefined
): boolean {
  if (!profile) return false;
  return Boolean(
    profile.name?.trim() &&
      profile.age &&
      profile.gender?.trim() &&
      profile.campus?.trim() &&
      profile.nativePlace?.trim()
  );
}

export function getProfileMissingFields(
  profile: typeof homeProfile.$inferSelect | null | undefined,
  galleryCount: number
): string[] {
  const missing: string[] = [];
  if (!profile) return ["Profile"];
  if (!profile.profilePic) missing.push("Profile Picture");
  if (!profile.bio?.trim()) missing.push("Bio");
  if (!profile.livingPlace?.trim()) missing.push("Living Place");
  if (!profile.nativePlace?.trim()) missing.push("Native Place");
  if (!profile.course?.trim()) missing.push("Course");
  if (!profile.clgYear) missing.push("Year of Study");
  if (!profile.interestTags?.trim()) missing.push("Interests");
  if (!profile.lookingFor?.trim()) missing.push("Looking For");
  if (!profile.prefGender?.trim()) missing.push("Preferred Gender");
  if (galleryCount < 2) missing.push("At least 2 Gallery Photos");
  return missing;
}

export async function getRequestFingerprintAndIp(): Promise<{
  fingerprint: string;
  ip: string;
}> {
  const hdrs = await headers();
  const cookieStore = await cookies();
  const fp =
    hdrs.get("x-fingerprint") ||
    cookieStore.get("fp")?.value ||
    "";
  const forwarded = hdrs.get("x-forwarded-for");
  const ip = forwarded
    ? forwarded.split(",")[0].trim()
    : hdrs.get("x-real-ip") || "";
  return { fingerprint: fp, ip };
}

export interface AuthContextUser {
  id: number;
  username: string;
  email: string;
  isSuperuser: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  isModerator: boolean;
  isBanned: boolean;
  profile: (typeof homeProfile.$inferSelect & {
    displayName: string;
    campusDisplay: string;
    profilePicUrl: string;
    profilePicThumbUrl: string;
    interestTagsList: string[];
    languagesList: string[];
    motherTonguesList: string[];
    prefLanguagesList: string[];
  }) | null;
  galleryCount: number;
  basicComplete: boolean;
  session: SessionPayload;
}

export async function getCurrentUser(): Promise<AuthContextUser | null> {
  const session = await getSessionPayload();
  if (!session) return null;

  const [{ fingerprint, ip }, users, profiles, galleryCountRows] = await Promise.all([
    getRequestFingerprintAndIp(),
    db.select().from(authUser).where(eq(authUser.id, session.userId)).limit(1),
    db.select().from(homeProfile).where(eq(homeProfile.userId, session.userId)).limit(1),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(homeProfileImage)
      .innerJoin(homeProfile, eq(homeProfileImage.profileId, homeProfile.id))
      .where(eq(homeProfile.userId, session.userId)),
  ]);

  if (users.length === 0 || !users[0].isActive) return null;
  const user = users[0];
  const rawProfile = profiles[0] ?? null;
  const galleryCount = galleryCountRows[0]?.count ?? 0;

  const admin = isAdminEmail(user.email);
  const [banned, isStaff] = await Promise.all([
    checkHardBan({
      isBannedProfile: rawProfile?.isBanned ?? false,
      fingerprint,
      ip,
    }),
    admin || user.isSuperuser ? Promise.resolve(true) : isStaffEmail(user.email),
  ]);
  const moderator = admin || user.isSuperuser || isStaff;

  const hydratedProfile = rawProfile
    ? {
        ...rawProfile,
        displayName: getDisplayName(
          rawProfile.name,
          user.email,
          Boolean(rawProfile.hideName || rawProfile.privacyMode)
        ),
        campusDisplay: formatCampusDisplay(rawProfile.campus),
        profilePicUrl: getProfilePicUrl(rawProfile.profilePic, rawProfile.name),
        profilePicThumbUrl: getProfilePicThumbUrl(rawProfile.profilePic, rawProfile.name),
        interestTagsList: parseTags(rawProfile.interestTags),
        languagesList: parseTags(rawProfile.languages),
        motherTonguesList: parseTags(rawProfile.motherTongues),
        prefLanguagesList: parseTags(rawProfile.prefLanguages),
      }
    : null;

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    isSuperuser: user.isSuperuser,
    isStaff: user.isStaff,
    isAdmin: admin,
    isModerator: moderator,
    isBanned: banned,
    profile: hydratedProfile,
    galleryCount,
    basicComplete: isBasicProfileComplete(rawProfile),
    session,
  };
}

export function getTodayISTDateString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function checkDailyLoginReward(userId: number): Promise<boolean> {
  try {
    const today = getTodayISTDateString();
    const inserted = await db
      .insert(homeDailyLoginReward)
      .values({ userId, date: today, createdAt: new Date() })
      .onConflictDoNothing()
      .returning({ id: homeDailyLoginReward.id });

    if (inserted.length > 0) {
      await db
        .update(homeProfile)
        .set({ totalSparks: sql`${homeProfile.totalSparks} + 1` })
        .where(eq(homeProfile.userId, userId));
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
