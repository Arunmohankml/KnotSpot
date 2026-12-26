export const MOVIE_INDUSTRIES = [
  { id: "bollywood", label: "Bollywood", sub: "Hindi & North" },
  { id: "international", label: "International", sub: "Global, Korean, Spanish" },
  { id: "kollywood", label: "Kollywood", sub: "Tamil" },
  { id: "tollywood", label: "Tollywood", sub: "Telugu" },
  { id: "sandalwood", label: "Sandalwood", sub: "Kannada" },
  { id: "mollywood", label: "Mollywood", sub: "Malayalam" },
] as const;

export const SONG_LANGUAGES = [
  { id: "hindi", label: "Hindi" },
  { id: "english", label: "English" },
  { id: "malayalam", label: "Malayalam" },
  { id: "tamil", label: "Tamil" },
  { id: "telugu", label: "Telugu" },
  { id: "kannada", label: "Kannada" },
  { id: "punjabi", label: "Punjabi" },
] as const;

export type MovieIndustryId = (typeof MOVIE_INDUSTRIES)[number]["id"];
export type SongLanguageId = (typeof SONG_LANGUAGES)[number]["id"];

export interface MatchPrefs {
  byQuiz: boolean;
  byMovies: boolean;
  bySongs: boolean;
  movieIndustries: MovieIndustryId[];
  songLanguages: SongLanguageId[];
}

export const DEFAULT_MATCH_PREFS: MatchPrefs = {
  byQuiz: true,
  byMovies: true,
  bySongs: true,
  movieIndustries: ["bollywood", "international", "kollywood", "tollywood", "sandalwood", "mollywood"],
  songLanguages: ["hindi", "english", "malayalam", "tamil", "telugu", "kannada", "punjabi"],
};

export interface ThisOrThatOption {
  id: string;
  title: string;
  subtitle: string;
  gradient: string;
  image?: string;
}

export interface ThisOrThatPair {
  id: string;
  kind: "movie" | "song";
  tag: string;
  left: ThisOrThatOption;
  right: ThisOrThatOption;
}

const GRADIENTS = [
  "from-[#1b3a24] via-[#132917] to-[#0b170e]",
  "from-[#2d1e3e] via-[#1c1328] to-[#0f0a16]",
  "from-[#3d2314] via-[#26150b] to-[#140b06]",
  "from-[#142d3d] via-[#0d1e29] to-[#071118]",
  "from-[#381629] via-[#240e1a] to-[#13070e]",
  "from-[#243314] via-[#17210c] to-[#0c1206]",
];

// Starter curated famous movies (ready for custom lists later)
const MOVIE_PAIRS: Record<MovieIndustryId, Array<[Omit<ThisOrThatOption, "gradient">, Omit<ThisOrThatOption, "gradient">]>> = {
  bollywood: [
    [
      { id: "bw_3idiots", title: "3 Idiots", subtitle: "2009 · Comedy Drama" },
      { id: "bw_yjhd", title: "Yeh Jawaani Hai Deewani", subtitle: "2013 · Romance" },
    ],
    [
      { id: "bw_znmd", title: "Zindagi Na Milegi Dobara", subtitle: "2011 · Road Trip" },
      { id: "bw_dilchahta", title: "Dil Chahta Hai", subtitle: "2001 · Friendship" },
    ],
    [
      { id: "bw_rockstar", title: "Rockstar", subtitle: "2011 · Musical Drama" },
      { id: "bw_tamasha", title: "Tamasha", subtitle: "2015 · Romantic Drama" },
    ],
    [
      { id: "bw_12thfail", title: "12th Fail", subtitle: "2023 · Inspiring" },
      { id: "bw_lapataa", title: "Laapataa Ladies", subtitle: "2024 · Comedy Drama" },
    ],
  ],
  international: [
    [
      { id: "hw_interstellar", title: "Interstellar", subtitle: "2014 · Sci-Fi" },
      { id: "hw_inception", title: "Inception", subtitle: "2010 · Sci-Fi Thriller" },
    ],
    [
      { id: "hw_darkknight", title: "The Dark Knight", subtitle: "2008 · Action" },
      { id: "hw_endgame", title: "Avengers: Endgame", subtitle: "2019 · Superhero" },
    ],
    [
      { id: "hw_lalaland", title: "La La Land", subtitle: "2016 · Musical" },
      { id: "hw_500days", title: "500 Days of Summer", subtitle: "2009 · Romance" },
    ],
  ],
  kollywood: [
    [
      { id: "kw_vikram", title: "Vikram", subtitle: "2022 · Action Thriller" },
      { id: "kw_leo", title: "Leo", subtitle: "2023 · Action" },
    ],
    [
      { id: "kw_96", title: "96", subtitle: "2018 · Nostalgic Romance" },
      { id: "kw_vtv", title: "Vinnaithaandi Varuvaayaa", subtitle: "2010 · Romance" },
    ],
    [
      { id: "kw_meiyazhagan", title: "Meiyazhagan", subtitle: "2024 · Feel Good" },
      { id: "kw_amaran", title: "Amaran", subtitle: "2024 · Biographical" },
    ],
  ],
  tollywood: [
    [
      { id: "tw_rrr", title: "RRR", subtitle: "2022 · Epic Action" },
      { id: "tw_baahubali", title: "Baahubali 2", subtitle: "2017 · Epic" },
    ],
    [
      { id: "tw_hi_nanna", title: "Hi Nanna", subtitle: "2023 · Emotional" },
      { id: "tw_sita_ramam", title: "Sita Ramam", subtitle: "2022 · Period Romance" },
    ],
    [
      { id: "tw_kalki", title: "Kalki 2898 AD", subtitle: "2024 · Sci-Fi" },
      { id: "tw_pushpa", title: "Pushpa: The Rise", subtitle: "2021 · Action" },
    ],
  ],
  sandalwood: [
    [
      { id: "sw_kgf2", title: "KGF: Chapter 2", subtitle: "2022 · Mass Action" },
      { id: "sw_kantara", title: "Kantara", subtitle: "2022 · Folklore Thriller" },
    ],
    [
      { id: "sw_charlie", title: "777 Charlie", subtitle: "2022 · Feel Good" },
      { id: "sw_sse", title: "Sapta Sagaradaache Ello", subtitle: "2023 · Romantic Drama" },
    ],
  ],
  mollywood: [
    [
      { id: "mw_premam", title: "Premam", subtitle: "2015 · Coming of Age" },
      { id: "mw_bangalore", title: "Bangalore Days", subtitle: "2014 · Friendship" },
    ],
    [
      { id: "mw_manjummel", title: "Manjummel Boys", subtitle: "2024 · Survival" },
      { id: "mw_aavesham", title: "Aavesham", subtitle: "2024 · Action Comedy" },
    ],
    [
      { id: "mw_kumbalangi", title: "Kumbalangi Nights", subtitle: "2019 · Drama" },
      { id: "mw_premalu", title: "Premalu", subtitle: "2024 · Rom-Com" },
    ],
  ],
};

// Starter curated famous songs (ready for custom lists later)
const SONG_PAIRS: Record<SongLanguageId, Array<[Omit<ThisOrThatOption, "gradient">, Omit<ThisOrThatOption, "gradient">]>> = {
  hindi: [
    [
      { id: "hs_tumhiho", title: "Tum Hi Ho", subtitle: "Arijit Singh" },
      { id: "hs_channamereya", title: "Channa Mereya", subtitle: "Arijit Singh" },
    ],
    [
      { id: "hs_kesariya", title: "Kesariya", subtitle: "Pritam · Arijit Singh" },
      { id: "hs_apnabanale", title: "Apna Bana Le", subtitle: "Sachin-Jigar · Arijit" },
    ],
    [
      { id: "hs_kunfaya", title: "Kun Faya Kun", subtitle: "A.R. Rahman · Mohit Chauhan" },
      { id: "hs_agar", title: "Agar Tum Saath Ho", subtitle: "Alka Yagnik · Arijit" },
    ],
  ],
  english: [
    [
      { id: "es_blinding", title: "Blinding Lights", subtitle: "The Weeknd" },
      { id: "es_starboy", title: "Starboy", subtitle: "The Weeknd · Daft Punk" },
    ],
    [
      { id: "es_nightchanges", title: "Night Changes", subtitle: "One Direction" },
      { id: "es_perfect", title: "Perfect", subtitle: "Ed Sheeran" },
    ],
    [
      { id: "es_heatwaves", title: "Heat Waves", subtitle: "Glass Animals" },
      { id: "es_asitwas", title: "As It Was", subtitle: "Harry Styles" },
    ],
  ],
  malayalam: [
    [
      { id: "ms_malare", title: "Malare", subtitle: "Premam · Vijay Yesudas" },
      { id: "ms_jimmiki", title: "Jimmiki Kammal", subtitle: "Velipadinte Pusthakam" },
    ],
    [
      { id: "ms_kudukku", title: "Kudukku", subtitle: "Love Action Drama" },
      { id: "ms_illuminati", title: "Illuminati", subtitle: "Aavesham · Dabzee" },
    ],
    [
      { id: "ms_darshana", title: "Darshana", subtitle: "Hridayam · Hesham" },
      { id: "ms_pavizha", title: "Pavizha Mazha", subtitle: "Athiran · K.S. Harisankar" },
    ],
  ],
  tamil: [
    [
      { id: "ts_whythis", title: "Why This Kolaveri Di", subtitle: "Anirudh · Dhanush" },
      { id: "ts_vaathicoming", title: "Vaathi Coming", subtitle: "Master · Anirudh" },
    ],
    [
      { id: "ts_munbevaa", title: "Munbe Vaa", subtitle: "Sillunu Oru Kaadhal · Rahman" },
      { id: "ts_kaathalae", title: "Kaathalae Kaathalae", subtitle: "96 · Govind Vasantha" },
    ],
    [
      { id: "ts_arabic", title: "Arabic Kuthu", subtitle: "Beast · Anirudh" },
      { id: "ts_kaavaalaa", title: "Kaavaalaa", subtitle: "Jailer · Anirudh" },
    ],
  ],
  telugu: [
    [
      { id: "tes_naatu", title: "Naatu Naatu", subtitle: "RRR · M.M. Keeravaani" },
      { id: "tes_buttabomma", title: "Butta Bomma", subtitle: "Ala Vaikunthapurramuloo" },
    ],
    [
      { id: "tes_samajavaragamana", title: "Samajavaragamana", subtitle: "Sid Sriram" },
      { id: "tes_inkem", title: "Inkem Inkem", subtitle: "Geetha Govindam · Sid Sriram" },
    ],
  ],
  kannada: [
    [
      { id: "ks_varaha", title: "Varaha Roopam", subtitle: "Kantara · B. Ajaneesh" },
      { id: "ks_belageddu", title: "Belageddu", subtitle: "Kirik Party · Vijay Prakash" },
    ],
    [
      { id: "ks_salaam", title: "Salaam Rocky Bhai", subtitle: "KGF · Ravi Basrur" },
      { id: "ks_dwapara", title: "Dwapara", subtitle: "Krishnam Pranaya Sakhi" },
    ],
  ],
  punjabi: [
    [
      { id: "ps_lover", title: "Lover", subtitle: "Diljit Dosanjh" },
      { id: "ps_295", title: "295", subtitle: "Sidhu Moose Wala" },
    ],
    [
      { id: "ps_softly", title: "Softly", subtitle: "Karan Aujla" },
      { id: "ps_excuses", title: "Excuses", subtitle: "AP Dhillon" },
    ],
  ],
};

function labelForMovieIndustry(id: MovieIndustryId): string {
  return MOVIE_INDUSTRIES.find((m) => m.id === id)?.label || id;
}

function labelForSongLang(id: SongLanguageId): string {
  return SONG_LANGUAGES.find((s) => s.id === id)?.label || id;
}

export function getThisOrThatPool(prefs: MatchPrefs): ThisOrThatPair[] {
  const list: ThisOrThatPair[] = [];
  let gIdx = 0;

  if (prefs.byMovies) {
    const industries = prefs.movieIndustries.length
      ? prefs.movieIndustries
      : DEFAULT_MATCH_PREFS.movieIndustries;
    for (const ind of industries) {
      const pairs = MOVIE_PAIRS[ind] || [];
      for (const [a, b] of pairs) {
        const g1 = GRADIENTS[gIdx % GRADIENTS.length];
        const g2 = GRADIENTS[(gIdx + 2) % GRADIENTS.length];
        gIdx++;
        list.push({
          id: `mov_${ind}_${a.id}_${b.id}`,
          kind: "movie",
          tag: labelForMovieIndustry(ind),
          left: { ...a, gradient: g1 },
          right: { ...b, gradient: g2 },
        });
      }
    }
  }

  if (prefs.bySongs) {
    const langs = prefs.songLanguages.length
      ? prefs.songLanguages
      : DEFAULT_MATCH_PREFS.songLanguages;
    for (const lang of langs) {
      const pairs = SONG_PAIRS[lang] || [];
      for (const [a, b] of pairs) {
        const g1 = GRADIENTS[(gIdx + 1) % GRADIENTS.length];
        const g2 = GRADIENTS[(gIdx + 3) % GRADIENTS.length];
        gIdx++;
        list.push({
          id: `sng_${lang}_${a.id}_${b.id}`,
          kind: "song",
          tag: `${labelForSongLang(lang)} Song`,
          left: { ...a, gradient: g1 },
          right: { ...b, gradient: g2 },
        });
      }
    }
  }

  return list;
}

const PROMPT_TEMPLATES = [
  (a: string, b: string) => `Choose your favourite: ${a} or ${b}?`,
  (a: string, b: string) => `Which one do you prefer — ${a} or ${b}?`,
  (a: string, b: string) => `Which one's your favourite: ${a} or ${b}?`,
  (a: string, b: string) => `${a} or ${b} — what's your pick?`,
  (a: string, b: string) => `Pick your favourite: ${a} or ${b}`,
];

/** Returns a natural, varied conversational prompt for a movie/song pair. */
export function formatThisOrThatPrompt(pair: ThisOrThatPair): string {
  let hash = 0;
  for (let i = 0; i < pair.id.length; i++) {
    hash = (hash * 31 + pair.id.charCodeAt(i)) >>> 0;
  }
  const fn = PROMPT_TEMPLATES[hash % PROMPT_TEMPLATES.length];
  return fn(pair.left.title, pair.right.title);
}
