import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  getProfileMissingFields,
  updateSessionPayload,
} from "@/lib/auth";
import { db } from "@/lib/db";
import { homeProfile, homeProfileImage } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { uploadBase64ToCloudinary, uploadBufferToCloudinary } from "@/lib/cloudinary";
import { parseProfilePrompts } from "@/lib/profile-visuals";

function isDisallowedPhotoFilename(name?: string | null): boolean {
  if (!name) return false;
  return /screen[\s._-]*(?:shot|capture)|screen[\s._-]*cap|memes?/i.test(name);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.profile) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") || "";
  const prof = user.profile;
  const now = new Date();

  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const action = String(form.get("action") || "");

      if (action === "update_pfp_instant") {
        const file = form.get("file") as File | null;
        if (!file) {
          return NextResponse.json({ success: false, error: "No file uploaded" }, { status: 400 });
        }
        if (isDisallowedPhotoFilename(file.name)) {
          return NextResponse.json(
            { success: false, error: "Screenshots and memes are not allowed as profile photos." },
            { status: 400 }
          );
        }
        const buf = Buffer.from(await file.arrayBuffer());
        const url = await uploadBufferToCloudinary(buf, "srm_match/profile_pics");
        await db
          .update(homeProfile)
          .set({ profilePic: url, updatedAt: now })
          .where(eq(homeProfile.userId, user.id));
        return NextResponse.json({ success: true, profile_pic: url });
      }

      if (action === "add_image") {
        if (user.galleryCount >= 5) {
          return NextResponse.json(
            { success: false, error: "Maximum 5 gallery photos allowed." },
            { status: 400 }
          );
        }
        const file = form.get("file") as File | null;
        if (!file) {
          return NextResponse.json({ success: false, error: "No image file provided" }, { status: 400 });
        }
        if (isDisallowedPhotoFilename(file.name)) {
          return NextResponse.json(
            { success: false, error: "Screenshots and memes are not allowed." },
            { status: 400 }
          );
        }
        const buf = Buffer.from(await file.arrayBuffer());
        const url = await uploadBufferToCloudinary(buf, "srm_match/gallery");
        const [inserted] = await db
          .insert(homeProfileImage)
          .values({ profileId: prof.id, image: url, createdAt: now })
          .returning();
        return NextResponse.json({
          success: true,
          image: { id: inserted.id, image: inserted.image, get_image_url: inserted.image },
        });
      }
    }

    const body = await req.json();
    const action = body?.action;

    if (action === "toggle_discoverable") {
      const nextState = !prof.isDiscoverable;
      if (nextState) {
        const missing = getProfileMissingFields(prof, user.galleryCount);
        const needProfile = missing.length > 0;
        const needVerification = !prof.isFaceVerified;
        if (needProfile || needVerification) {
          const errorCode =
            needProfile && needVerification
              ? "need_both"
              : needProfile
              ? "need_profile"
              : "need_verification";
          return NextResponse.json(
            {
              success: false,
              is_discoverable: false,
              error_code: errorCode,
              error:
                errorCode === "need_both"
                  ? "Complete your profile and face verification to appear in match feed."
                  : errorCode === "need_profile"
                  ? "Please complete all required profile fields and upload at least 2 gallery photos."
                  : "Face verification is required before enabling discovery.",
              missing,
            },
            { status: 400 }
          );
        }
      }
      await db
        .update(homeProfile)
        .set({ isDiscoverable: nextState, updatedAt: now })
        .where(eq(homeProfile.userId, user.id));
      return NextResponse.json({ success: true, is_discoverable: nextState });
    }

    if (action === "toggle_hide_name") {
      const nextHide = !prof.hideName;
      await db
        .update(homeProfile)
        .set({ hideName: nextHide, updatedAt: now })
        .where(eq(homeProfile.userId, user.id));
      return NextResponse.json({ success: true, hide_name: nextHide });
    }

    if (action === "toggle_privacy_mode") {
      if (prof.gender?.toLowerCase() !== "female") {
        return NextResponse.json(
          { success: false, error: "This option is only available for female profiles." },
          { status: 403 }
        );
      }
      const nextPrivacy = !prof.privacyMode;
      await db
        .update(homeProfile)
        .set({ privacyMode: nextPrivacy, updatedAt: now })
        .where(eq(homeProfile.userId, user.id));
      return NextResponse.json({ success: true, privacy_mode: nextPrivacy });
    }

    if (action === "college_pref") {
      const collegePref = String(body?.college_preference || "");
      await updateSessionPayload({ collegePreference: collegePref });
      return NextResponse.json({ success: true, college_preference: collegePref });
    }

    if (action === "update_pfp_base64") {
      if (isDisallowedPhotoFilename(body?.filename)) {
        return NextResponse.json(
          { success: false, error: "Screenshots and memes are not allowed as profile photos." },
          { status: 400 }
        );
      }
      const url = await uploadBase64ToCloudinary(String(body.image), "srm_match/profile_pics");
      await db
        .update(homeProfile)
        .set({ profilePic: url, updatedAt: now })
        .where(eq(homeProfile.userId, user.id));
      return NextResponse.json({ success: true, profile_pic: url });
    }

    if (action === "add_image_base64") {
      if (user.galleryCount >= 5) {
        return NextResponse.json(
          { success: false, error: "Maximum 5 gallery photos allowed." },
          { status: 400 }
        );
      }
      if (isDisallowedPhotoFilename(body?.filename)) {
        return NextResponse.json(
          { success: false, error: "Screenshots and memes are not allowed." },
          { status: 400 }
        );
      }
      const url = await uploadBase64ToCloudinary(String(body.image), "srm_match/gallery");
      const [inserted] = await db
        .insert(homeProfileImage)
        .values({ profileId: prof.id, image: url, createdAt: now })
        .returning();
      return NextResponse.json({
        success: true,
        image: { id: inserted.id, image: inserted.image, get_image_url: inserted.image },
      });
    }

    // Standard full profile update
    const nextAge =
      body.age !== undefined && body.age !== null
        ? Math.max(18, Math.min(50, Number(body.age)))
        : prof.age;
    const nextPrefAgeMin =
      body.pref_age_min !== undefined
        ? Math.max(18, Math.min(50, Number(body.pref_age_min)))
        : prof.prefAgeMin;
    const nextPrefAgeMax =
      body.pref_age_max !== undefined
        ? Math.max(nextPrefAgeMin, Math.min(50, Number(body.pref_age_max)))
        : prof.prefAgeMax;

    const updatedFields = {
      bio: body.bio !== undefined ? String(body.bio) : prof.bio,
      prompts:
        body.prompts !== undefined
          ? JSON.stringify(
              parseProfilePrompts(
                typeof body.prompts === "string"
                  ? body.prompts
                  : JSON.stringify(body.prompts)
              )
            )
          : prof.prompts,
      age: nextAge,
      livingPlace:
        body.living_place !== undefined
          ? String(body.living_place).slice(0, 100)
          : prof.livingPlace,
      nativePlace:
        body.native_place !== undefined
          ? String(body.native_place).slice(0, 100)
          : prof.nativePlace,
      motherTongues:
        prof.motherTongues?.trim() && !user.isAdmin
          ? prof.motherTongues
          : body.mother_tongues !== undefined
          ? String(body.mother_tongues)
          : prof.motherTongues,
      languages:
        body.languages !== undefined ? String(body.languages) : prof.languages,
      interestTags:
        body.interest_tags !== undefined
          ? String(body.interest_tags)
          : prof.interestTags,
      course:
        body.course !== undefined ? String(body.course).slice(0, 100) : prof.course,
      clgYear:
        body.clg_year !== undefined && body.clg_year !== ""
          ? Number(body.clg_year)
          : prof.clgYear,
      lookingFor:
        body.looking_for !== undefined ? String(body.looking_for) : prof.lookingFor,
      prefGender:
        body.pref_gender !== undefined ? String(body.pref_gender) : prof.prefGender,
      prefAgeMin: nextPrefAgeMin,
      prefAgeMax: nextPrefAgeMax,
      prefLanguages:
        body.pref_languages !== undefined
          ? String(body.pref_languages)
          : prof.prefLanguages,
      prefCampus:
        body.pref_campus !== undefined
          ? String(body.pref_campus).slice(0, 100)
          : prof.prefCampus,
      updatedAt: now,
    };

    const simulated = { ...prof, ...updatedFields };
    const missing = getProfileMissingFields(simulated, user.galleryCount);
    const forceOff = missing.length > 0 || !prof.isFaceVerified;

    await db
      .update(homeProfile)
      .set({
        ...updatedFields,
        isDiscoverable: forceOff ? false : prof.isDiscoverable,
      })
      .where(eq(homeProfile.userId, user.id));

    return NextResponse.json({
      success: true,
      is_discoverable: forceOff ? false : prof.isDiscoverable,
    });
  } catch (err: unknown) {
    console.error("profile/update error:", err);
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
