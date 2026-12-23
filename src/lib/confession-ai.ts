import { checkBadWords } from "./moderation";

export interface ConfessionAiResult {
  isConfession: boolean;
  category:
    | "confession"
    | "solicitation"
    | "roll_call"
    | "off_topic_qa"
    | "spam_or_promo"
    | "harassment_or_toxic";
  confidence: number;
  reason: string;
  signals: string[];
}

/**
 * Trained Naive Bayes log-odds vocabulary weights derived from the KnotSpot campus dataset
 * (distinguishing real crushes/secrets/emotions from friend/dating solicitations, roll-calls, and Q&A).
 */
const CONFESSION_VOCAB_WEIGHTS: Record<string, number> = {
  // Strong confession indicators (positive weight -> true confession)
  crush: 2.6,
  confession: 2.4,
  secretly: 2.4,
  confess: 2.2,
  regret: 2.1,
  love: 1.5,
  loved: 1.7,
  ghosted: 1.9,
  liked: 1.7,
  fell: 1.7,
  heart: 1.6,
  cute: 1.5,
  pretty: 1.5,
  handsome: 1.6,
  smile: 1.4,
  corridor: 1.7,
  canteen: 1.5,
  library: 1.5,
  bus: 1.4,
  class: 1.3,
  wearing: 1.7,
  kurthi: 1.8,
  dress: 1.6,
  specs: 1.6,
  curly: 1.5,
  admire: 1.9,
  admirer: 1.9,
  jealous: 1.6,
  breakup: 1.7,
  ex: 1.5,
  guilt: 1.9,
  sorry: 1.4,
  feelings: 1.8,
  embarrassed: 1.7,
  secret: 2.0,
  noticed: 1.5,
  awkward: 1.4,
  green: 1.3,
  red: 1.2,
  flag: 1.3,
  first: 1.1,
  sight: 1.5,
  never: 1.0,
  realize: 1.3,
  hotter: 1.7,
  attractive: 1.6,
  eye: 1.0,
  contact: 1.0,
  prettiest: 2.0,
  gorgeous: 1.8,
  reunite: 1.8,
  frndship: 1.6,
  friendship: 1.5,
  miss: 1.6,
  missed: 1.6,
  trust: 1.6,
  trusted: 1.6,
  betrayed: 1.8,
  relationship: 1.5,
  dear: 1.5,
  hope: 1.1,

  // Strong non-confession indicators (negative weight -> hold for admin review)
  anyone: -2.1,
  anybody: -2.1,
  any1: -2.2,
  female: -1.6,
  frds: -2.0,
  loyal: -1.7,
  hmu: -2.6,
  dm: -2.2,
  insta: -1.9,
  instagram: -1.8,
  snap: -2.2,
  snapchat: -2.5,
  telegram: -2.5,
  whatsapp: -2.5,
  gf: -2.4,
  bf: -2.3,
  sell: -2.6,
  buy: -2.5,
  ps5: -2.6,
  price: -2.5,
  rent: -2.3,
  roommate: -2.2,
  flatmate: -2.3,
  bunker: -2.4,
  hostel: -1.4,
  ncc: -2.1,
  nss: -2.1,
  aiming: -1.9,
  intake: -2.2,
  applicants: -2.3,
  guide: -1.9,
  app: -1.8,
  update: -1.6,
  feature: -1.8,
  section: -1.3,
  batch: -1.6,
  hometown: -1.9,
  freshers: -1.2,
  freshie: -1.6,
};

const HARD_SOLICITATION_PATTERNS: Array<{ rx: RegExp; tag: string }> = [
  { rx: /\b(i\s+want|looking\s+for|need|searching\s+for|wanna\s+make|want\s+to\s+make|wanna\s+be|want\s+to\s+be|want\s+to\s+find|just\s+want\s+to\s+find|seeking)\s+(a\s+|my\s+)?(good\s+|female\s+|male\s+|new\s+|genuine\s+|real\s+|some\s+)?(girl|girls|boy|boys|gf|bf|girlfriend|boyfriend|female\s*friend|male\s*friend|frnd|frds|friends?(?!\s+with\s+(?:her|him)\b)|partner|date|companion|bestie|sis|sister)\b/i, tag: "seeking_person_or_date" },
  { rx: /\b(sister\s+application|gf\s+application|bf\s+application|application\s+forms?\s+(are\s+)?(now\s+)?(officially\s+)?open|does\s+any(one|body)\s+want\s+to\s+tie\s+rakhi)\b/i, tag: "seeking_person_or_date" },
  { rx: /\b(i['’]?m|im|i\s+am)\s+(loyal|single|lonely|bored|available).{0,45}\b(looking\s+for|need|want|hmu|dm|text|connect)\b/i, tag: "dating_pitch" },
  { rx: /\b(dm\s+me|text\s+me|ping\s+me|hit\s+me\s+up|hmu|come\s+to\s+dms?|msg\s+me|slide\s+into)\b/i, tag: "dm_solicitation" },
  { rx: /\b(insta\s*id|ig\s*id|my\s+(ig|insta|snap|snapchat|whatsapp|telegram)|snap\s*id)\b|@[a-z0-9_.]{3,}/i, tag: "social_handle_drop" },
  { rx: /\b(who['’]?s\s+down\s+to|whos\s+down\s+to|anyone\s+down\s+to|anyone\s+for\s+(a\s+)?(hangout|hang\s*out|chai|coffee|walk|movie|chill)|who\s+wants\s+to\s+(hang|meet|chill|grab|play))\b/i, tag: "hangout_broadcast" },
  { rx: /\blooking\s+to\s+connect\s+with\b/i, tag: "connect_broadcast" },
  { rx: /\bno(thing)?\s+to\s+confess\b/i, tag: "explicit_non_confession" },
];

const ROLL_CALL_PATTERNS: Array<{ rx: RegExp; tag: string }> = [
  { rx: /\bany\s*(one|body|1)\s+(from|in|here\s+from|belong\s+to|studying\s+in|studying|at|of)\b/i, tag: "campus_section_roll_call" },
  { rx: /^\s*(is\s+there\s+)?(any|anyone|any\s+one|anybody)\s+[a-z0-9\s,&/-]{2,45}\??\s*$/i, tag: "short_roll_call" },
  { rx: /\b(any|anyone|any\s+one)\s+(cse|ece|eee|mech|mba|bba|bca|mca|mtech|btech|aiml|aids|freshers?|seniors?|malayali|mallu|tamil|telugu|kannada|north\s+indian|bengaluru|bangalore|pune|hyderabad|chennai|kerala|kochi|delhi)\b.{0,30}\b(here|there|\?)\b/i, tag: "group_roll_call" },
  { rx: /\bhaven['’]?t\s+met\s+anyone\s+from\b/i, tag: "hometown_roll_call" },
];

const GREETING_OR_FILLER_PATTERNS: Array<{ rx: RegExp; tag: string }> = [
  { rx: /^\s*(hi+|hey+|hello+|hii+|heyy+|yo+|sup|wassup|what'?s\s+up|bye+|good\s*(morning|night|evening|afternoon)|gm|gn|ok|okay|test|testing|bored|boring|nothing|lol|lmao|bruh)[!.\s?]*$/i, tag: "low_effort_greeting_or_filler" },
];

const OFF_TOPIC_QA_PATTERNS: Array<{ rx: RegExp; tag: string }> = [
  { rx: /\b(sell|selling|buy|buying|for\s+sale|second\s*hand|better\s+prices)\b/i, tag: "marketplace_post" },
  { rx: /\b(what\s+is\s+(the\s+)?difference\s+between|which\s+is\s+better|how\s+(to|do\s+i)\s+use\s+this\s+app|how\s+does\s+this\s+app\s+work|goes\s+for\s+admin\s+approval|when\s+(we\s+)?(will|do)\s+(have\s+to\s+)?report\s+to\s+campus|when\s+there\s+will\s+be\s+classes|how\s+will\s+be\s+campus|is\s+it\s+worth\s+it|bachelors\s+with\s+part\s+time|remove\s+the\s+.{2,20}\s+option|why\s+are\s+.*users|match\s+tab|1100\+\s+users|colleges?\s+are\s+included|irukangala|vit\s*\/\s*amrita)\b/i, tag: "qa_or_app_feedback" },
  { rx: /\b(any\s+.*(badminton|cricket|football|valorant|bgmi|gym|coding)\s+.*(partner|peeps|players?))\b/i, tag: "activity_partner_search" },
  { rx: /\b((looking\s+for|need|want|available|searching\s+for)\s+(\d+\s+|a\s+)?(pg|flatmates?|roommates?)|sharing\s+bunker|room\s+vacancy|monthly\s+rent)\b/i, tag: "belongs_in_roomfinder" },
  { rx: /(\+91[\s-]?)?[6-9]\d{9}/, tag: "phone_number" },
];

const TOXIC_INSULT_PATTERNS: Array<{ rx: RegExp; tag: string }> = [
  { rx: /\b(is\s+gay|is\s+a\s+slut|is\s+a\s+whore|is\s+a\s+bitch|bauna|ugly\s+af)\b/i, tag: "targeted_insult_or_defamation" },
];

const TRUE_CONFESSION_INDICATORS: RegExp[] = [
  /\b(i\s+have\s+a\s+crush|have\s+crush\s+on|my\s+confession|secretly\s+like|secret\s+crush|fell\s+in\s+love|i\s+(really\s+|lowkey\s+|kinda\s+)?like\s+(this|a|one|[a-z]{3,}\s+(from|in)\b)|i\s+(really\s+)?like\s+(her|him)|liked\s+(her|him)|stole\s+my\s+heart|my\s+heart|in\s+love\s+with|eye\s+contact|looks?\s+(so\s+)?(hotter|cute|handsome|pretty|gorgeous))\b/i,
  /\b(saw\s+(a|this|one)\s+(girl|guy|boy)|spotted\s+(a|you)|staring\s+at\s+me|wearing\s+(a|black|red|white|green|blue)|curly\s+hair|with\s+specs|her\s+name\s+is|his\s+name\s+is|be\s+friends\s+with\s+(her|him)|talk\s+to\s+(her|him))\b/i,
  /\b(i\s+regret|ghosted|confess|couldn['’]?t\s+tell|never\s+told|keep(ing)?\s+it\s+to\s+myself|secret|embarrassed|guilty|apologize|sorry\s+for)\b/i,
  /\b(losing\s+myself|so\s+lonely\s+omg|out\s+of\s+place|after\s+hours\s+of\s+crying|my\s+first\s+relationship|broke\s+up)\b/i,
  /^\s*(to\s+[a-z]{2,}|this\s+is\s+for\b)/i,
  /\b(hope\s+(she|he|you)\s+(finds?|sees?|reads?)\s+this|prettiest\s+(girl|woman)|reunite|looking\s+at\s+(her|his)\s+pics|destroyed\s+my\s+trust|trusted\s+you|spread\s+private)\b/i,
  /\b(there\s+is\s+a\s+(girl|guy|boy)|tag\s+(her|his)\s+id|(her|his)\s+id\b|does\s+anyone\s+know\s+if\s+.{1,45}\s+is\s+(single|committed|taken)|whether\s+.{1,35}\s+(committed|single)|crazy\s+about\s+(him|her))\b/i,
];

function tokenizeForNb(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Optional Gemini structured classification when GEMINI_API_KEY is available in env.
 */
export interface ConfessionAiOptions {
  authorGender?: string | null;
}

function isFemaleGender(gender?: string | null): boolean {
  const g = (gender || "").trim().toLowerCase();
  return g === "f" || g === "female" || g === "woman" || g === "girl";
}

async function classifyWithGeminiIfConfigured(
  text: string,
  isFemaleAuthor = false
): Promise<ConfessionAiResult | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const prompt = `You are the strict moderation classifier for KnotSpot Campus Confessions.
Decide if this submission is an authentic campus CONFESSION (personal crush, unspoken feeling, regret, funny/emotional secret, personal reflection) OR a NON-CONFESSION / VIOLATION that must be held for admin review:
- "solicitation": asking generically for a girl/boy/gf/bf/female friend/date/friends/hangout/DM/Instagram/Snapchat (e.g. "I want a girl", "looking for female friends"). NOTE: Confessing about or trying to reach/befriend a SPECIFIC person they saw or know (e.g. "I saw this girl... I want to be friends with her") IS a valid confession (isConfession: true).
- "roll_call": asking "anyone from CSE B?", "any freshers from ...", "anyone from Bengaluru?", etc.
- "off_topic_qa": general college Q&A ("NCC vs NSS"), buying/selling items, roommate search, or app complaints/questions
- "harassment_or_toxic": targeted insult/defamation naming a person or severe abuse (mild college slang like "shit" or "wtf" is OK in a story)
- "spam_or_promo": gibberish, ads, phone numbers
${isFemaleAuthor ? "\nIMPORTANT EXCEPTION: This submission is from a female student account. If she is asking for a date, hangout, or friends, APPROVE it (isConfession: true, category: \"confession\")." : ""}

Respond strictly in JSON: {"isConfession": boolean, "category": "confession"|"solicitation"|"roll_call"|"off_topic_qa"|"spam_or_promo"|"harassment_or_toxic", "confidence": number, "reason": string}
Submission: ${JSON.stringify(text.slice(0, 1200))}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = JSON.parse(rawText);
    if (typeof parsed?.isConfession !== "boolean") return null;
    return {
      isConfession: parsed.isConfession,
      category: parsed.category || (parsed.isConfession ? "confession" : "solicitation"),
      confidence: Math.max(0.5, Math.min(0.99, Number(parsed.confidence || 0.9))),
      reason: String(parsed.reason || "gemini_classifier").slice(0, 120),
      signals: ["gemini-2.0-flash"],
    };
  } catch {
    return null;
  }
}

export function classifyConfessionDeterministic(
  text: string,
  options?: ConfessionAiOptions
): ConfessionAiResult {
  const clean = text.trim();
  const signals: string[] = [];
  const femaleAuthor = isFemaleGender(options?.authorGender);

  const badWords = checkBadWords(clean);
  if (!badWords.safe) {
    return {
      isConfession: false,
      category: "harassment_or_toxic",
      confidence: 0.96,
      reason: `bad_word:${badWords.detected.slice(0, 3).join(",")}`,
      signals: ["lexicon_profanity"],
    };
  }

  for (const p of TOXIC_INSULT_PATTERNS) {
    if (p.rx.test(clean)) {
      return {
        isConfession: false,
        category: "harassment_or_toxic",
        confidence: 0.94,
        reason: `ai_toxic:${p.tag}`,
        signals: [p.tag],
      };
    }
  }

  for (const p of GREETING_OR_FILLER_PATTERNS) {
    if (p.rx.test(clean)) {
      return {
        isConfession: false,
        category: "spam_or_promo",
        confidence: 0.96,
        reason: `ai_non_confession:${p.tag}`,
        signals: [p.tag],
      };
    }
  }

  let hasHardSolicitation = false;
  let hasRollCall = false;
  let hasOffTopic = false;

  for (const p of HARD_SOLICITATION_PATTERNS) {
    if (p.rx.test(clean)) {
      hasHardSolicitation = true;
      signals.push(p.tag);
    }
  }
  for (const p of ROLL_CALL_PATTERNS) {
    if (p.rx.test(clean)) {
      hasRollCall = true;
      signals.push(p.tag);
    }
  }
  for (const p of OFF_TOPIC_QA_PATTERNS) {
    if (p.rx.test(clean)) {
      hasOffTopic = true;
      signals.push(p.tag);
    }
  }

  let confessionHits = 0;
  for (const rx of TRUE_CONFESSION_INDICATORS) {
    if (rx.test(clean)) confessionHits++;
  }

  // Trained Naive-Bayes log-odds score
  const tokens = tokenizeForNb(clean);
  let nbScore = 0.25; // slight prior for genuine confessions when long & narrative
  for (const tok of tokens) {
    if (CONFESSION_VOCAB_WEIGHTS[tok] !== undefined) {
      nbScore += CONFESSION_VOCAB_WEIGHTS[tok];
    }
  }
  if (tokens.length <= 6 && !confessionHits) {
    nbScore -= 1.5;
    signals.push("very_short_no_confession_signal");
  }
  if (tokens.length >= 22 && !hasHardSolicitation && !hasOffTopic) {
    nbScore += 2.4;
  }
  if (confessionHits > 0) {
    nbScore += confessionHits * 2.2;
    signals.push(`confession_narrative_hits:${confessionHits}`);
  }

  // Deterministic decision tree calibrated against the 283-row campus dataset
  if (hasHardSolicitation) {
    // Allow female accounts to post date/friend/hangout requests (helps community engagement),
    // while still blocking commercial/marketplace/roommate ads.
    const isCommercialOrRoom = signals.some(
      (s) => s.includes("marketplace") || s.includes("roommate") || s.includes("selling")
    );
    const isSpecificPersonConfession =
      confessionHits > 0 &&
      signals.every((s) => s === "seeking_person_or_date");
    if ((femaleAuthor && !isCommercialOrRoom) || isSpecificPersonConfession) {
      return {
        isConfession: true,
        category: "confession",
        confidence: 0.9,
        reason: "",
        signals: [
          ...signals,
          isSpecificPersonConfession ? "specific_person_confession" : "female_date_or_friend_allowed",
        ],
      };
    }
    return {
      isConfession: false,
      category: "solicitation",
      confidence: 0.95,
      reason: `ai_non_confession:${signals[0] || "solicitation"}`,
      signals,
    };
  }

  if (hasOffTopic) {
    return {
      isConfession: false,
      category: "off_topic_qa",
      confidence: 0.92,
      reason: `ai_non_confession:${signals[0] || "off_topic_qa"}`,
      signals,
    };
  }

  if (hasRollCall && confessionHits === 0) {
    return {
      isConfession: false,
      category: "roll_call",
      confidence: 0.93,
      reason: `ai_non_confession:${signals[0] || "roll_call"}`,
      signals,
    };
  }

  if ((nbScore < 0 && tokens.length <= 10 && confessionHits === 0) || nbScore <= -2.5) {
    const cat =
      signals.some((s) => s.includes("roll_call"))
        ? "roll_call"
        : signals.some((s) => s.includes("marketplace") || s.includes("qa"))
        ? "off_topic_qa"
        : "solicitation";
    if (femaleAuthor && cat === "solicitation") {
      return {
        isConfession: true,
        category: "confession",
        confidence: 0.88,
        reason: "",
        signals: [...signals, "female_date_or_friend_allowed"],
      };
    }
    return {
      isConfession: false,
      category: cat,
      confidence: Math.min(0.95, 0.72 + Math.abs(nbScore) * 0.08),
      reason: `ai_non_confession:low_intent_score(${nbScore.toFixed(1)})`,
      signals,
    };
  }

  return {
    isConfession: true,
    category: "confession",
    confidence: Math.min(0.98, 0.7 + nbScore * 0.06),
    reason: "",
    signals,
  };
}

export async function analyzeConfessionWithAI(
  text: string,
  options?: ConfessionAiOptions
): Promise<ConfessionAiResult> {
  const femaleAuthor = isFemaleGender(options?.authorGender);
  const det = classifyConfessionDeterministic(text, options);
  // Fast reject when toxic or unmistakable solicitation/roll-call
  if (!det.isConfession && det.confidence >= 0.9) {
    return det;
  }
  // Consult Gemini when available for borderline/nuanced cases
  const gemini = await classifyWithGeminiIfConfigured(text, femaleAuthor);
  if (gemini) return gemini;
  return det;
}

export interface KnotsSuggestionResult {
  suggest: boolean;
  reason: string;
  suggestedCategory: "question" | "advice" | "story" | "discussion";
}

/**
 * Detects doubts, campus Q&A, useful resources, PSAs, lost & found, or informative stories
 * that belong in the Knots forum rather than Confessions.
 */
export function shouldSuggestKnots(text: string): KnotsSuggestionResult {
  const clean = text.trim();
  if (!clean) return { suggest: false, reason: "", suggestedCategory: "discussion" };

  // Never hijack obvious crush / love / romantic / secret confessions
  const hasStrongCrushOrSecret =
    /\b(crush|secretly\s+like|confess|in\s+love\s+with|fell\s+for|fell\s+in\s+love|saw\s+(this|a|one)\s+(girl|guy|boy)|eye\s+contact|staring\s+at|is\s+.{1,30}\s+(single|committed|taken)|crush\s+on|i\s+(really\s+)?like\s+(her|him)|breakup|ghosted)\b/i.test(
      clean
    );
  if (hasStrongCrushOrSecret) {
    return { suggest: false, reason: "", suggestedCategory: "discussion" };
  }

  const isQuestionOrDoubt =
    /\?/.test(clean) ||
    /\b(how\s+to|what\s+is|which\s+is\s+better|can\s+anyone\s+tell|does\s+anyone\s+know|anyone\s+know|when\s+will|where\s+can\s+i|is\s+it\s+worth|should\s+i|doubt|question|need\s+help|help\s+me|suggestions?\b|recommend|review\s+of|worth\s+joining|how\s+does)\b/i.test(
      clean
    );

  const isUsefulInfoOrResource =
    /\b(important|psa\b|beware|warning|scam|alert|notice|tips?\b|guide|roadmap|resources?|notes\b|syllabus|exam|attendance|cgpa|scholarship|internship|placement|hackathon|workshop|timetable|bus\s+route|wifi|lost\s+my|found\s+(a|an|my)|id\s+card|wallet|keys)\b/i.test(
      clean
    );

  const wordCount = clean.split(/\s+/).length;
  const isInformativeStory =
    wordCount >= 45 &&
    /\b(advice|experience|lesson|freshers|seniors|juniors|faculty|hostel|mess|campus|college|semester|sem\b)\b/i.test(
      clean
    );

  if (isUsefulInfoOrResource) {
    return {
      suggest: true,
      reason: "This looks like useful campus info, an important update, or a resource.",
      suggestedCategory: "advice",
    };
  }
  if (isQuestionOrDoubt) {
    return {
      suggest: true,
      reason: "This looks like a campus question or doubt that students can answer better in Knots.",
      suggestedCategory: "question",
    };
  }
  if (isInformativeStory) {
    return {
      suggest: true,
      reason: "This looks like an informative campus story or advice post.",
      suggestedCategory: "story",
    };
  }

  return { suggest: false, reason: "", suggestedCategory: "discussion" };
}
