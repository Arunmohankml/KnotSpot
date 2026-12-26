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

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 36);
}

function buildMoviePairs(
  prefix: string,
  defaultSub: string,
  entries: Array<string | { title: string; subtitle?: string }>
): Array<[Omit<ThisOrThatOption, "gradient">, Omit<ThisOrThatOption, "gradient">]> {
  const seen = new Set<string>();
  const unique: Array<{ id: string; title: string; subtitle: string }> = [];
  for (const entry of entries) {
    const title = typeof entry === "string" ? entry : entry.title;
    const subtitle =
      typeof entry === "string" ? defaultSub : entry.subtitle || defaultSub;
    const key = title.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push({
      id: `${prefix}_${slugifyTitle(title)}`,
      title: title.trim(),
      subtitle,
    });
  }
  const pairs: Array<
    [Omit<ThisOrThatOption, "gradient">, Omit<ThisOrThatOption, "gradient">]
  > = [];
  for (let i = 0; i + 1 < unique.length; i += 2) {
    pairs.push([unique[i], unique[i + 1]]);
  }
  return pairs;
}

const BOLLYWOOD_MOVIES = [
  "Sholay", "3 Idiots", "Dangal", "Dilwale Dulhania Le Jayenge", "Bajrangi Bhaijaan",
  "PK", "Lagaan", "Mughal-e-Azam", "Mother India", "Taare Zameen Par",
  "Zindagi Na Milegi Dobara", "Kabhi Khushi Kabhie Gham", "Kal Ho Naa Ho", "My Name Is Khan", "Chak De! India",
  "Gadar: Ek Prem Katha", "Gadar 2", "Pathaan", "Jawan", "Animal",
  "Andhadhun", "Drishyam", "Drishyam 2", "Kahaani", "Barfi!",
  "Queen", "12th Fail", "Laapataa Ladies", "Munna Bhai M.B.B.S.", "Lage Raho Munna Bhai",
  "Hera Pheri", "Phir Hera Pheri", "Welcome", "Bhool Bhulaiyaa", "OMG – Oh My God!",
  "Andaz Apna Apna", "Gol Maal", "Chupke Chupke", "Deewaar", "Don",
  "Amar Akbar Anthony", "Zanjeer", "Coolie", "Agneepath", "Anand",
  "Baazigar", "Darr", "Dil To Pagal Hai", "Kuch Kuch Hota Hai", "Mohabbatein",
  "Veer-Zaara", "Devdas", "Hum Aapke Hain Koun..!", "Maine Pyar Kiya", "Hum Dil De Chuke Sanam",
  "Jab We Met", "Rockstar", "Tamasha", "Yeh Jawaani Hai Deewani", "Aashiqui 2",
  "Ghajini", "Rang De Basanti", "Swades", "Jodhaa Akbar", "Padmaavat",
  "Bajirao Mastani", "Sultan", "Ek Tha Tiger", "Tiger Zinda Hai", "War",
  "Krrish", "Koi... Mil Gaya", "Ra.One", "Border", "Uri: The Surgical Strike",
  "Shershaah", "Baby", "Special 26", "A Wednesday!", "Sarfarosh",
  "Tumbbad", "Black", "Pyaasa", "Guide", "Do Bigha Zamin",
  "Awara", "Pyaar Ka Punchnama", "Vicky Donor", "Hindi Medium", "Badhaai Ho",
  "Stree", "Stree 2", "Raazi", "Haider", "Maqbool",
  "Omkara", "Gangs of Wasseypur", "Satya", "Rangeela", "Dil Chahta Hai",
];

const KOLLYWOOD_MOVIES = [
  "Baasha", "Padayappa", "Muthu", "Sivaji: The Boss", "Enthiran",
  "2.0", "Thalapathi", "Annamalai", "Arunachalam", "Jailer",
  "Kabali", "Kaala", "Petta", "Vikram", "Leo",
  "Master", "Ghilli", "Thuppakki", "Kaththi", "Mersal",
  "Pokkiri", "Sachein", "Thirupaachi", "Friends", "Nanban",
  "Bigil", "Theri", "Varisu", "Indian", "Indian 2",
  "Nayakan", "Anbe Sivam", "Dasavathaaram", "Avvai Shanmugi", "Panchathanthiram",
  "Michael Madana Kama Rajan", "Hey Ram", "Vikram Vedha", "Kaithi", "Maanagaram",
  "Ratsasan", "Thani Oruvan", "Dhruva Natchathiram", "Vada Chennai", "Asuran",
  "Visaranai", "Pariyerum Perumal", "Karnan", "Jai Bhim", "Soorarai Pottru",
  "96", "Vaaranam Aayiram", "Minnale", "Vinnaithaandi Varuvaayaa", "Sillunu Oru Kaadhal",
  "Alaipayuthey", "Mouna Ragam", "Roja", "Bombay", "Kannathil Muthamittal",
  "Iruvar", "Thiruda Thiruda", "Mankatha", "Soodhu Kavvum", "Naduvula Konjam Pakkatha Kaanom",
  "Pizza", "Jigarthanda", "Jigarthanda DoubleX", "Maanaadu", "Love Today",
  "Don", "Doctor", "Kolamaavu Kokila", "Mandela", "Kadaisi Vivasayi",
  "Meiyazhagan", "Maharaja", "Amaran", "Lubber Pandhu", "Dragon",
  "Thiruchitrambalam", "Dada", "Good Night", "Meyaadha Maan", "Kaadhal",
  "Autograph", "Sethu", "Pithamagan", "Ghajini", "Vettaiyaadu Vilaiyaadu",
  "Singam", "Saamy", "Anniyan", "Kandukondain Kandukondain", "Thevar Magan",
  "Mahanadhi", "Pudhupettai",
];

const MOLLYWOOD_MOVIES = [
  "Manichitrathazhu", "Drishyam", "Drishyam 2", "Premam", "Bangalore Days",
  "Kumbalangi Nights", "Aavesham", "Pulimurugan", "Lucifer", "Empuraan",
  "Aadujeevitham", "2018", "Neru", "Manjummel Boys", "Ayyappanum Koshiyum",
  "Driving Licence", "Mumbai Police", "Memories", "Traffic", "Ustad Hotel",
  "Charlie", "Premalu", "Thallumaala", "Minnal Murali", "Jana Gana Mana",
  "Kurup", "Bheeshma Parvam", "Romancham", "Kishkindha Kaandam", "Bramayugam",
  "Rekhachithram", "Thudarum", "Lokah: Chapter 1", "Maheshinte Prathikaaram", "Ee.Ma.Yau",
  "Angamaly Diaries", "Jallikattu", "Joji", "Nayattu", "Virus",
  "Take Off", "Uyare", "The Great Indian Kitchen", "Home", "Android Kunjappan Version 5.25",
  "Helen", "Ishq", "Kappela", "June", "Sudani from Nigeria",
  "Thondimuthalum Driksakshiyum", "Kammatipaadam", "Action Hero Biju", "Om Shanti Oshana", "Neram",
  "Salt N' Pepper", "Niram", "Aniyathipraavu", "Thenmavin Kombath", "Kilukkam",
  "Chithram", "Nadodikkattu", "Ramji Rao Speaking", "In Harihar Nagar", "Godfather",
  "Vietnam Colony", "Devasuram", "Spadikam", "Kireedam", "Bharatham",
  "His Highness Abdullah", "Vanaprastham", "Oru Vadakkan Veeragatha", "Pattanathil Sundaran", "Njan Prakashan",
  "Varane Avashyamund", "Ayalum Njanum Thammil", "Thanneer Mathan Dinangal", "Ennu Ninte Moideen", "Koode",
  "North 24 Kaatham", "Anjaam Pathiraa", "Kuruthi", "Malik", "Rorschach",
  "Iratta", "Kannur Squad", "Garudan", "Sookshmadarshini", "Thalavara",
  "Aadu", "Ee Pattanathil Bhootham",
];

const TOLLYWOOD_MOVIES = [
  "Baahubali: The Beginning", "Baahubali 2: The Conclusion", "RRR", "Pushpa: The Rise", "Pushpa 2: The Rule",
  "Magadheera", "Eega", "Arundhati", "Pokiri", "Okkadu",
  "Athadu", "Dookudu", "Srimanthudu", "Bharat Ane Nenu", "Maharshi",
  "Sarileru Neekevvaru", "Ala Vaikunthapurramuloo", "Rangasthalam", "Racha", "Gabbar Singh",
  "Khaleja", "Businessman", "Janatha Garage", "Temper", "Race Gurram",
  "Julayi", "Attarintiki Daredi", "Mirchi", "Chatrapathi", "Vikramarkudu",
  "Simhadri", "Indra", "Tagore", "Adhurs", "Yamadonga",
  "Sye", "Manam", "Bommarillu", "Nuvvostanante Nenoddantana", "Happy Days",
  "Arya", "Arya 2", "Ye Maaya Chesave", "Fidaa", "Geetha Govindam",
  "Arjun Reddy", "Dear Comrade", "Jersey", "Mahanati", "Sita Ramam",
  "Hi Nanna", "Major", "Hanu-Man", "Karthikeya 2", "1: Nenokkadine",
  "Goodachari", "HIT: The First Case", "HIT: The Second Case", "Agent Sai Srinivasa Athreya", "Mathu Vadalara",
  "Jathi Ratnalu", "DJ Tillu", "Tillu Square", "MAD", "F2: Fun and Frustration",
  "Ekkadiki Pothavu Chinnavada", "Kshanam", "Anukokunda Oka Roju", "Drushyam", "Awe!",
  "Virupaksha", "Salaar", "Kalki 2898 AD", "Devara", "OG",
  "Aditya 369", "Jagadeka Veerudu Athiloka Sundari", "Sagara Sangamam", "Swathi Muthyam", "Mayabazar",
  "Gundamma Katha", "Missamma", "Shiva", "Kshana Kshanam", "Nuvvu Naaku Nachav",
  "Malliswari", "Manmadhudu", "Ready", "Dhee", "Brindavanam",
  "Darling", "Mirapakay", "Leader", "Vedam", "Gamyam",
  "Pelli Choopulu", "Brochevarevarura", "C/o Kancharapalem", "Balagam", "Hanuman Junction",
];

const SANDALWOOD_MOVIES = [
  "KGF: Chapter 1", "KGF: Chapter 2", "Kantara", "Kantara: Chapter 1", "777 Charlie",
  "Lucia", "U Turn", "Mungaru Male", "Milana", "Gaalipata",
  "Jackie", "Rajakumara", "James", "Yuvarathnaa", "Appu",
  "Abhi", "Duniya", "Jogi", "Om", "A",
  "Upendra", "Super", "Uppi 2", "Tagaru", "Mufti",
  "Garuda Gamana Vrishabha Vahana", "Avane Srimannarayana", "Bell Bottom", "Kirik Party", "Dia",
  "Love Mocktail", "Love Mocktail 2", "Sapta Sagaradaache Ello – Side A", "Sapta Sagaradaache Ello – Side B", "Shakhahaari",
  "Blink", "Toby", "Hostel Hudugaru Bekagiddare", "Ondu Motteya Kathe", "Godhi Banna Sadharana Mykattu",
  "Thithi", "Rama Rama Re", "Sarkari Hi. Pra. Shaale, Kasaragodu", "Kavaludaari", "Operation Alamelamma",
  "Avatara Purusha", "Gultoo", "Mayabazar 2016", "French Biriyani", "Humble Politician Nograj",
  "RangiTaranga", "Kiragoorina Gayyaligalu", "Doddmane Hudga", "Yajamana", "Kariya",
  "Kendasampige", "Simple Agi Ondh Love Story", "Nam Areal Ond Dina", "Mungaru Male 2", "Annavru",
  "Kasturi Nivasa", "Bangarada Manushya", "Gandhada Gudi", "Mayura", "Babruvahana",
  "Shankar Guru", "Eradu Kanasu", "Naagarahaavu", "Sampathige Savaal", "Chalisuva Modagalu",
  "Jeevana Chaitra", "Anuraga Aralithu", "Shhh!", "America America", "Muttina Haara",
  "Nagamandala", "Kanooru Heggadithi", "Dweepa", "Munnudi", "Ghatashraddha",
  "Tabarana Kathe", "Vamshi", "Mr. and Mrs. Ramachari", "Googly", "Victory",
  "Kotigobba 2", "Hebbuli", "Roberrt", "Vikrant Rona", "Bairagee",
  "Madhagaja", "Kranti", "Kaatera", "Martin", "Yuva",
];

const INTERNATIONAL_MOVIES: Array<string | { title: string; subtitle?: string }> = [
  // Hollywood / English
  { title: "The Godfather", subtitle: "Hollywood" },
  { title: "The Godfather Part II", subtitle: "Hollywood" },
  { title: "The Shawshank Redemption", subtitle: "Hollywood" },
  { title: "The Dark Knight", subtitle: "Hollywood" },
  { title: "Interstellar", subtitle: "Hollywood" },
  { title: "Inception", subtitle: "Hollywood" },
  { title: "Titanic", subtitle: "Hollywood" },
  { title: "Avatar", subtitle: "Hollywood" },
  { title: "Avatar: The Way of Water", subtitle: "Hollywood" },
  { title: "Avengers: Endgame", subtitle: "Hollywood" },
  { title: "Avengers: Infinity War", subtitle: "Hollywood" },
  { title: "The Avengers", subtitle: "Hollywood" },
  { title: "Spider-Man: No Way Home", subtitle: "Hollywood" },
  { title: "Spider-Man 2", subtitle: "Hollywood" },
  { title: "Iron Man", subtitle: "Hollywood" },
  { title: "Captain America: The Winter Soldier", subtitle: "Hollywood" },
  { title: "Black Panther", subtitle: "Hollywood" },
  { title: "Guardians of the Galaxy", subtitle: "Hollywood" },
  { title: "Joker", subtitle: "Hollywood" },
  { title: "The Batman", subtitle: "Hollywood" },
  { title: "The Matrix", subtitle: "Hollywood" },
  { title: "The Matrix Reloaded", subtitle: "Hollywood" },
  { title: "Terminator 2: Judgment Day", subtitle: "Hollywood" },
  { title: "Jurassic Park", subtitle: "Hollywood" },
  { title: "Jaws", subtitle: "Hollywood" },
  { title: "Gladiator", subtitle: "Hollywood" },
  { title: "Braveheart", subtitle: "Hollywood" },
  { title: "Forrest Gump", subtitle: "Hollywood" },
  { title: "Saving Private Ryan", subtitle: "Hollywood" },
  { title: "Schindler's List", subtitle: "Hollywood" },
  { title: "The Green Mile", subtitle: "Hollywood" },
  { title: "Pulp Fiction", subtitle: "Hollywood" },
  { title: "Fight Club", subtitle: "Hollywood" },
  { title: "Se7en", subtitle: "Hollywood" },
  { title: "The Silence of the Lambs", subtitle: "Hollywood" },
  { title: "The Departed", subtitle: "Hollywood" },
  { title: "Goodfellas", subtitle: "Hollywood" },
  { title: "The Wolf of Wall Street", subtitle: "Hollywood" },
  { title: "The Prestige", subtitle: "Hollywood" },
  { title: "Shutter Island", subtitle: "Hollywood" },
  { title: "The Truman Show", subtitle: "Hollywood" },
  { title: "The Sixth Sense", subtitle: "Hollywood" },
  { title: "The Conjuring", subtitle: "Hollywood" },
  { title: "Harry Potter and the Deathly Hallows – Part 2", subtitle: "Hollywood" },
  { title: "The Lord of the Rings: The Return of the King", subtitle: "Hollywood" },
  // Korean
  { title: "Parasite", subtitle: "Korean" },
  { title: "Train to Busan", subtitle: "Korean" },
  { title: "Oldboy", subtitle: "Korean" },
  { title: "Memories of Murder", subtitle: "Korean" },
  { title: "The Handmaiden", subtitle: "Korean" },
  { title: "I Saw the Devil", subtitle: "Korean" },
  { title: "The Wailing", subtitle: "Korean" },
  { title: "A Taxi Driver", subtitle: "Korean" },
  { title: "Miracle in Cell No. 7", subtitle: "Korean" },
  { title: "20th Century Girl", subtitle: "Korean" },
  { title: "My Sassy Girl", subtitle: "Korean" },
  { title: "The Chaser", subtitle: "Korean" },
  { title: "The Man from Nowhere", subtitle: "Korean" },
  { title: "Silenced", subtitle: "Korean" },
  { title: "The Host", subtitle: "Korean" },
  { title: "Burning", subtitle: "Korean" },
  { title: "Forgotten", subtitle: "Korean" },
  { title: "Extreme Job", subtitle: "Korean" },
  { title: "Exhuma", subtitle: "Korean" },
  { title: "The Gangster, the Cop, the Devil", subtitle: "Korean" },
  // Japanese
  { title: "Your Name", subtitle: "Japanese" },
  { title: "Spirited Away", subtitle: "Japanese" },
  { title: "Seven Samurai", subtitle: "Japanese" },
  { title: "Battle Royale", subtitle: "Japanese" },
  { title: "Akira", subtitle: "Japanese" },
  { title: "Grave of the Fireflies", subtitle: "Japanese" },
  { title: "Princess Mononoke", subtitle: "Japanese" },
  { title: "Howl's Moving Castle", subtitle: "Japanese" },
  { title: "Shoplifters", subtitle: "Japanese" },
  { title: "Godzilla Minus One", subtitle: "Japanese" },
  // Chinese / HK
  { title: "Crouching Tiger, Hidden Dragon", subtitle: "Chinese" },
  { title: "Infernal Affairs", subtitle: "Hong Kong" },
  { title: "Kung Fu Hustle", subtitle: "Hong Kong" },
  { title: "Hero", subtitle: "Chinese" },
  { title: "Ip Man", subtitle: "Hong Kong" },
  { title: "In the Mood for Love", subtitle: "Hong Kong" },
  { title: "The Wandering Earth", subtitle: "Chinese" },
  { title: "Ne Zha 2", subtitle: "Chinese" },
  // Spanish
  { title: "Pan's Labyrinth", subtitle: "Spanish" },
  { title: "The Platform", subtitle: "Spanish" },
  { title: "The Invisible Guest", subtitle: "Spanish" },
  { title: "The Secret in Their Eyes", subtitle: "Spanish" },
  { title: "Roma", subtitle: "Spanish" },
  { title: "Amores Perros", subtitle: "Spanish" },
  // French
  { title: "The Intouchables", subtitle: "French" },
  { title: "Léon: The Professional", subtitle: "French" },
  { title: "Amélie", subtitle: "French" },
  { title: "La Haine", subtitle: "French" },
  // Italian
  { title: "Life Is Beautiful", subtitle: "Italian" },
  { title: "Cinema Paradiso", subtitle: "Italian" },
  { title: "The Good, the Bad and the Ugly", subtitle: "Italian" },
  // Other International
  { title: "City of God", subtitle: "Brazilian" },
  { title: "The Lives of Others", subtitle: "German" },
  { title: "Run Lola Run", subtitle: "German" },
  { title: "The Raid", subtitle: "Indonesian" },
];

const MOVIE_PAIRS: Record<MovieIndustryId, Array<[Omit<ThisOrThatOption, "gradient">, Omit<ThisOrThatOption, "gradient">]>> = {
  bollywood: buildMoviePairs("bw", "Bollywood", BOLLYWOOD_MOVIES),
  international: buildMoviePairs("intl", "International", INTERNATIONAL_MOVIES),
  kollywood: buildMoviePairs("kw", "Kollywood", KOLLYWOOD_MOVIES),
  tollywood: buildMoviePairs("tw", "Tollywood", TOLLYWOOD_MOVIES),
  sandalwood: buildMoviePairs("sw", "Sandalwood", SANDALWOOD_MOVIES),
  mollywood: buildMoviePairs("mw", "Mollywood", MOLLYWOOD_MOVIES),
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
