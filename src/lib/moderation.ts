import { db } from "./db";
import { homeBannedIdentifier, homeConfession, homeConfessionRateLimit } from "./db/schema";
import { and, desc, eq, gte, lt } from "drizzle-orm";

export const BLOCKED_WORDS = [
  "fuck", "fucking", "fucker", "fucked", "fk", "fuk", "fck",
  "asshole", "bitch", "bitches", "bastard",
  "dick", "cock", "pussy", "cunt", "slut", "whore",
  "sex", "horny", "nude", "nudes", "porn",
  "boobs", "boob", "tits", "tit",
  "motherfucker", "mf",
  "punda", "pundai", "thevdiya", "thevidiya", "myiru", "otha", "oothu",
  "sunni", "koothi", "soothu", "naaiku", "naaye", "pottai", "kena",
  "sakkadam", "oombu", "kaai", "lavada", "lavde", "lavdya",
  "madarchod", "behenchod", "chutiya", "chut", "lund", "gaand",
  "bhosdike", "bhosdi", "randi", "suar", "harami", "haramzada",
  "kamina", "kamini", "sala", "saali", "kutte", "kamine",
];

const STRICT_WORDS = new Set([
  "sex",
  "tit",
  "tits",
  "fk",
  "mf",
  "randi",
  "chut",
  "gaand",
  "kaai",
  "otha",
]);

function escapeReg(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const LEET_MAP: Record<string, string> = {
  "0": "o",
  "1": "i",
  "!": "i",
  "3": "e",
  "4": "a",
  "@": "a",
  "5": "s",
  "$": "s",
  "7": "t",
  "+": "t",
  "8": "b",
};

const COMMON_NAMES = new Set([
  "arun", "arjun", "ajay", "akash", "aman", "aditya", "anand", "ankit",
  "ankita", "ananya", "anjali", "aishwarya", "bharath", "bala",
  "charan", "deepak", "divya", "dinesh", "dhanush", "ganesh",
  "harish", "hari", "ismail", "ishaan", "jagan", "jayesh", "karthik",
  "kavya", "krishna", "keerthi", "kumar", "lakshmi", "lavanya",
  "manoj", "meera", "mohan", "mugil", "nithya", "nithin", "nisha",
  "pooja", "priya", "priyanka", "rahul", "rajan", "rajesh", "ram",
  "ramya", "ranjith", "ravi", "rohith", "sai", "santhosh", "sandhya",
  "saranya", "selvam", "senthil", "shiva", "shruti", "siddharth",
  "sneha", "subash", "sudha", "suresh", "swetha", "tamil", "thiru",
  "usha", "venkat", "vijay", "vikram", "vinoth", "vishal", "yuvan",
]);

function normalizeTextTech(text: string): string {
  const lowered = text
    .toLowerCase()
    .split("")
    .map((ch) => LEET_MAP[ch] ?? ch)
    .join("");
  return lowered.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function removeRepeats(text: string): string {
  return text.replace(/(.)\1+/g, "$1");
}

function compactText(text: string): string {
  return removeRepeats(normalizeTextTech(text).replace(/[^a-z]/g, ""));
}

function normalizedWords(text: string): string[] {
  return normalizeTextTech(text)
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map(removeRepeats);
}

export function checkBadWords(message: string): {
  safe: boolean;
  detected: string[];
  status: "verified" | "warning";
} {
  const normalizedSpace = normalizeTextTech(message)
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const rawWords = normalizedSpace.split(/\s+/).filter(Boolean);
  const words = normalizedWords(message);
  const detected = new Set<string>();

  for (const bad of BLOCKED_WORDS) {
    const cleanRaw = bad.toLowerCase().replace(/[^a-z]/g, "");
    const cleanBad = compactText(bad);
    if (!cleanRaw || !cleanBad) continue;
    // Short/strict words must match raw word tokens so "ass" never collapses into "as" and "butt" never into "but"
    if (STRICT_WORDS.has(cleanRaw) || cleanRaw.length <= 5) {
      if (rawWords.includes(cleanRaw)) detected.add(bad);
    } else {
      const rx = new RegExp(`\\b${escapeReg(cleanBad)}`, "i");
      if (words.includes(cleanBad) || rx.test(normalizedSpace)) {
        detected.add(bad);
      }
    }
  }

  const list = Array.from(detected).sort();
  return {
    safe: list.length === 0,
    detected: list,
    status: list.length === 0 ? "verified" : "warning",
  };
}

export function checkNameMention(text: string): boolean {
  if (/\b([A-Z][a-z]{2,})\s+([A-Z][a-z]{2,})\b/.test(text)) {
    return true;
  }
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length >= 5) {
    for (let i = 1; i < words.length; i++) {
      const clean = words[i].replace(/[^a-z]/g, "");
      if (COMMON_NAMES.has(clean)) return true;
    }
  }
  return false;
}

export async function checkDuplicateConfession(
  text: string,
  fingerprint: string,
  userId?: number | null
): Promise<boolean> {
  if (!fingerprint && !userId) return false;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const rows = await db
    .select({ content: homeConfession.content })
    .from(homeConfession)
    .where(
      and(
        gte(homeConfession.createdAt, since),
        fingerprint
          ? eq(homeConfession.posterFingerprint, fingerprint)
          : eq(homeConfession.userId, userId!)
      )
    )
    .orderBy(desc(homeConfession.createdAt))
    .limit(20);

  const newSet = new Set(normalizedWords(text));
  if (newSet.size === 0) return false;

  for (const row of rows) {
    const existingSet = new Set(normalizedWords(row.content));
    if (existingSet.size === 0) continue;
    let intersection = 0;
    for (const w of newSet) {
      if (existingSet.has(w)) intersection++;
    }
    const union = newSet.size + existingSet.size - intersection;
    if (union > 0 && intersection / union >= 0.7) {
      return true;
    }
  }
  return false;
}

export const RATE_LIMIT_MINUTES = 5;
export const RATE_LIMIT_COUNT = 1;

export async function checkConfessionRateLimit(
  fingerprint: string,
  ip: string
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const identifier = fingerprint || ip;
  if (!identifier) return { allowed: true, retryAfterSeconds: 0 };

  const since = new Date(Date.now() - RATE_LIMIT_MINUTES * 60 * 1000);
  const recent = await db
    .select({ submittedAt: homeConfessionRateLimit.submittedAt })
    .from(homeConfessionRateLimit)
    .where(
      and(
        eq(homeConfessionRateLimit.identifier, identifier),
        gte(homeConfessionRateLimit.submittedAt, since)
      )
    )
    .orderBy(homeConfessionRateLimit.submittedAt);

  if (recent.length >= RATE_LIMIT_COUNT) {
    const oldest = recent[0].submittedAt;
    const retryAt = oldest.getTime() + RATE_LIMIT_MINUTES * 60 * 1000;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(0, Math.floor((retryAt - Date.now()) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function recordConfessionRateLimit(
  fingerprint: string,
  ip: string
): Promise<void> {
  const identifier = fingerprint || ip;
  if (identifier) {
    await db.insert(homeConfessionRateLimit).values({
      identifier,
      submittedAt: new Date(),
    });
  }
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await db
    .delete(homeConfessionRateLimit)
    .where(lt(homeConfessionRateLimit.submittedAt, cutoff));
}

export async function checkShadowBan(fingerprint: string): Promise<boolean> {
  if (!fingerprint) return false;
  const rows = await db
    .select({ id: homeBannedIdentifier.id })
    .from(homeBannedIdentifier)
    .where(
      and(
        eq(homeBannedIdentifier.fingerprint, fingerprint),
        eq(homeBannedIdentifier.isShadowBan, true)
      )
    )
    .limit(1);
  return rows.length > 0;
}

const HARD_BAN_CACHE_TTL_MS = 60 * 1000;
let hardBanCache: { ts: number; set: Set<string> } | null = null;
let hardBanInflight: Promise<Set<string>> | null = null;

async function getHardBannedSet(): Promise<Set<string>> {
  if (hardBanCache && Date.now() - hardBanCache.ts < HARD_BAN_CACHE_TTL_MS) {
    return hardBanCache.set;
  }
  if (hardBanInflight) return hardBanInflight;
  hardBanInflight = db
    .select({ fingerprint: homeBannedIdentifier.fingerprint })
    .from(homeBannedIdentifier)
    .where(eq(homeBannedIdentifier.isShadowBan, false))
    .then((rows) => {
      const set = new Set(rows.map((r) => r.fingerprint));
      hardBanCache = { ts: Date.now(), set };
      return set;
    })
    .finally(() => {
      hardBanInflight = null;
    });
  return hardBanInflight;
}

export async function checkHardBan(params: {
  isBannedProfile?: boolean;
  fingerprint?: string;
  ip?: string;
}): Promise<boolean> {
  if (params.isBannedProfile) return true;
  if (!params.fingerprint && !params.ip) return false;
  const banned = await getHardBannedSet();
  if (params.fingerprint && banned.has(params.fingerprint)) return true;
  if (params.ip && banned.has(params.ip)) return true;
  return false;
}
