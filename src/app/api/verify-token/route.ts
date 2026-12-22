import { NextRequest, NextResponse } from "next/server";
import { verifyFirebaseIdToken } from "@/lib/firebase-admin";
import { db } from "@/lib/db";
import { authUser, homeProfile, homeUserAnswer } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { isBasicProfileComplete, setSessionCookie } from "@/lib/auth";
import { getQuizRoundSize } from "@/lib/matching";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const idToken = body?.idToken;
    if (!idToken || typeof idToken !== "string") {
      return NextResponse.json(
        { success: false, error: "Missing idToken." },
        { status: 400 }
      );
    }

    const decoded = await verifyFirebaseIdToken(idToken);
    if (!decoded?.email) {
      return NextResponse.json(
        { success: false, error: "Invalid Firebase token." },
        { status: 400 }
      );
    }

    const email = decoded.email;
    const now = new Date();

    let [user] = await db
      .select()
      .from(authUser)
      .where(eq(authUser.email, email))
      .limit(1);

    if (!user) {
      const [byUsername] = await db
        .select()
        .from(authUser)
        .where(eq(authUser.username, email))
        .limit(1);
      user = byUsername;
    }

    if (!user) {
      const [inserted] = await db
        .insert(authUser)
        .values({
          username: email,
          email,
          password: "!firebase-oauth-user",
          isSuperuser: false,
          isStaff: false,
          isActive: true,
          firstName: "",
          lastName: "",
          dateJoined: now,
          lastLogin: now,
        })
        .returning();
      user = inserted;
    } else {
      await db
        .update(authUser)
        .set({ lastLogin: now })
        .where(eq(authUser.id, user.id));
    }

    const [profile] = await db
      .select()
      .from(homeProfile)
      .where(eq(homeProfile.userId, user.id))
      .limit(1);

    const profileComplete = isBasicProfileComplete(profile);
    let roundsShown = 0;
    if (profileComplete) {
      const answers = await db
        .select({ id: homeUserAnswer.id })
        .from(homeUserAnswer)
        .where(eq(homeUserAnswer.userId, user.id));
      const size = getQuizRoundSize(profile?.gender);
      roundsShown = Math.floor(answers.length / size);
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      roundsShown,
      skippedVerification: false,
    });

    return NextResponse.json({
      success: true,
      profile_complete: profileComplete,
      is_verified: Boolean(profile?.isFaceVerified),
    });
  } catch (err: unknown) {
    console.error("verify-token error:", err);
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Authentication failed.",
      },
      { status: 400 }
    );
  }
}
