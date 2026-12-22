import * as admin from "firebase-admin";
import { db } from "./db";
import { homeFcmToken } from "./db/schema";
import { and, eq, inArray, ne } from "drizzle-orm";
import fs from "fs";
import path from "path";

function parseServiceAccount(): admin.ServiceAccount | null {
  const localPath = path.join(process.cwd(), "serviceAccountKey.json");
  if (fs.existsSync(localPath)) {
    try {
      return JSON.parse(fs.readFileSync(localPath, "utf-8"));
    } catch {
      // fall through
    }
  }

  let raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) return null;

  if ((raw.startsWith("'") && raw.endsWith("'")) || (raw.startsWith('"') && raw.endsWith('"'))) {
    raw = raw.slice(1, -1);
  }

  try {
    const parsed = JSON.parse(raw);
    if (parsed.private_key && typeof parsed.private_key === "string") {
      parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    }
    return parsed;
  } catch {
    try {
      const cleaned = raw.replace(/\r/g, "").replace(/\n/g, "\\n");
      const parsed = JSON.parse(cleaned);
      if (parsed.private_key && typeof parsed.private_key === "string") {
        parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
      }
      return parsed;
    } catch {
      return null;
    }
  }
}

export function getFirebaseAdminApp(): admin.app.App | null {
  if (admin.apps.length > 0) {
    return admin.apps[0]!;
  }
  const sa = parseServiceAccount();
  if (!sa) return null;
  try {
    return admin.initializeApp({
      credential: admin.credential.cert(sa),
    });
  } catch (err) {
    console.error("Firebase Admin init error:", err);
    return null;
  }
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<admin.auth.DecodedIdToken | null> {
  const app = getFirebaseAdminApp();
  if (!app) {
    throw new Error("Firebase Admin is not configured");
  }
  return await app.auth().verifyIdToken(idToken);
}

export async function sendPushToUser(
  userId: number,
  title: string,
  body: string,
  url: string = "/"
): Promise<void> {
  try {
    const app = getFirebaseAdminApp();
    if (!app) return;
    const tokens = await db
      .select({ token: homeFcmToken.token })
      .from(homeFcmToken)
      .where(and(eq(homeFcmToken.userId, userId), eq(homeFcmToken.isActive, true)));

    if (!tokens.length) return;
    const tokenStrings = tokens.map((t) => t.token);

    const response = await app.messaging().sendEachForMulticast({
      tokens: tokenStrings,
      notification: { title, body },
      data: { url },
      webpush: {
        fcmOptions: { link: url },
        notification: {
          icon: "/static/favicon.png",
          badge: "/static/favicon.png",
        },
      },
    });

    const invalidTokens: string[] = [];
    response.responses.forEach((resp, idx) => {
      if (!resp.success && resp.error?.code) {
        const c = resp.error.code;
        if (
          c.includes("registration-token-not-registered") ||
          c.includes("invalid-registration-token")
        ) {
          invalidTokens.push(tokenStrings[idx]);
        }
      }
    });

    if (invalidTokens.length > 0) {
      await db
        .delete(homeFcmToken)
        .where(inArray(homeFcmToken.token, invalidTokens));
    }
  } catch (err) {
    console.error("FCM push error:", err);
  }
}

export async function sendPushToUsers(
  userIds: number[],
  excludeUserId: number,
  title: string,
  body: string,
  url: string
): Promise<void> {
  try {
    const app = getFirebaseAdminApp();
    if (!app || userIds.length === 0) return;

    const targetIds = userIds.filter((id) => id !== excludeUserId);
    if (targetIds.length === 0) return;

    const tokens = await db
      .select({ token: homeFcmToken.token })
      .from(homeFcmToken)
      .where(
        and(
          inArray(homeFcmToken.userId, targetIds),
          ne(homeFcmToken.userId, excludeUserId),
          eq(homeFcmToken.isActive, true)
        )
      );

    if (!tokens.length) return;
    const allTokens = tokens.map((t) => t.token);

    for (let i = 0; i < allTokens.length; i += 500) {
      const chunk = allTokens.slice(i, i + 500);
      const response = await app.messaging().sendEachForMulticast({
        tokens: chunk,
        notification: { title, body },
        data: { url },
        webpush: {
          fcmOptions: { link: url },
          notification: {
            icon: "/static/favicon.png",
            badge: "/static/favicon.png",
          },
        },
      });

      const invalidTokens: string[] = [];
      response.responses.forEach((resp, idx) => {
        if (!resp.success && resp.error?.code) {
          const c = resp.error.code;
          if (
            c.includes("registration-token-not-registered") ||
            c.includes("invalid-registration-token")
          ) {
            invalidTokens.push(chunk[idx]);
          }
        }
      });

      if (invalidTokens.length > 0) {
        await db
          .delete(homeFcmToken)
          .where(inArray(homeFcmToken.token, invalidTokens));
      }
    }
  } catch (err) {
    console.error("FCM multicast error:", err);
  }
}
