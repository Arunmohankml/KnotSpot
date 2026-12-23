export const INTEREST_IMAGES: Record<string, string> = {
  Music: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=400&q=75",
  Movies: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=400&q=75",
  Gaming: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=400&q=75",
  Coding: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=400&q=75",
  Photography: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=400&q=75",
  Travel: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=400&q=75",
  Traveling: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=400&q=75",
  Fitness: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=400&q=75",
  Gym: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=400&q=75",
  Anime: "https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=400&q=75",
  Reading: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=400&q=75",
  Art: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=400&q=75",
  Cooking: "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=400&q=75",
  Dance: "https://images.unsplash.com/photo-1508700929628-666bc8bd84ea?auto=format&fit=crop&w=400&q=75",
  Football: "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=400&q=75",
  Cricket: "https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=400&q=75",
  Basketball: "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=400&q=75",
  Badminton: "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=400&q=75",
  F1: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=400&q=75",
  Startups: "https://images.unsplash.com/photo-1559136555-9303baea8ebd?auto=format&fit=crop&w=400&q=75",
  "AI & Tech": "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=400&q=75",
  Tech: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=400&q=75",
  Design: "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=400&q=75",
  Fashion: "https://images.unsplash.com/photo-1483985988655-71728e1935b8?auto=format&fit=crop&w=400&q=75",
  Coffee: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=400&q=75",
  "Night Walks": "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=400&q=75",
  Concerts: "https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=400&q=75",
  Podcasts: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=400&q=75",
  Writing: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=400&q=75",
  "Standup Comedy": "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=400&q=75",
  "Board Games": "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=400&q=75",
  Cycling: "https://images.unsplash.com/photo-1541625602330-2277a4c46182?auto=format&fit=crop&w=400&q=75",
  "Social Media": "https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&w=400&q=75",
};

export function getInterestImage(interest: string): string {
  return (
    INTEREST_IMAGES[interest] ||
    "https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=400&q=75"
  );
}

export function getCourseImage(course: string): string {
  const low = course.toLowerCase();
  if (low.includes("cse") || low.includes("ai") || low.includes("data") || low.includes("it") || low.includes("bca") || low.includes("mca")) {
    return "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=400&q=75";
  }
  if (low.includes("ece") || low.includes("eee")) {
    return "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=400&q=75";
  }
  if (low.includes("mech") || low.includes("civil") || low.includes("arch")) {
    return "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=400&q=75";
  }
  if (low.includes("bio") || low.includes("mbbs")) {
    return "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=400&q=75";
  }
  if (low.includes("bba") || low.includes("mba") || low.includes("com")) {
    return "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=400&q=75";
  }
  if (low.includes("des")) {
    return "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=400&q=75";
  }
  return "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=400&q=75";
}

export const LOOKING_FOR_CARDS = [
  {
    value: "friendship",
    label: "Friendship",
    sub: "Campus crew & buddies",
    icon: "group",
    image: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=400&q=75",
  },
  {
    value: "serious",
    label: "Relationship",
    sub: "Something genuine",
    icon: "favorite",
    image: "https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&w=400&q=75",
  },
  {
    value: "vibe",
    label: "Just vibing",
    sub: "Go with the flow",
    icon: "bolt",
    image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=400&q=75",
  },
] as const;

export const SHOW_ME_CARDS = [
  {
    value: "male",
    label: "Male",
    icon: "male",
    image: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=75",
  },
  {
    value: "female",
    label: "Female",
    icon: "female",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=75",
  },
  {
    value: "any",
    label: "Everyone",
    icon: "groups",
    image: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=400&q=75",
  },
] as const;

export interface ProfilePromptItem {
  prompt: string;
  answer: string;
}

export const PROMPT_CATEGORIES = [
  {
    id: "about",
    label: "About Me",
    icon: "person",
    prompts: [
      "Two truths and a lie",
      "My most controversial opinion",
      "I'm weirdly good at",
      "A random fact I love",
      "Don't hate me if I",
    ],
  },
  {
    id: "campus",
    label: "Campus Life",
    icon: "school",
    prompts: [
      "My go-to spot on campus",
      "Surviving 8 AM lectures by",
      "Best late-night canteen order",
      "My toxic college habit",
      "Weekend plans usually involve",
    ],
  },
  {
    id: "dating",
    label: "Vibes & Dating",
    icon: "favorite",
    prompts: [
      "The way to win me over is",
      "Green flags I look for",
      "Together, we could",
      "My ideal first hangout",
      "I'll fall for you if",
    ],
  },
  {
    id: "culture",
    label: "Pop & Fun",
    icon: "movie",
    prompts: [
      "A movie I can quote word for word",
      "Song currently stuck in my head",
      "My comfort food is",
      "Unpopular food take",
      "Late-night drive playlist starter",
    ],
  },
] as const;

export function parseProfilePrompts(raw: string | null | undefined): ProfilePromptItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is ProfilePromptItem =>
          Boolean(x && typeof x.prompt === "string" && typeof x.answer === "string")
      )
      .map((x) => ({
        prompt: x.prompt.trim().slice(0, 120),
        answer: x.answer.trim().slice(0, 260),
      }))
      .filter((x) => x.prompt && x.answer)
      .slice(0, 3);
  } catch {
    return [];
  }
}
