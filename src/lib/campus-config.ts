export interface CampusEntry {
  code: string;
  name: string;
  org: "SRM" | "Amrita" | "VIT";
  college: string;
  aliases: string[];
  active: boolean;
}

export const CAMPUSES: CampusEntry[] = [
  // SRM
  { code: "KTR", name: "SRM Kattankulathur (KTR)", org: "SRM", college: "SRM Institute of Science and Technology", aliases: ["Kattankulathur", "SRM KTR", "SRM Kattankulathur", "ktr"], active: true },
  { code: "RMP", name: "SRM Ramapuram (RMP)", org: "SRM", college: "SRM Institute of Science and Technology", aliases: ["Ramapuram", "SRM Ramapuram", "rmp"], active: true },
  { code: "VDP", name: "SRM Vadapalani (VDP)", org: "SRM", college: "SRM Institute of Science and Technology", aliases: ["Vadapalani", "SRM Vadapalani", "vdp"], active: true },
  { code: "ESW", name: "SRM Eswari (ESW)", org: "SRM", college: "SRM Institute of Science and Technology", aliases: ["Eswari", "SRM Eswari", "Easwari", "esw"], active: true },
  { code: "AP", name: "SRM Amaravati (AP)", org: "SRM", college: "SRM Institute of Science and Technology", aliases: ["Amaravati", "SRM AP", "SRM Amaravati", "AMT", "ap"], active: true },
  { code: "NCR", name: "SRM Delhi NCR", org: "SRM", college: "SRM Institute of Science and Technology", aliases: ["NCR", "SRM Delhi NCR", "NCR Modinagar", "ncr"], active: true },
  { code: "SPT", name: "SRM Sonepat (SPT)", org: "SRM", college: "SRM Institute of Science and Technology", aliases: ["Sonepat", "SRM Sonepat", "spt"], active: true },
  { code: "SKM", name: "SRM Sikkim (SKM)", org: "SRM", college: "SRM Institute of Science and Technology", aliases: ["Sikkim", "SRM Sikkim", "skm"], active: true },
  { code: "TCY", name: "SRM Tiruchirappalli (TCY)", org: "SRM", college: "SRM Institute of Science and Technology", aliases: ["Tiruchirappalli", "SRM Tiruchirappalli", "TCY", "tcy"], active: true },

  // Amrita
  { code: "ACB", name: "Amrita Coimbatore (ACB)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Coimbatore", "Amrita Coimbatore", "acb"], active: true },
  { code: "AKO", name: "Amrita Kochi (AKO)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Kochi", "Amrita Kochi", "ako"], active: true },
  { code: "AAP", name: "Amrita Amritapuri (AAP)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Amritapuri", "Amrita Amritapuri", "aap"], active: true },
  { code: "ABL", name: "Amrita Bengaluru (ABL)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Bengaluru", "Amrita Bengaluru", "Bangalore", "abl"], active: true },
  { code: "AMY", name: "Amrita Mysuru (AMY)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Mysuru", "Amrita Mysuru", "Mysore", "amy"], active: true },
  { code: "ACH", name: "Amrita Chennai (ACH)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Chennai", "Amrita Chennai", "ach"], active: true },
  { code: "AAM", name: "Amrita Amaravati (AAM)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Amaravati", "Amrita Amaravati", "aam"], active: true },
  { code: "AFD", name: "Amrita Faridabad (AFD)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Faridabad", "Amrita Faridabad", "afd"], active: true },
  { code: "ANG", name: "Amrita Nagercoil (ANG)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Nagercoil", "Amrita Nagercoil", "ang"], active: true },
  { code: "AHD", name: "Amrita Haridwar (AHD)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Haridwar", "Amrita Haridwar", "ahd"], active: true },
  { code: "AON", name: "Amrita Online (AON)", org: "Amrita", college: "Amrita Vishwa Vidyapeetham", aliases: ["Online", "Amrita Online", "aon"], active: true },

  // VIT
  { code: "VLR", name: "VIT Vellore (VLR)", org: "VIT", college: "Vellore Institute of Technology", aliases: ["Vellore", "VIT Vellore", "vlr"], active: true },
  { code: "VCH", name: "VIT Chennai (VCH)", org: "VIT", college: "Vellore Institute of Technology", aliases: ["Chennai", "VIT Chennai", "vch"], active: true },
  { code: "VBP", name: "VIT Bhopal (VBP)", org: "VIT", college: "Vellore Institute of Technology", aliases: ["Bhopal", "VIT Bhopal", "vbp"], active: true },
  { code: "VAP", name: "VIT AP Amaravati (VAP)", org: "VIT", college: "Vellore Institute of Technology", aliases: ["VIT AP", "VIT Amaravati", "Amaravati", "vap"], active: true },
  { code: "VBL", name: "VIT Bangalore (VBL)", org: "VIT", college: "Vellore Institute of Technology", aliases: ["Bangalore", "VIT Bangalore", "Bengaluru", "vbl"], active: true },
];

export const LEGACY_CAMPUS_MAP: Record<string, string> = {
  "Kattankulathur (KTR)": "KTR",
  "KTR Campus": "KTR",
  "NCR Campus": "NCR",
  "Ramapuram (RMP)": "RMP",
  "Ramapuram": "RMP",
  "Vadapalani (VDP)": "VDP",
  "Vadapalani": "VDP",
  "Eswari (ESW)": "ESW",
  "Delhi NCR": "NCR",
  "NCR Modinagar": "NCR",
  "Tiruchirappalli (TCY)": "TCY",
  "Tiruchirappalli": "TCY",
  "Amaravati (AMT)": "AP",
  "SRM AP": "AP",
  "Sikkim (SKM)": "SKM",
  "Sonepat (SPT)": "SPT",
  "AMT": "AP",
};

export const CAMPUS_SEO_SLUGS: Record<string, string> = {
  KTR: "srm-ktr",
  RMP: "srm-ramapuram",
  VDP: "srm-vadapalani",
  ESW: "srm-eswari",
  AP: "srm-amaravati",
  NCR: "srm-delhi-ncr",
  SPT: "srm-sonepat",
  SKM: "srm-sikkim",
  TCY: "srm-tiruchirappalli",
  ACB: "amrita-coimbatore",
  AKO: "amrita-kochi",
  AAP: "amrita-amritapuri",
  ABL: "amrita-bengaluru",
  AMY: "amrita-mysuru",
  ACH: "amrita-chennai",
  AAM: "amrita-amaravati",
  AFD: "amrita-faridabad",
  ANG: "amrita-nagercoil",
  AHD: "amrita-haridwar",
  AON: "amrita-online",
  VLR: "vit-vellore",
  VCH: "vit-chennai",
  VBP: "vit-bhopal",
  VAP: "vit-amaravati",
  VBL: "vit-bangalore",
};

export const ORG_SEO_SLUGS: Record<string, "SRM" | "VIT" | "Amrita"> = {
  srm: "SRM",
  vit: "VIT",
  amrita: "Amrita",
};

const codeMap = new Map<string, CampusEntry>();
const nameMap = new Map<string, CampusEntry>();
const aliasMap = new Map<string, CampusEntry>();
const seoSlugMap = new Map<string, CampusEntry>();

for (const c of CAMPUSES) {
  codeMap.set(c.code.toLowerCase(), c);
  nameMap.set(c.name.toLowerCase(), c);
  for (const a of c.aliases) {
    aliasMap.set(a.toLowerCase(), c);
  }
  const slug = CAMPUS_SEO_SLUGS[c.code];
  if (slug) seoSlugMap.set(slug, c);
}

export function getCampusByCode(code?: string | null): CampusEntry | null {
  if (!code) return null;
  const trimmed = code.trim();
  const hit = codeMap.get(trimmed.toLowerCase());
  if (hit) return hit;
  const legacy = LEGACY_CAMPUS_MAP[trimmed];
  if (legacy) return codeMap.get(legacy.toLowerCase()) || null;
  return null;
}

export function getCampusByAlias(text?: string | null): CampusEntry | null {
  if (!text) return null;
  const trimmed = text.trim();
  const t = trimmed.toLowerCase();
  const direct = codeMap.get(t) || aliasMap.get(t) || nameMap.get(t);
  if (direct) return direct;
  for (const entry of CAMPUSES) {
    if (t.includes(entry.code.toLowerCase()) || entry.code.toLowerCase() === t) return entry;
    if (entry.name.toLowerCase().includes(t) || t.includes(entry.name.toLowerCase())) return entry;
    for (const alias of entry.aliases) {
      if (entry.aliases.includes(trimmed) || alias.toLowerCase().includes(t) || t.includes(alias.toLowerCase())) {
        return entry;
      }
    }
  }
  const legacy = LEGACY_CAMPUS_MAP[trimmed];
  if (legacy) return codeMap.get(legacy.toLowerCase()) || null;
  return null;
}

export function formatCampusDisplay(campus?: string | null): string {
  if (!campus) return "";
  const c = getCampusByAlias(campus);
  return c ? `${c.org} ${c.code}` : campus;
}

export function getOrgGroups(): Record<string, CampusEntry[]> {
  const groups: Record<string, CampusEntry[]> = {};
  for (const c of CAMPUSES) {
    if (!c.active) continue;
    if (!groups[c.org]) groups[c.org] = [];
    groups[c.org].push(c);
  }
  return groups;
}

export function getCampusNamesByOrg(org: string): string[] {
  const lower = org.toLowerCase();
  return CAMPUSES.filter((c) => c.org.toLowerCase() === lower).map((c) => c.name);
}

export function getCampusBySeoSlug(slug?: string | null): CampusEntry | null {
  if (!slug) return null;
  return seoSlugMap.get(slug.toLowerCase().trim()) || null;
}

export function getOrgBySeoSlug(slug?: string | null): "SRM" | "VIT" | "Amrita" | null {
  if (!slug) return null;
  return ORG_SEO_SLUGS[slug.toLowerCase().trim()] || null;
}

export function getCampusSeoSlug(campus: CampusEntry): string {
  return CAMPUS_SEO_SLUGS[campus.code] || `${campus.org.toLowerCase()}-${campus.code.toLowerCase()}`;
}

export function getCampusesByOrg(org: string): CampusEntry[] {
  const lower = org.toLowerCase();
  return CAMPUSES.filter((c) => c.active && c.org.toLowerCase() === lower);
}

export const CAMPUS_CHOICES = CAMPUSES.filter((c) => c.active).map((c) => c.name);

export const GENDER_CHOICES = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
] as const;

export const PREF_GENDER_CHOICES = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "any", label: "Any" },
] as const;

export const LOOKING_FOR_CHOICES = [
  { value: "friendship", label: "Friendship" },
  { value: "serious", label: "Relationship" },
  { value: "vibe", label: "Just vibing" },
] as const;

export const COURSE_CHOICES = [
  "B.Tech",
  "B.Tech CSE",
  "B.Tech AI & ML",
  "B.Tech Data Science",
  "B.Tech IT",
  "B.Tech ECE",
  "B.Tech EEE",
  "B.Tech Mechanical",
  "B.Tech Civil",
  "B.Tech Biotechnology",
  "B.Sc",
  "B.Com",
  "BBA",
  "BCA",
  "BA",
  "B.Des",
  "B.Arch",
  "M.Tech",
  "MBA",
  "MCA",
  "M.Sc",
  "MBBS",
  "LLB",
  "PhD",
  "Other",
] as const;

export const LOCATION_CHOICES = [
  "Kochi, Kerala", "Trivandrum, Kerala", "Calicut, Kerala", "Kannur, Kerala", "Kollam, Kerala", "Malappuram, Kerala", "Kozhikode, Kerala",
  "Chennai, Tamil Nadu", "Coimbatore, Tamil Nadu", "Madurai, Tamil Nadu", "Vellore, Tamil Nadu", "Chengalpattu, Tamil Nadu", "Kanchipuram, Tamil Nadu", "Trichy, Tamil Nadu",
  "Bangalore, Karnataka", "Mysore, Karnataka", "Mangalore, Karnataka", "Hubli, Karnataka",
  "Hyderabad, Telangana", "Warangal, Telangana", "Nizamabad, Telangana", "Karimnagar, Telangana",
  "Delhi, NCR", "Noida, Uttar Pradesh", "Lucknow, Uttar Pradesh", "Kanpur, Uttar Pradesh", "Varanasi, Uttar Pradesh", "Prayagraj, Uttar Pradesh", "Agra, Uttar Pradesh", "Meerut, Uttar Pradesh",
  "Gurgaon, Haryana", "Faridabad, Haryana",
  "Mumbai, Maharashtra", "Pune, Maharashtra", "Nagpur, Maharashtra", "Nashik, Maharashtra", "Aurangabad, Maharashtra",
  "Jaipur, Rajasthan", "Udaipur, Rajasthan", "Jodhpur, Rajasthan", "Kota, Rajasthan",
  "Kolkata, West Bengal", "Siliguri, West Bengal", "Durgapur, West Bengal", "Asansol, West Bengal",
  "Visakhapatnam, Andhra Pradesh", "Vijayawada, Andhra Pradesh", "Guntur, Andhra Pradesh", "Tirupati, Andhra Pradesh",
  "Patna, Bihar", "Gaya, Bihar", "Muzaffarpur, Bihar", "Bhagalpur, Bihar",
  "Bhopal, Madhya Pradesh", "Indore, Madhya Pradesh", "Jabalpur, Madhya Pradesh", "Gwalior, Madhya Pradesh",
  "Raipur, Chhattisgarh", "Bilaspur, Chhattisgarh", "Durg, Chhattisgarh",
  "Ranchi, Jharkhand", "Jamshedpur, Jharkhand", "Dhanbad, Jharkhand",
  "Bhubaneswar, Odisha", "Cuttack, Odisha", "Rourkela, Odisha", "Sambalpur, Odisha",
  "Ahmedabad, Gujarat", "Surat, Gujarat", "Vadodara, Gujarat", "Rajkot, Gujarat", "Gandhinagar, Gujarat",
  "Chandigarh, Punjab", "Amritsar, Punjab", "Ludhiana, Punjab", "Jalandhar, Punjab", "Patiala, Punjab",
  "Shimla, Himachal Pradesh", "Manali, Himachal Pradesh", "Dharamshala, Himachal Pradesh",
  "Dehradun, Uttarakhand", "Haridwar, Uttarakhand", "Rishikesh, Uttarakhand",
  "Srinagar, Jammu and Kashmir", "Jammu, Jammu and Kashmir", "Leh, Ladakh",
  "Panaji, Goa", "Margao, Goa",
  "Imphal, Manipur", "Shillong, Meghalaya", "Aizawl, Mizoram", "Kohima, Nagaland", "Itanagar, Arunachal Pradesh", "Agartala, Tripura", "Gangtok, Sikkim",
  "Guwahati, Assam", "Silchar, Assam", "Dibrugarh, Assam", "Tinsukia, Assam",
  "Port Blair, AN", "Puducherry, Puducherry", "Karaikal, Puducherry", "Daman, D&D", "Silvassa, D&D",
] as const;

export const LANGUAGE_OPTIONS = [
  "English", "Hindi", "Tamil", "Malayalam", "Telugu", "Kannada", "Bengali",
  "Marathi", "Gujarati", "Punjabi", "Odia", "Urdu", "Assamese", "Konkani", "Tulu", "Spanish", "French", "German", "Japanese", "Korean",
] as const;

export const INTEREST_OPTIONS = [
  "Music", "Movies", "Gaming", "Coding", "Photography", "Travel", "Fitness", "Gym",
  "Anime", "Reading", "Art", "Cooking", "Dance", "Football", "Cricket", "Basketball",
  "Badminton", "F1", "Startups", "AI & Tech", "Design", "Fashion", "Coffee", "Night Walks",
  "Concerts", "Podcasts", "Writing", "Standup Comedy", "Board Games", "Cycling",
] as const;

export const CONTENT_TYPES = [
  { value: "vlog", label: "Vlog", color: "#8b5cf6" },
  { value: "blog", label: "Blog", color: "#2563eb" },
  { value: "photography", label: "Photography", color: "#059669" },
  { value: "art", label: "Art", color: "#d97706" },
  { value: "music", label: "Music", color: "#dc2626" },
  { value: "fitness", label: "Fitness", color: "#ea580c" },
  { value: "tech", label: "Tech", color: "#0284c7" },
  { value: "fashion", label: "Fashion", color: "#db2777" },
  { value: "other", label: "Other", color: "#64748b" },
] as const;

export const USER_REPORT_REASONS = [
  "Rude/Disrespectful",
  "Harassment",
  "Creepy/Inappropriate",
  "Fake Profile",
  "Spam/Scam",
  "Asking for Money",
  "Hate Speech",
] as const;

export const CONFESSION_REPORT_REASONS = [
  "Harassment",
  "Hate Speech",
  "Violence",
  "Sexual Content",
  "Spam",
  "Bullying",
  "Doxing",
  "Explicit Content",
] as const;

export const KNOT_CATEGORIES = [
  { value: "doubts", label: "Doubts", icon: "help" },
  { value: "hostel_mess", label: "Hostel/Mess", icon: "restaurant" },
  { value: "placements", label: "Placements", icon: "work" },
  { value: "rants", label: "Rants", icon: "campaign" },
  { value: "lost_found", label: "Lost & Found", icon: "search" },
  { value: "question", label: "Question", icon: "quiz" },
  { value: "advice", label: "Advice", icon: "lightbulb" },
  { value: "information", label: "Information", icon: "info" },
  { value: "discussion", label: "Discussion", icon: "forum" },
  { value: "resources", label: "Resources", icon: "folder" },
  { value: "other", label: "Other", icon: "category" },
] as const;

export const KNOT_FEED_TABS = [
  { value: "", label: "All", icon: "apps" },
  { value: "doubts", label: "Doubts", icon: "help" },
  { value: "hostel_mess", label: "Hostel/Mess", icon: "restaurant" },
  { value: "placements", label: "Placements", icon: "work" },
  { value: "rants", label: "Rants", icon: "campaign" },
  { value: "lost_found", label: "Lost & Found", icon: "search" },
  { value: "other", label: "Other", icon: "category" },
] as const;

export const KNOT_REPORT_REASONS = [
  { value: "spam", label: "Spam" },
  { value: "harassment", label: "Harassment" },
  { value: "unsafe", label: "Unsafe or harmful" },
  { value: "misinformation", label: "Misinformation" },
  { value: "other", label: "Other" },
] as const;

export const ROOM_TYPES = [
  { value: "1bhk", label: "1 BHK" },
  { value: "2bhk", label: "2 BHK" },
  { value: "3bhk", label: "3 BHK" },
  { value: "pg", label: "PG" },
  { value: "hostel", label: "Hostel" },
  { value: "shared", label: "Shared Room" },
  { value: "flatmate", label: "Flatmate Needed" },
] as const;

export const FURNISHED_CHOICES = [
  { value: "fully", label: "Fully Furnished" },
  { value: "semi", label: "Semi Furnished" },
  { value: "unfurnished", label: "Unfurnished" },
] as const;

export const ROOM_AMENITIES = [
  "WiFi",
  "AC",
  "Food",
  "Washing Machine",
  "Attached Bathroom",
] as const;

export const BUG_CATEGORIES = [
  { value: "login", label: "Login/Auth" },
  { value: "profile", label: "Profile" },
  { value: "matching", label: "Matching" },
  { value: "chat", label: "Chat" },
  { value: "voice", label: "Voice Room" },
  { value: "roomfinder", label: "Room Finder" },
  { value: "confessions", label: "Confessions" },
  { value: "other", label: "Other" },
] as const;

export const SUGGESTION_CATEGORIES = [
  { value: "matching", label: "Matching" },
  { value: "social", label: "Social" },
  { value: "chat", label: "Chat" },
  { value: "profile", label: "Profile" },
  { value: "other", label: "Other" },
] as const;

export const TICKET_CATEGORIES = [
  { value: "account", label: "Account Issue" },
  { value: "verification", label: "Verification Issue" },
  { value: "report_user", label: "Report User" },
  { value: "technical", label: "Technical Issue" },
  { value: "other", label: "Other" },
] as const;

export const WALL_FEATURE_ENABLED = false;
