import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeProfile } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const body = await req.json();
  const name = String(body?.name || "").trim().slice(0, 100);
  const gender = String(body?.gender || "").trim().toLowerCase();
  const age = Number(body?.age);
  const campus = String(body?.campus || "").trim().slice(0, 100);
  const nativePlace = String(body?.native_place || "").trim().slice(0, 100);

  if (!name || !["male", "female", "other"].includes(gender) || !age || age < 18 || age > 50 || !campus || !nativePlace) {
    return NextResponse.json(
      { success: false, error: "Please fill in all required fields accurately (Age 18–50)." },
      { status: 400 }
    );
  }

  const now = new Date();
  if (user.profile) {
    await db
      .update(homeProfile)
      .set({
        name,
        gender,
        age,
        campus,
        nativePlace,
        updatedAt: now,
      })
      .where(eq(homeProfile.userId, user.id));
  } else {
    await db.insert(homeProfile).values({
      userId: user.id,
      name,
      gender,
      age,
      campus,
      nativePlace,
      course: "",
      livingPlace: "",
      languages: "",
      motherTongues: "",
      bio: "",
      likedSongs: "",
      likedMovies: "",
      favShows: "",
      interestTags: "",
      lookingFor: "vibe",
      prefAgeMin: 18,
      prefAgeMax: 25,
      prefGender: "any",
      prefLanguages: "",
      prefCampus: "",
      isBanned: false,
      isDiscoverable: false,
      isFaceVerified: false,
      verificationStatus: "pending",
      totalSparks: 0,
      quizCompleted: false,
      createdAt: now,
      updatedAt: now,
    });
  }

  return NextResponse.json({
    success: true,
    is_verified: Boolean(user.profile?.isFaceVerified),
  });
}
