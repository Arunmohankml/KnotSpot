import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { pool } from "@/lib/db";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  try {
    // Delete user's dependent records cleanly inside a transaction
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const uid = user.id;
      const profId = user.profile?.id;
      if (profId) {
        await client.query("DELETE FROM home_profileimage WHERE profile_id = $1", [profId]);
        await client.query("DELETE FROM home_profile WHERE id = $1", [profId]);
      }
      await client.query("DELETE FROM home_useranswer WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_matchrequest WHERE sender_id = $1 OR receiver_id = $1", [uid]);
      await client.query("DELETE FROM home_dailymatchaction WHERE user_id = $1 OR target_id = $1", [uid]);
      await client.query("DELETE FROM home_message WHERE sender_id = $1 OR receiver_id = $1", [uid]);
      await client.query("DELETE FROM home_conversation WHERE user1_id = $1 OR user2_id = $1", [uid]);
      await client.query("DELETE FROM home_spark WHERE sender_id = $1 OR receiver_id = $1", [uid]);
      await client.query("DELETE FROM home_dailyspark WHERE sender_id = $1 OR receiver_id = $1", [uid]);
      await client.query("DELETE FROM home_sparkstreak WHERE user1_id = $1 OR user2_id = $1", [uid]);
      await client.query("DELETE FROM home_dailyloginreward WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_blockeduser WHERE blocker_id = $1 OR blocked_id = $1", [uid]);
      await client.query("DELETE FROM home_favoritemovie WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_favoritesong WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_fcmtoken WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_voiceparticipant WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_communitymember WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_communitymute WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_communityreadstatus WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_communitymessage WHERE sender_id = $1", [uid]);
      await client.query("DELETE FROM home_questionvote WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_questionsuggestion WHERE suggested_by_id = $1", [uid]);
      await client.query("DELETE FROM home_knotcommentlike WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_knotvote WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_knotreport WHERE reporter_id = $1", [uid]);
      await client.query("DELETE FROM home_knotpreference WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_knotcomment WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_knotpost WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_giveawayentry WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_giveawaywinner WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_savedroomlisting WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_roomrequest WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_roomlisting WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_campusspotlight WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_event WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_feedbacknotification WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_ticketmessage WHERE sender_id = $1", [uid]);
      await client.query("DELETE FROM home_supportticket WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_bugreport WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_featuresuggestion WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM home_userreport WHERE reporter_id = $1 OR reported_user_id = $1", [uid]);
      await client.query("UPDATE home_confession SET user_id = NULL WHERE user_id = $1", [uid]);
      await client.query("UPDATE home_confessioncomment SET user_id = NULL WHERE user_id = $1", [uid]);
      await client.query("DELETE FROM auth_user WHERE id = $1", [uid]);
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }

    await clearSessionCookie();
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("delete-account error:", err);
    return NextResponse.json({ success: false, error: "Failed to delete account" }, { status: 500 });
  }
}
