export interface KnotsSuggestionResult {
  suggest: boolean;
  reason: string;
  suggestedCategory: "question" | "advice" | "story" | "discussion";
}

/**
 * Limits consecutive newlines so Confessions and Knots cannot be spammed with blank lines.
 */
export function clampConsecutiveNewlines(text: string, max = 4): string {
  const normalized = text.replace(/\r\n/g, "\n");
  const rx = new RegExp(`\\n{${max + 1},}`, "g");
  return normalized.replace(rx, "\n".repeat(max));
}

/**
 * Pure client-safe detector for doubts, campus Q&A, useful resources, PSAs, lost & found,
 * or informative stories that belong in the Knots forum rather than Confessions.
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
