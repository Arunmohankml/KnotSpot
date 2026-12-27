import {
  pgTable,
  serial,
  bigserial,
  integer,
  bigint,
  smallint,
  varchar,
  text,
  boolean,
  doublePrecision,
  timestamp,
  date,
  jsonb,
  numeric,
} from "drizzle-orm/pg-core";

export const authUser = pgTable("auth_user", {
  id: serial("id").primaryKey(),
  password: varchar("password", { length: 128 }).notNull(),
  lastLogin: timestamp("last_login", { withTimezone: true }),
  isSuperuser: boolean("is_superuser").notNull().default(false),
  username: varchar("username", { length: 150 }).notNull(),
  firstName: varchar("first_name", { length: 150 }).notNull().default(""),
  lastName: varchar("last_name", { length: 150 }).notNull().default(""),
  email: varchar("email", { length: 254 }).notNull().default(""),
  isStaff: boolean("is_staff").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  dateJoined: timestamp("date_joined", { withTimezone: true }).notNull().defaultNow(),
});

export const homeProfile = pgTable("home_profile", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull().default(""),
  gender: varchar("gender", { length: 10 }).notNull().default(""),
  profilePic: varchar("profile_pic", { length: 500 }),
  age: integer("age"),
  clgYear: integer("clg_year"),
  campus: varchar("campus", { length: 100 }).notNull().default(""),
  course: varchar("course", { length: 100 }).notNull().default(""),
  livingPlace: varchar("living_place", { length: 100 }).notNull().default(""),
  nativePlace: varchar("native_place", { length: 100 }).notNull().default(""),
  languages: text("languages").notNull().default(""),
  motherTongues: text("mother_tongues").notNull().default(""),
  bio: text("bio").notNull().default(""),
  prompts: text("prompts").notNull().default("[]"),
  likedSongs: text("liked_songs").notNull().default(""),
  likedMovies: text("liked_movies").notNull().default(""),
  favShows: text("fav_shows").notNull().default(""),
  interestTags: text("interest_tags").notNull().default(""),
  lookingFor: varchar("looking_for", { length: 50 }).notNull().default("vibe"),
  prefAgeMin: integer("pref_age_min").notNull().default(18),
  prefAgeMax: integer("pref_age_max").notNull().default(25),
  prefGender: varchar("pref_gender", { length: 10 }).notNull().default("any"),
  prefLanguages: text("pref_languages").notNull().default(""),
  prefCampus: varchar("pref_campus", { length: 100 }).notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
  isBanned: boolean("is_banned").notNull().default(false),
  isDiscoverable: boolean("is_discoverable").notNull().default(false),
  hideName: boolean("hide_name").notNull().default(false),
  privacyMode: boolean("privacy_mode").notNull().default(false),
  isFaceVerified: boolean("is_face_verified").notNull().default(false),
  verificationImage: varchar("verification_image", { length: 500 }),
  verificationStatus: varchar("verification_status", { length: 20 }).notNull().default("pending"),
  totalSparks: integer("total_sparks").notNull().default(0),
  quizCompleted: boolean("quiz_completed").notNull().default(false),
});

export const homeProfileImage = pgTable("home_profileimage", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  image: varchar("image", { length: 500 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  profileId: bigint("profile_id", { mode: "number" }).notNull(),
});

export const homeProfileReveal = pgTable("home_profile_reveal", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: integer("user_id").notNull(),
  viewerId: integer("viewer_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const homeQuestion = pgTable("home_question", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  text: varchar("text", { length: 255 }).notNull(),
  isPriority: boolean("is_priority").notNull().default(false),
});

export const homeOption = pgTable("home_option", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  text: varchar("text", { length: 100 }).notNull(),
  questionId: bigint("question_id", { mode: "number" }).notNull(),
  weight: doublePrecision("weight").notNull().default(0),
});

export const homeUserAnswer = pgTable("home_useranswer", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  optionId: bigint("option_id", { mode: "number" }).notNull(),
  questionId: bigint("question_id", { mode: "number" }).notNull(),
  userId: integer("user_id").notNull(),
});

export const homeMatchRequest = pgTable("home_matchrequest", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  status: varchar("status", { length: 10 }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  receiverId: integer("receiver_id").notNull(),
  senderId: integer("sender_id").notNull(),
});

export const homeDailyMatchAction = pgTable("home_dailymatchaction", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  action: varchar("action", { length: 10 }).notNull(),
  date: date("date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  targetId: integer("target_id").notNull(),
  userId: integer("user_id").notNull(),
});

export const homeMessage = pgTable("home_message", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  text: text("text").notNull().default(""),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  isRead: boolean("is_read").notNull().default(false),
  receiverId: integer("receiver_id").notNull(),
  senderId: integer("sender_id").notNull(),
  receiverDeleted: boolean("receiver_deleted").notNull().default(false),
  senderDeleted: boolean("sender_deleted").notNull().default(false),
  replyToId: bigint("reply_to_id", { mode: "number" }),
  image: varchar("image", { length: 500 }),
});

export const homeConversation = pgTable("home_conversation", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  source: varchar("source", { length: 50 }).notNull().default("match"),
  listingId: integer("listing_id"),
  requestId: integer("request_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  user1Id: integer("user1_id").notNull(),
  user2Id: integer("user2_id").notNull(),
});

export const homeConfession = pgTable("home_confession", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  content: text("content").notNull(),
  image: varchar("image", { length: 500 }),
  campus: varchar("campus", { length: 100 }).notNull().default(""),
  isAnonymous: boolean("is_anonymous").notNull().default(true),
  likesCount: integer("likes_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id"),
  isFlagged: boolean("is_flagged").notNull().default(false),
  posterFingerprint: varchar("poster_fingerprint", { length: 100 }),
  moderationReason: varchar("moderation_reason", { length: 200 }).notNull().default(""),
  moderationStatus: varchar("moderation_status", { length: 20 }).notNull().default("approved"),
  isBot: boolean("is_bot").notNull().default(false),
});

export const homeConfessionComment = pgTable("home_confessioncomment", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  content: text("content").notNull(),
  isAnonymous: boolean("is_anonymous").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  confessionId: bigint("confession_id", { mode: "number" }).notNull(),
  userId: integer("user_id"),
  posterFingerprint: varchar("poster_fingerprint", { length: 100 }),
});

export const homeConfessionLike = pgTable("home_confessionlike", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  sessionKey: varchar("session_key", { length: 100 }).notNull(),
  reaction: varchar("reaction", { length: 16 }).notNull().default("heart"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  confessionId: bigint("confession_id", { mode: "number" }).notNull(),
});

export const homeConfessionRateLimit = pgTable("home_confessionratelimit", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  identifier: varchar("identifier", { length: 200 }).notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
});

export const homeConfessionReport = pgTable("home_confessionreport", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  otherReason: text("other_reason").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  confessionId: bigint("confession_id", { mode: "number" }).notNull(),
  userId: integer("user_id"),
  reasons: jsonb("reasons").$type<string[]>().notNull().default([]),
  reporterFingerprint: varchar("reporter_fingerprint", { length: 100 }),
});

export const homeUserReport = pgTable("home_userreport", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  reasons: jsonb("reasons").$type<string[]>().notNull().default([]),
  otherReason: text("other_reason").notNull().default(""),
  chatSnapshot: jsonb("chat_snapshot").$type<Array<{ sender?: string; text?: string; timestamp?: string }>>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reportedUserId: integer("reported_user_id").notNull(),
  reporterId: integer("reporter_id").notNull(),
});

export const homeSpark = pgTable("home_spark", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  receiverId: integer("receiver_id").notNull(),
  senderId: integer("sender_id").notNull(),
});

export const homeDailySpark = pgTable("home_dailyspark", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  date: date("date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  receiverId: integer("receiver_id").notNull(),
  senderId: integer("sender_id").notNull(),
});

export const homeSparkStreak = pgTable("home_sparkstreak", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  streak: integer("streak").notNull().default(0),
  lastSparkDate: date("last_spark_date"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  user1Id: integer("user1_id").notNull(),
  user2Id: integer("user2_id").notNull(),
});

export const homeDailyLoginReward = pgTable("home_dailyloginreward", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  date: date("date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
});

export const homeBlockedUser = pgTable("home_blockeduser", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  blockedId: integer("blocked_id").notNull(),
  blockerId: integer("blocker_id").notNull(),
});

export const homeAnnouncement = pgTable("home_announcement", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  text: text("text").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const homeFavoriteMovie = pgTable("home_favoritemovie", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  tmdbId: integer("tmdb_id").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  posterUrl: varchar("poster_url", { length: 500 }),
  releaseYear: varchar("release_year", { length: 10 }).notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
});

export const homeFavoriteSong = pgTable("home_favoritesong", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  itunesTrackId: varchar("itunes_track_id", { length: 100 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  artist: varchar("artist", { length: 255 }).notNull(),
  album: varchar("album", { length: 255 }).notNull().default(""),
  artworkUrl: varchar("artwork_url", { length: 500 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
});

export const homeFcmToken = pgTable("home_fcmtoken", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  token: varchar("token", { length: 500 }).notNull(),
  deviceType: varchar("device_type", { length: 20 }).notNull().default("web"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

export const homeBannedIdentifier = pgTable("home_bannedidentifier", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  fingerprint: varchar("fingerprint", { length: 100 }).notNull(),
  reason: text("reason").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  isShadowBan: boolean("is_shadow_ban").notNull().default(false),
});

export const homeRoomListing = pgTable("home_roomlisting", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  campus: varchar("campus", { length: 100 }).notNull(),
  location: varchar("location", { length: 200 }).notNull(),
  distanceFromCampus: varchar("distance_from_campus", { length: 50 }).notNull().default(""),
  rent: integer("rent").notNull(),
  advance: integer("advance").notNull().default(0),
  roomType: varchar("room_type", { length: 50 }).notNull(),
  furnishedStatus: varchar("furnished_status", { length: 50 }).notNull(),
  currentOccupants: integer("current_occupants").notNull().default(0),
  neededOccupants: integer("needed_occupants").notNull().default(1),
  genderPreference: varchar("gender_preference", { length: 20 }).notNull().default("any"),
  foodPreference: varchar("food_preference", { length: 100 }).notNull().default(""),
  smokingDrinkingPreference: varchar("smoking_drinking_preference", { length: 100 }).notNull().default(""),
  languagesPreferred: varchar("languages_preferred", { length: 200 }).notNull().default(""),
  availableFromDate: date("available_from_date"),
  customNote: text("custom_note").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
  contactInfo: varchar("contact_info", { length: 100 }).notNull().default(""),
});

export const homeRoomImage = pgTable("home_roomimage", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  imageUrl: varchar("image_url", { length: 1000 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  listingId: bigint("listing_id", { mode: "number" }).notNull(),
});

export const homeSavedRoomListing = pgTable("home_savedroomlisting", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  listingId: bigint("listing_id", { mode: "number" }).notNull(),
  userId: integer("user_id").notNull(),
});

export const homeRoomRequest = pgTable("home_roomrequest", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  title: varchar("title", { length: 70 }).notNull(),
  campus: varchar("campus", { length: 100 }).notNull(),
  lookingNear: varchar("looking_near", { length: 200 }).notNull(),
  minRent: integer("min_rent").notNull(),
  maxRent: integer("max_rent").notNull(),
  preferredRoomType: varchar("preferred_room_type", { length: 50 }).notNull(),
  sharingPreference: varchar("sharing_preference", { length: 50 }).notNull(),
  neededAmenities: varchar("needed_amenities", { length: 200 }).notNull().default(""),
  moveInDate: date("move_in_date").notNull(),
  extraNote: varchar("extra_note", { length: 110 }).notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
});

export const homeStaffMember = pgTable("home_staffmember", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  email: varchar("email", { length: 254 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  addedById: integer("added_by_id"),
});

export const homeGiveawayEntry = pgTable("home_giveawayentry", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  instagramUsername: varchar("instagram_username", { length: 100 }).notNull(),
  followedConfirmed: boolean("followed_confirmed").notNull().default(false),
  sharedConfirmed: boolean("shared_confirmed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
});

export const homeGiveawayState = pgTable("home_giveawaystate", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  isActive: boolean("is_active").notNull().default(false),
  winnerSelectionInProgress: boolean("winner_selection_in_progress").notNull().default(false),
  currentWinnerType: varchar("current_winner_type", { length: 20 }).notNull().default("none"),
  manualFirstWinnerEmail: varchar("manual_first_winner_email", { length: 254 }),
  manualSecondWinnerEmail: varchar("manual_second_winner_email", { length: 254 }),
  showTimer: boolean("show_timer").notNull().default(false),
  timerDuration: integer("timer_duration").notNull().default(30),
  timerEndTime: timestamp("timer_end_time", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedById: integer("updated_by_id"),
});

export const homeGiveawayWinner = pgTable("home_giveawaywinner", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  winnerType: varchar("winner_type", { length: 10 }).notNull(),
  instagramUsername: varchar("instagram_username", { length: 100 }).notNull(),
  wonAt: timestamp("won_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
  wonById: integer("won_by_id"),
});

export const homeVoiceRoom = pgTable("home_voiceroom", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  slug: varchar("slug", { length: 50 }).notNull(),
  maxCapacity: integer("max_capacity").notNull().default(8),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const homeVoiceParticipant = pgTable("home_voiceparticipant", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  isMuted: boolean("is_muted").notNull().default(false),
  userId: integer("user_id").notNull(),
  roomId: bigint("room_id", { mode: "number" }).notNull(),
  lastHeartbeat: timestamp("last_heartbeat", { withTimezone: true }),
  sessionPeerId: varchar("session_peer_id", { length: 50 }),
});

export const homeBugReport = pgTable("home_bugreport", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  category: varchar("category", { length: 20 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description").notNull(),
  screenshot: varchar("screenshot", { length: 200 }),
  deviceInfo: jsonb("device_info").$type<Record<string, unknown>>(),
  pageUrl: varchar("page_url", { length: 500 }).notNull().default(""),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  adminReply: text("admin_reply").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
});

export const homeFeatureSuggestion = pgTable("home_featuresuggestion", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description").notNull(),
  category: varchar("category", { length: 20 }).notNull(),
  priority: varchar("priority", { length: 10 }).notNull().default("medium"),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  votes: integer("votes").notNull().default(0),
  adminReply: text("admin_reply").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
});

export const homeSupportTicket = pgTable("home_supportticket", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  subject: varchar("subject", { length: 200 }).notNull(),
  category: varchar("category", { length: 20 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
  unread: integer("unread").notNull().default(0),
});

export const homeTicketMessage = pgTable("home_ticketmessage", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  message: text("message").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  senderId: integer("sender_id").notNull(),
  ticketId: bigint("ticket_id", { mode: "number" }).notNull(),
});

export const homeFeedbackNotification = pgTable("home_feedbacknotification", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  message: varchar("message", { length: 300 }).notNull(),
  link: varchar("link", { length: 200 }).notNull().default(""),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
});

export const homeCampusSpotlight = pgTable("home_campusspotlight", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  instagramHandle: varchar("instagram_handle", { length: 100 }).notNull(),
  contentType: varchar("content_type", { length: 50 }).notNull(),
  note: text("note").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  order: integer("order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
  coverImage: varchar("cover_image", { length: 500 }).notNull().default(""),
});

export const homeEvent = pgTable("home_event", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  poster: varchar("poster", { length: 500 }).notNull().default(""),
  description: text("description").notNull(),
  campus: varchar("campus", { length: 100 }).notNull().default(""),
  eventDate: date("event_date").notNull(),
  lastRegDate: date("last_reg_date"),
  feeType: varchar("fee_type", { length: 10 }).notNull().default("free"),
  feeAmount: numeric("fee_amount", { precision: 10, scale: 2 }),
  regLink: varchar("reg_link", { length: 500 }).notNull().default(""),
  pageLink: varchar("page_link", { length: 500 }).notNull().default(""),
  status: varchar("status", { length: 10 }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
  slug: varchar("slug", { length: 255 }).notNull().default(""),
  location: varchar("location", { length: 200 }).notNull().default(""),
});

export const homeAdvertisement = pgTable("home_advertisement", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  title: varchar("title", { length: 200 }).notNull().default(""),
  imageUrl: varchar("image_url", { length: 500 }).notNull(),
  linkUrl: varchar("link_url", { length: 500 }).notNull(),
  order: integer("order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const homeCommunity = pgTable("home_community", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  slug: varchar("slug", { length: 50 }).notNull(),
  description: varchar("description", { length: 255 }).notNull().default(""),
  image: varchar("image", { length: 500 }).notNull().default(""),
  memberCount: integer("member_count").notNull().default(0),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  chatClearedAt: timestamp("chat_cleared_at", { withTimezone: true }),
});

export const homeCommunityMember = pgTable("home_communitymember", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  communityId: bigint("community_id", { mode: "number" }).notNull(),
  userId: integer("user_id").notNull(),
});

export const homeCommunityMessage = pgTable("home_communitymessage", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  text: text("text").notNull().default(""),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  senderDeleted: boolean("sender_deleted").notNull().default(false),
  communityId: bigint("community_id", { mode: "number" }).notNull(),
  replyToId: bigint("reply_to_id", { mode: "number" }),
  senderId: integer("sender_id").notNull(),
  kind: varchar("kind", { length: 12 }).notNull().default("message"),
});

export const homeCommunityMute = pgTable("home_communitymute", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  isMuted: boolean("is_muted").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  communityId: bigint("community_id", { mode: "number" }).notNull(),
  userId: integer("user_id").notNull(),
});

export const homeCommunityReadStatus = pgTable("home_communityreadstatus", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  lastReadAt: timestamp("last_read_at", { withTimezone: true }).notNull().defaultNow(),
  communityId: bigint("community_id", { mode: "number" }).notNull(),
  userId: integer("user_id").notNull(),
});

export const homeDailyQuestion = pgTable("home_dailyquestion", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  questionText: text("question_text").notNull(),
  isAdminQuestion: boolean("is_admin_question").notNull().default(true),
  date: date("date").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdById: integer("created_by_id"),
});

export const homeQuestionOption = pgTable("home_questionoption", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  text: varchar("text", { length: 200 }).notNull(),
  order: integer("order").notNull().default(0),
  questionId: bigint("question_id", { mode: "number" }).notNull(),
});

export const homeQuestionVote = pgTable("home_questionvote", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  votedAt: timestamp("voted_at", { withTimezone: true }).notNull().defaultNow(),
  optionId: bigint("option_id", { mode: "number" }).notNull(),
  userId: integer("user_id").notNull(),
});

export const homeQuestionSuggestion = pgTable("home_questionsuggestion", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  questionText: text("question_text").notNull(),
  options: jsonb("options").$type<string[]>().notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  suggestedById: integer("suggested_by_id").notNull(),
});

export const homeKnotPost = pgTable("home_knotpost", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  title: varchar("title", { length: 180 }).notNull(),
  content: text("content").notNull(),
  link: varchar("link", { length: 1000 }).notNull().default(""),
  category: varchar("category", { length: 24 }).notNull().default(""),
  college: varchar("college", { length: 80 }).notNull().default(""),
  campus: varchar("campus", { length: 100 }).notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  solvedCommentId: bigint("solved_comment_id", { mode: "number" }),
});

export const homeKnotVote = pgTable("home_knotvote", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  postId: bigint("post_id", { mode: "number" }).notNull(),
  userId: integer("user_id").notNull(),
});

export const homeKnotComment = pgTable("home_knotcomment", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  content: text("content").notNull(),
  isDeleted: boolean("is_deleted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  parentId: bigint("parent_id", { mode: "number" }),
  userId: integer("user_id").notNull(),
  postId: bigint("post_id", { mode: "number" }).notNull(),
});

export const homeKnotCommentLike = pgTable("home_knotcommentlike", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  commentId: bigint("comment_id", { mode: "number" }).notNull(),
  userId: integer("user_id").notNull(),
});

export const homeKnotReport = pgTable("home_knotreport", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  reason: varchar("reason", { length: 24 }).notNull().default("other"),
  details: varchar("details", { length: 500 }).notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  commentId: bigint("comment_id", { mode: "number" }),
  postId: bigint("post_id", { mode: "number" }),
  reporterId: integer("reporter_id").notNull(),
});

export const homeKnotPreference = pgTable("home_knotpreference", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  sort: varchar("sort", { length: 10 }).notNull().default("newest"),
  colleges: jsonb("colleges").$type<string[]>().notNull().default([]),
  campuses: jsonb("campuses").$type<string[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  userId: integer("user_id").notNull(),
});

export const homeKnotEngagementNotice = pgTable("home_knotengagementnotice", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  threshold: smallint("threshold").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  postId: bigint("post_id", { mode: "number" }).notNull(),
});

export const homeAnonConversation = pgTable("home_anon_conversation", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  user1Id: integer("user1_id").notNull(),
  user2Id: integer("user2_id").notNull(),
  sourceType: varchar("source_type", { length: 30 }).notNull().default("confession"),
  sourceId: bigint("source_id", { mode: "number" }),
  user1Revealed: boolean("user1_revealed").notNull().default(false),
  user2Revealed: boolean("user2_revealed").notNull().default(false),
  user1Note: varchar("user1_note", { length: 60 }).notNull().default(""),
  user2Note: varchar("user2_note", { length: 60 }).notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const homeAnonMessage = pgTable("home_anon_message", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  conversationId: bigint("conversation_id", { mode: "number" }).notNull(),
  senderId: integer("sender_id").notNull(),
  text: text("text").notNull().default(""),
  image: varchar("image", { length: 500 }),
  isRead: boolean("is_read").notNull().default(false),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
});

export const homeAutoConfessionQueue = pgTable("home_auto_confession_queue", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  campus: varchar("campus", { length: 100 }).notNull(),
  content: text("content").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  postedConfessionId: bigint("posted_confession_id", { mode: "number" }),
  postedAt: timestamp("posted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const homeAutoConfessionState = pgTable("home_auto_confession_state", {
  id: integer("id").primaryKey().default(1),
  isRunning: boolean("is_running").notNull().default(false),
  nextPostAt: timestamp("next_post_at", { withTimezone: true }),
  lastPostAt: timestamp("last_post_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
