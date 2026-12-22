import Pusher from "pusher";

const globalForPusher = globalThis as unknown as {
  pusherClient: Pusher | undefined;
};

export function getPusherServer(): Pusher | null {
  const appId = process.env.PUSHER_APP_ID;
  const key = process.env.PUSHER_KEY;
  const secret = process.env.PUSHER_SECRET;
  const cluster = process.env.PUSHER_CLUSTER || "ap2";

  if (!appId || !key || !secret) {
    return null;
  }

  if (!globalForPusher.pusherClient) {
    globalForPusher.pusherClient = new Pusher({
      appId,
      key,
      secret,
      cluster,
      useTLS: true,
    });
  }
  return globalForPusher.pusherClient;
}

export async function triggerPusher(
  channel: string,
  event: string,
  data: unknown
): Promise<void> {
  try {
    const client = getPusherServer();
    if (!client) return;
    await client.trigger(channel, event, data);
  } catch (err) {
    console.error("Pusher trigger error:", channel, event, err);
  }
}

export function getPublicRuntimeConfig() {
  return {
    pusherKey: process.env.PUSHER_KEY || process.env.NEXT_PUBLIC_PUSHER_KEY || "",
    pusherCluster:
      process.env.PUSHER_CLUSTER || process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "ap2",
    firebase: {
      apiKey:
        process.env.FIREBASE_API_KEY ||
        process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
        "AIzaSyDNiJROEM1-oa2kidoUorjFPS4FvP_et0M",
      authDomain:
        process.env.FIREBASE_AUTH_DOMAIN ||
        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
        "datingapp-636fa.firebaseapp.com",
      projectId:
        process.env.FIREBASE_PROJECT_ID ||
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
        "datingapp-636fa",
      storageBucket:
        process.env.FIREBASE_STORAGE_BUCKET ||
        process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
        "datingapp-636fa.firebasestorage.app",
      messagingSenderId:
        process.env.FIREBASE_MESSAGING_SENDER_ID ||
        process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
        "848138254029",
      appId:
        process.env.FIREBASE_APP_ID ||
        process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
        "1:848138254029:web:db606ec479cc1220805b84",
      measurementId:
        process.env.FIREBASE_MEASUREMENT_ID ||
        process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ||
        "G-VVG7199H45",
      vapidKey:
        process.env.FIREBASE_VAPID_KEY ||
        process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY ||
        "BJYK8Wi09iSDWAKuFRUzHzPBF-r3aLqqYuDTyB1h6ATz3fNqvCnlB2oGmjRU61kcdxo4OM7Sj6PkiCzq3YJl80U",
    },
  };
}
