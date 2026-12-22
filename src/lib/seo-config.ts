export interface FaqItem {
  question: string;
  answer: string;
}

export const COMMON_FAQ: FaqItem[] = [
  {
    question: "How do I connect with students on KnotSpot?",
    answer:
      "Sign in with your Google account, complete your profile, and take the personality quiz. KnotSpot uses your interests and quiz answers to suggest compatible students on your campus and across supported colleges. You can browse profiles, send match requests, and start chatting once both sides accept.",
  },
  {
    question: "Is KnotSpot free?",
    answer:
      "Yes. KnotSpot is free for students. There are no subscription fees to use matching, confessions, roommate finder, events, or communities.",
  },
  {
    question: "Can students from different colleges connect?",
    answer:
      "Yes. While KnotSpot is organized by campus, students from SRM, VIT, Amrita, and other supported universities can discover and connect with each other when preferences allow.",
  },
  {
    question: "Can I post anonymous confessions?",
    answer:
      "Yes. The confessions feature lets you share thoughts anonymously. Posts are moderated to remove defamation, vulgarity, and harmful content before they appear publicly.",
  },
  {
    question: "Is KnotSpot affiliated with any university?",
    answer:
      "No. KnotSpot is an independent, student-built platform. It is not officially affiliated with, endorsed by, or managed by SRM, VIT, Amrita, or any university administration.",
  },
  {
    question: "Is KnotSpot a profitable platform?",
    answer:
      "No. KnotSpot is a passion project built to help students connect. It is not operated as a profit-driven commercial product.",
  },
  {
    question: "Who is the developer and founder of KnotSpot?",
    answer:
      "KnotSpot was founded and developed by Arun Mohan K, a Computer Science and Engineering student at SRM Institute of Science and Technology, Ramapuram Campus. He is originally from Malappuram, Kerala. Instagram: @4ruun",
  },
  {
    question: "How are profiles verified?",
    answer:
      "KnotSpot uses AI-powered face verification so students can confirm they are real people. Verified profiles help keep the community safer and reduce fake accounts.",
  },
];

export const PAGE_FAQ_EXTRA: Record<string, FaqItem[]> = {
  student_matching: [
    {
      question: "How does personality quiz based matching work?",
      answer:
        "After onboarding, you answer a short personality and interest quiz. KnotSpot compares your responses with other students to surface people with similar vibes, hobbies, and social preferences — making it easier to start genuine friendships.",
    },
  ],
  college_roommate_finder: [
    {
      question: "How do I find roommates on KnotSpot?",
      answer:
        "Open Roomie (Room Finder), filter by campus, budget, and accommodation type, then browse listings or post your own. You can also respond to room requests from students looking for flatmates, PG mates, or shared hostel rooms.",
    },
  ],
  anonymous_campus_confessions: [
    {
      question: "Are confessions really anonymous?",
      answer:
        "Yes. Your identity is not shown on confession posts. Moderators review content for safety without revealing who wrote it.",
    },
  ],
  knots: [
    {
      question: "What are Knots on KnotSpot?",
      answer:
        "Knots are Reddit-style campus discussion threads where students ask questions, share advice, post useful links, and discuss college life. Anyone can read public Knots, while posting, commenting, starring, and replying require login.",
    },
  ],
  campus_events: [
    {
      question: "Can I advertise my campus event on KnotSpot?",
      answer:
        "Yes. Students and clubs can submit events — workshops, fests, club meets, and more — so peers on the same campus can discover and attend.",
    },
  ],
};

export function getFaqForPage(pageKey?: string): FaqItem[] {
  const extra = pageKey && PAGE_FAQ_EXTRA[pageKey] ? PAGE_FAQ_EXTRA[pageKey] : [];
  return [...COMMON_FAQ, ...extra];
}

export const INTERNAL_LINKS: Record<
  string,
  Array<{ title: string; href: string; desc: string }>
> = {
  campuses: [
    { title: "Student Matching", href: "/student-matching", desc: "Find friends through interests and personality quizzes." },
    { title: "Knots Campus Threads", href: "/knots-campus-discussions", desc: "Read Reddit-style campus questions and advice." },
    { title: "Roommate Finder", href: "/college-roommate-finder", desc: "Browse flats, PGs, and verified student roommates." },
    { title: "Campus Confessions", href: "/anonymous-campus-confessions", desc: "Share anonymous campus stories safely." },
    { title: "Campus Events", href: "/campus-events", desc: "Discover fests, workshops, and club activities." },
  ],
  student_matching: [
    { title: "Knots Campus Threads", href: "/knots-campus-discussions", desc: "Ask questions and join campus discussions." },
    { title: "Roommate Finder", href: "/college-roommate-finder", desc: "Found a match? Find a place to live together." },
    { title: "Campus Confessions", href: "/anonymous-campus-confessions", desc: "Join campus conversations anonymously." },
  ],
  college_roommate_finder: [
    { title: "Knots Campus Threads", href: "/knots-campus-discussions", desc: "Ask housing questions and get student advice." },
    { title: "Campus Confessions", href: "/anonymous-campus-confessions", desc: "Housing stress? You're not alone — read campus stories." },
    { title: "Campus Events", href: "/campus-events", desc: "Meet potential roommates at campus events." },
  ],
  anonymous_campus_confessions: [
    { title: "Knots Campus Threads", href: "/knots-campus-discussions", desc: "Move from anonymous stories to useful campus discussions." },
    { title: "Campus Events", href: "/campus-events", desc: "Turn online energy into real-world meetups." },
    { title: "All Campuses", href: "/campuses", desc: "Explore SRM, VIT, and Amrita communities." },
  ],
  campus_events: [
    { title: "Knots Campus Threads", href: "/knots-campus-discussions", desc: "Discuss events and campus updates with students." },
    { title: "Student Communities", href: "/campuses", desc: "Find your campus hub and connect with peers." },
    { title: "Student Matching", href: "/student-matching", desc: "Meet people before the next fest." },
  ],
  knots: [
    { title: "Student Matching", href: "/student-matching", desc: "Meet students after useful campus conversations." },
    { title: "Campus Confessions", href: "/anonymous-campus-confessions", desc: "Read anonymous stories alongside public threads." },
    { title: "Roommate Finder", href: "/college-roommate-finder", desc: "Turn housing questions into roommate searches." },
  ],
};

export interface FeaturePageConfig {
  page_key: string;
  url_path: string;
  title: string;
  meta_description: string;
  h1: string;
  subtitle: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  sections: Array<{ heading: string; paragraphs: string[] }>;
}

export const FEATURE_PAGES: Record<string, FeaturePageConfig> = {
  campuses: {
    page_key: "campuses",
    url_path: "/campuses",
    title: "Campuses on KnotSpot | Connect with Students Across India",
    meta_description:
      "Explore all KnotSpot campuses — SRM, VIT, and Amrita. Find friends, roommates, confessions, events, and student communities on India's student social platform.",
    h1: "Campuses on KnotSpot",
    subtitle: "One student social platform for SRM, VIT, Amrita, and growing college communities across India.",
    primaryCta: { label: "Open KnotSpot", href: "/login" },
    secondaryCta: { label: "Browse Knots", href: "/knots" },
    sections: [
      {
        heading: "What Is KnotSpot?",
        paragraphs: [
          "KnotSpot is a student social platform built for college life. Instead of juggling dozens of WhatsApp groups, Instagram DMs, and random housing brokers, students get one place to make friends, find roommates, share anonymous confessions, discover campus events, and join communities that actually feel like their campus.",
          "Whether you are a first-year trying to find your people, a senior looking for a flatmate before placement season, or someone who just wants to read what your campus is really thinking — KnotSpot brings those everyday student needs together in a single, moderated environment.",
        ],
      },
      {
        heading: "Supported Universities",
        paragraphs: [
          "KnotSpot currently serves students across three major university groups: SRM Institute of Science and Technology, Vellore Institute of Technology (VIT), and Amrita Vishwa Vidyapeetham. Each organization has multiple campuses — from SRM Kattankulathur and Ramapuram to VIT Vellore and Chennai, and Amrita Coimbatore, Kochi, Bengaluru, and beyond.",
        ],
      },
      {
        heading: "Why Students Use KnotSpot",
        paragraphs: [
          "Students use KnotSpot because it feels built by someone who understands campus culture — not a generic social network trying to monetize attention. Matching is interest-driven. Confessions are anonymous but moderated. Room listings come from real students, not brokers. Events are submitted by the people organizing them.",
        ],
      },
    ],
  },
  student_matching: {
    page_key: "student_matching",
    url_path: "/student-matching",
    title: "Student Matching Platform for College Students | KnotSpot",
    meta_description:
      "KnotSpot helps college students find friends through interest-based discovery and personality quiz matching. Connect safely across SRM, VIT, Amrita campuses.",
    h1: "Student Matching for College Students",
    subtitle: "Find friends who share your interests, energy, and campus — powered by personality-aware discovery.",
    primaryCta: { label: "Open KnotSpot", href: "/login" },
    secondaryCta: { label: "Explore Campuses", href: "/campuses" },
    sections: [
      {
        heading: "A College Friend Finder That Goes Deeper",
        paragraphs: [
          "The student matching experience is designed around how friendships actually form on campus: shared classes, mutual hobbies, compatible personalities, and cross-branch connections.",
        ],
      },
      {
        heading: "Personality Quiz Based Matching",
        paragraphs: [
          "Interests tell part of the story; personality tells the rest. KnotSpot includes a personality quiz that captures social preferences — how you recharge, how you study, what kind of hangouts you enjoy.",
        ],
      },
      {
        heading: "Safe Profiles and Verification",
        paragraphs: [
          "KnotSpot encourages profile verification using AI-powered face checks so users can confirm they are real students.",
        ],
      },
    ],
  },
  college_roommate_finder: {
    page_key: "college_roommate_finder",
    url_path: "/college-roommate-finder",
    title: "College Roommate Finder | Find Verified Student Roommates | KnotSpot",
    meta_description:
      "Find college roommates, flats, PGs, and shared accommodation near SRM, VIT, and Amrita campuses. Student-posted listings with no brokers on KnotSpot.",
    h1: "College Roommate Finder for Students",
    subtitle: "Find flats, PGs, shared rooms, and verified student roommates near your campus.",
    primaryCta: { label: "Open Roomie", href: "/roomfinder" },
    secondaryCta: { label: "Open KnotSpot", href: "/login" },
    sections: [
      {
        heading: "Find Roommates, Not Brokers",
        paragraphs: [
          "KnotSpot's Roomie feature is a college roommate finder built specifically for students at SRM, VIT, Amrita, and other supported campuses. Browse listings posted by real students, filter by budget and location, or publish your own requirement.",
        ],
      },
      {
        heading: "Request to Join a Room",
        paragraphs: [
          "Looking for a spot in an existing flat? Post a room request describing your preferred campus, budget range, sharing preference, and needed amenities.",
        ],
      },
    ],
  },
  knots: {
    page_key: "knots",
    url_path: "/knots-campus-discussions",
    title: "Knots Campus Discussion Threads | KnotSpot",
    meta_description:
      "Read Knots on KnotSpot — Reddit-style campus discussion threads for SRM, VIT, Amrita, and college students.",
    h1: "Knots Campus Discussion Threads",
    subtitle: "Reddit-style student threads for campus questions, advice, useful links, and respectful college discussions.",
    primaryCta: { label: "Read Knots", href: "/knots" },
    secondaryCta: { label: "Open KnotSpot", href: "/login" },
    sections: [
      {
        heading: "What Are Knots?",
        paragraphs: [
          "Knots are public campus discussion threads inside KnotSpot. Students use them to ask questions, share advice, post useful links, and discuss campus life with college and campus filters.",
        ],
      },
      {
        heading: "Public Reading, Login-Only Participation",
        paragraphs: [
          "Knots can be read publicly, while creating a Knot, starring a thread, commenting, replying, or reporting content requires logging in.",
        ],
      },
    ],
  },
  anonymous_campus_confessions: {
    page_key: "anonymous_campus_confessions",
    url_path: "/anonymous-campus-confessions",
    title: "Anonymous Campus Confessions | KnotSpot",
    meta_description:
      "Post anonymous campus confessions on KnotSpot. Moderated student discussions for SRM, VIT, and Amrita.",
    h1: "Anonymous Campus Confessions",
    subtitle: "Share campus stories anonymously. Moderated, private, and built for student discussions.",
    primaryCta: { label: "Read Confessions", href: "/confessions" },
    secondaryCta: { label: "Open KnotSpot", href: "/login" },
    sections: [
      {
        heading: "Anonymous Posting With Real Privacy",
        paragraphs: [
          "When you submit a confession, your identity is not displayed publicly. Every confession passes through moderation to prevent defamation, harassment, and harmful content.",
        ],
      },
    ],
  },
  campus_events: {
    page_key: "campus_events",
    url_path: "/campus-events",
    title: "Campus Events for College Students | KnotSpot",
    meta_description:
      "Discover and advertise campus events — fests, workshops, clubs, and networking for SRM, VIT, and Amrita students on KnotSpot.",
    h1: "Campus Events for Students",
    subtitle: "Discover fests, workshops, club meets, and advertise your own campus events.",
    primaryCta: { label: "Browse Events", href: "/events" },
    secondaryCta: { label: "Open KnotSpot", href: "/login" },
    sections: [
      {
        heading: "Never Miss What's Happening on Campus",
        paragraphs: [
          "From cultural fests and hackathons to club auditions and workshops, KnotSpot events centralize campus activities by college and date.",
        ],
      },
    ],
  },
};

export const ORG_PAGE_CONTENT: Record<
  "SRM" | "VIT" | "Amrita",
  { title: string; meta_description: string; h1: string; subtitle: string }
> = {
  SRM: {
    title: "SRM Student Community Platform | KnotSpot",
    meta_description:
      "KnotSpot for SRM students — friend finder, roommate discovery, confessions, events, and communities across KTR, Ramapuram, Vadapalani, and all SRM campuses.",
    h1: "SRM Student Community Platform",
    subtitle: "Connect with SRM students across Kattankulathur, Ramapuram, Vadapalani, and every SRM campus on KnotSpot.",
  },
  VIT: {
    title: "VIT Student Community Platform | KnotSpot",
    meta_description:
      "KnotSpot for VIT students — matching, roommate finder, anonymous confessions, campus events, and communities at Vellore, Chennai, Bhopal, and more.",
    h1: "VIT Student Community Platform",
    subtitle: "The student social hub for VIT Vellore, Chennai, Bhopal, Bangalore, and AP campuses.",
  },
  Amrita: {
    title: "Amrita Student Community Platform | KnotSpot",
    meta_description:
      "KnotSpot for Amrita students — college friend finder, roommate listings, confessions, events, and communities across Coimbatore, Kochi, Bengaluru, and all Amrita campuses.",
    h1: "Amrita Student Community Platform",
    subtitle: "Connect with Amrita students at Coimbatore, Kochi, Amritapuri, Bengaluru, and every campus.",
  },
};

export const FOUNDER_PAGE = {
  title: "Arun Mohan K – Founder of KnotSpot",
  meta_description:
    "Meet Arun Mohan K, founder and developer of KnotSpot. CSE student at SRM Ramapuram, from Malappuram, Kerala — building India's student social platform.",
  h1: "Arun Mohan K",
  subtitle: "Founder & Developer, KnotSpot",
  instagram: "https://www.instagram.com/4ruun/",
  instagram_handle: "@4ruun",
};
