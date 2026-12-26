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

function buildSongPairs(
  prefix: string,
  entries: string[]
): Array<[Omit<ThisOrThatOption, "gradient">, Omit<ThisOrThatOption, "gradient">]> {
  const seen = new Set<string>();
  const unique: Array<{ id: string; title: string; subtitle: string }> = [];
  for (const raw of entries) {
    const parts = raw.split(" – ");
    const title = (parts[0] || "").trim();
    const subtitle = (parts.slice(1).join(" · ") || "").trim();
    const key = title.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push({
      id: `${prefix}_${slugifyTitle(title)}`,
      title,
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

const HINDI_SONGS = [
  "Tujhe Dekha To – DDLJ", "Pehla Nasha – Jo Jeeta Wohi Sikandar", "Kal Ho Naa Ho – Kal Ho Naa Ho", "Chaiyya Chaiyya – Dil Se", "Tujh Mein Rab Dikhta Hai – Rab Ne Bana Di Jodi",
  "Suraj Hua Maddham – K3G", "Mitwa – K3G", "Tum Hi Ho – Aashiqui 2", "Chahun Main Ya Naa – Aashiqui 2", "Abhi Mujh Mein Kahin – Agneepath",
  "Tere Liye – Veer-Zaara", "Main Yahaan Hoon – Veer-Zaara", "Zara Sa – Jannat", "Haan Tu Hain – Jannat", "Ajab Si – Om Shanti Om",
  "Main Agar Kahoon – Om Shanti Om", "Tum Se Hi – Jab We Met", "Mauja Hi Mauja – Jab We Met", "Yeh Ishq Hai – Jab We Met", "Kabira – Yeh Jawaani Hai Deewani",
  "Badtameez Dil – Yeh Jawaani Hai Deewani", "Ilahi – Yeh Jawaani Hai Deewani", "Agar Tum Saath Ho – Tamasha", "Matargashti – Tamasha", "Kun Faya Kun – Rockstar",
  "Nadaan Parindey – Rockstar", "Tum Ho – Rockstar", "Phir Le Aya Dil – Barfi!", "Saawali Si Raat – Barfi!", "Raabta – Agent Vinod",
  "Iktara – Wake Up Sid", "Love You Zindagi – Dear Zindagi", "Muskurane – CityLights", "Samjhawan – Humpty Sharma Ki Dulhania", "Mast Magan – 2 States",
  "Manwa Laage – Happy New Year", "Gerua – Dilwale", "Janam Janam – Dilwale", "Soch Na Sake – Airlift", "Channa Mereya – Ae Dil Hai Mushkil",
  "Kesariya – Brahmastra", "Apna Bana Le – Bhediya", "Ranjha – Shershaah", "Raataan Lambiyan – Shershaah", "Shayad – Love Aaj Kal",
  "Hawayein – Jab Harry Met Sejal", "Tera Ban Jaunga – Kabir Singh", "Bekhayali – Kabir Singh", "Kaise Hua – Kabir Singh", "Tujhe Kitna Chahne Lage – Kabir Singh",
  "Satranga – Animal", "Arjan Vailly – Animal", "Pehle Bhi Main – Animal", "Hua Main – Animal", "Heeriye – Jasleen Royal, Arijit Singh",
  "O Maahi – Dunki", "Chaleya – Jawan", "Zinda Banda – Jawan", "Jhoome Jo Pathaan – Pathaan", "Besharam Rang – Pathaan",
  "Ghungroo – War", "Jai Jai Shivshankar – War", "Kala Chashma – Baar Baar Dekho", "Kar Gayi Chull – Kapoor & Sons", "Nashe Si Chadh Gayi – Befikre",
  "The Breakup Song – Ae Dil Hai Mushkil", "London Thumakda – Queen", "Gallan Goodiyaan – Dil Dhadakne Do", "Balam Pichkari – Yeh Jawaani Hai Deewani", "Aankh Marey – Simmba",
  "Tattad Tattad – Goliyon Ki Raasleela Ram-Leela", "Malang – Dhoom 3", "Sheila Ki Jawani – Tees Maar Khan", "Munni Badnaam Hui – Dabangg", "Fevicol Se – Dabangg 2",
  "Swag Se Swagat – Tiger Zinda Hai", "Dilbar – Satyameva Jayate", "Aankh Lad Jaave – Loveyatri", "Param Sundari – Mimi", "What Jhumka? – Rocky Aur Rani Kii Prem Kahaani",
  "Bairan – Banjaare", "Gehra Hua – Dhurandhar", "Arz Kiya Hai – Anuv Jain", "Khat – Navjot Ahuja", "Sahiba – Aditya Rikhari",
  "Finding Her – Kushagra", "Mann Mera – Gajendra Verma", "Dooron Dooron – Paresh Pahuja", "Baarishein – Anuv Jain", "Husn – Anuv Jain",
  "Alag Aasmaan – Anuv Jain", "Gul – Anuv Jain", "Maan Meri Jaan – King", "Tu Aake Dekhle – King", "O Sajni Re – Laapataa Ladies",
  "Sajni – Laapataa Ladies", "Aaj Ki Raat – Stree 2", "Taras – Zaeden", "Kho Gaye Hum Kahan – Jasleen Royal, Prateek Kuhad",
];

const TAMIL_SONGS = [
  "Munbe Vaa – Sillunu Oru Kaadhal", "Vaseegara – Minnale", "Pachai Nirame – Alaipayuthey", "Snehidhane – Alaipayuthey", "New York Nagaram – Sillunu Oru Kaadhal",
  "Uyirin Uyire – Kaakha Kaakha", "Oru Maalai – Ghajini", "Suttrum Vizhi – Ghajini", "Anbil Avan – Vinnaithaandi Varuvaayaa", "Hosanna – Vinnaithaandi Varuvaayaa",
  "Omana Penne – Vinnaithaandi Varuvaayaa", "Aaromale – Vinnaithaandi Varuvaayaa", "Nenjukkul Peidhidum – Vaaranam Aayiram", "Mundhinam Parthene – Vaaranam Aayiram", "Ava Enna – Vaaranam Aayiram",
  "Anjala – Vaaranam Aayiram", "Oru Devathai – Vaamanan", "Kan Pesum Varthaigal – 7G Rainbow Colony", "Ninaithu Ninaithu – 7G Rainbow Colony", "Kadhal Valarthen – Manmadhan",
  "En Anbe – Sathyam", "Venmathiye – Minnale", "Azhagiya Theeye – Minnale", "Enna Solla Pogirai – Kandukondain Kandukondain", "Kannamoochi Yenada – Kandukondain Kandukondain",
  "Uyire Uyire – Bombay", "Kannalanae – Bombay", "Poongatrile – Uyire", "Kadhal Rojave – Roja", "Pudhu Vellai Mazhai – Roja",
  "Chinna Chinna Aasai – Roja", "Malargale Malargale – Love Birds", "Strawberry Kannae – Minsara Kanavu", "Vennilave Vennilave – Minsara Kanavu", "Anjali Anjali – Duet",
  "Ennavale Adi Ennavale – Kadhalan", "Urvasi Urvasi – Kadhalan", "Mustafa Mustafa – Kadhal Desam", "Thendral Vandhu – Avatharam", "Aaluma Doluma – Vedalam",
  "Vaathi Coming – Master", "Arabic Kuthu – Beast", "Hukum – Jailer", "Kaavaalaa – Jailer", "Manasilayo – Vettaiyan",
  "Pathala Pathala – Vikram", "Rolex Theme – Vikram", "Vikram Title Track – Vikram", "Naa Ready – Leo", "Badass – Leo",
  "Bloody Sweet – Leo", "Once Upon a Time – Vikram", "Marana Mass – Petta", "Ilamai Thirumbudhe – Petta", "Danga Maari Oodhari – Anegan",
  "Don'u Don'u Don'u – Maari", "Rowdy Baby – Maari 2", "Maari Thara Local – Maari", "Selfie Pulla – Kaththi", "Aathi – Kaththi",
  "Google Google – Thuppakki", "Antartica – Thuppakki", "Appadi Podu – Ghilli", "Kokkara Kokkarako – Ghilli", "Arjunar Villu – Ghilli",
  "Vaadi Vaadi – Sachein", "Kan Irandil – Uthamaputhiran", "Dandanakka – Romeo Juliet", "Jimikki Ponnu – Varisu", "Maruvaarthai – Enai Noki Paayum Thota",
  "Visiri – Enai Noki Paayum Thota", "Thalli Pogathey – Achcham Yenbadhu Madamaiyada", "Avalum Naanum – Athe Kangal", "Life of Ram – 96", "Kaathalae Kaathalae – 96",
  "The Life of Pazham – Thiruchitrambalam", "Megham Karukatha – Thiruchitrambalam", "Thenmozhi – Thiruchitrambalam", "Anbenum – Leo", "Katchi Sera – Sai Abhyankkar",
  "Aasa Kooda – Sai Abhyankkar", "Achacho – Aranmanai 4", "Water Packet – Raayan", "Adangaatha Asuran – Raayan", "Golden Sparrow – Nilavuku En Mel Ennadi Kobam",
  "Matta – The Greatest of All Time", "Whistle Podu – The Greatest of All Time", "Chikitu – Coolie", "Monica – Coolie", "Thalapathy Kacheri – Jana Nayagan",
  "Hey Minnale – Amaran", "Vennilavu Saaral – Amaran", "Kadharalz – Indian 2", "Chinnanjiru Nilave – Ponniyin Selvan 2", "Aga Naga – Ponniyin Selvan 2",
  "Ponni Nadhi – Ponniyin Selvan 1", "Ranjithame – Varisu",
];

const MALAYALAM_SONGS = [
  "Malare – Premam", "Aluva Puzha – Premam", "Pathivaayi Njan – Premam", "Nenjodu Cherthu – Yuvvh", "Aaradhike – Ambili",
  "Pavizha Mazha – Athiran", "Uyiril Thodum – Kumbalangi Nights", "Cherathukal – Kumbalangi Nights", "Theerame – Malik", "Darshana – Hridayam",
  "Onakka Munthiri – Hridayam", "Pottu Thotta Pournami – Hridayam", "Minnalkodi – Hridayam", "Nagumo – Hridayam", "Manasse Manasse – Hridayam",
  "Jeevamshamayi – Theevandi", "Neela Nilave – RDX", "Puthiyoru Pathayil – Varathan", "Mizhiyil Ninnum – Mayaanadhi", "Uyire – Minnal Murali",
  "Aaro Nenjil – Godha", "Thaniye – Guppy", "Thudakkam Mangalyam – Bangalore Days", "Ethetho Swapnamo – Ayalum Njanum Thammil", "Anuraga Vilochananayi – Neelathamara",
  "Kannondu Chollanu – Ennu Ninte Moideen", "Mukkathe Penne – Ennu Ninte Moideen", "Kaathirunnu – Ennu Ninte Moideen", "Vathilil – Ustad Hotel", "Appangal Embadum – Ustad Hotel",
  "Sreeragamo – Pavithram", "Harimuraleeravam – Aaram Thampuran", "Pramadavanam – His Highness Abdullah", "Gopike – Nandanam", "Enthe Innum Vanneela – Gramophone",
  "Karimizhi Kuruviye – Meesamadhavan", "Ente Ellam Ellam Alle – Meesamadhavan", "Oru Rathri Koodi – Summer in Bethlehem", "Ethrayo Janmamayi – Summer in Bethlehem", "Marannittumenthino – Randaam Bhaavam",
  "Illuminati – Aavesham", "Armadham – Aavesham", "Jaada – Aavesham", "Galatta – Aavesham", "Kuthanthram – Manjummel Boys",
  "Nebulakal – Manjummel Boys", "Kalapakkaara – King of Kotha", "Kotha Raja – King of Kotha", "Kannil Pettole – Thallumaala", "Ole Melody – Thallumaala",
  "Manavalan Thug – Thallumaala", "Naatu – Thallumaala", "Pala Palli – Kaduva", "Parudeesa – Bheeshma Parvam", "Roshomon – Solo",
  "Lajjavathiye – 4 the People", "Naran – Naran", "Chundari Penne – Charlie", "Pularikalo – Charlie", "Thumbi Penne – Bangalore Days",
  "Vaarthinkale – Kali", "Raave – Iyobinte Pusthakam", "Kudukku – Love Action Drama", "Kalakkatha – Ayyappanum Koshiyum", "Aalam Udayon – Ayyappanum Koshiyum",
  "Azhalinte Aazhangalil – Ayalum Njanum Thammil", "Kando Kando – Annayum Rasoolum", "Kaayalinarike – Annayum Rasoolum", "Poomuthole – Joseph", "Kiliye – ARM",
  "Angu Vaana Konilu – ARM", "Madhu Pakaroo – Varshangalkku Shesham", "Nyabagam – Varshangalkku Shesham", "Jeevithagaadhakale – Varshangalkku Shesham", "Periyone – Aadujeevitham",
  "Hope Song – Aadujeevitham", "Thani Lokah Murakkaari – Lokah", "Vaazha – Vaazha", "Minnalvala – Vaazha", "Kanne Uyirin – Sookshmadarshini",
  "Kando Njan – Premalu", "Welcome to Hyderabad – Premalu", "Mini Maharani – Premalu", "En Rojaa Neeye – Kushi Malayalam", "Aadharanjali – Romancham",
  "Athmave Poo – Romancham", "Sthuthi – Romancham", "Kannil Kannil – Sita Ramam Malayalam", "Aaradhya – Kushi Malayalam", "Parayuvaan – Ishq",
  "Thane Mizhikal – Guppy", "Oru Kari Mukilinu – Charlie", "Aattuthottil – Athiran",
];

const TELUGU_SONGS = [
  "Inkem Inkem Inkem Kaavaale – Geetha Govindam", "Samajavaragamana – Ala Vaikunthapurramuloo", "Butta Bomma – Ala Vaikunthapurramuloo", "Ramuloo Ramulaa – Ala Vaikunthapurramuloo", "Vachindamma – Geetha Govindam",
  "Yenti Yenti – Geetha Govindam", "Inthandham – Sita Ramam", "Oh Sita Hey Rama – Sita Ramam", "Kaanunna Kalyanam – Sita Ramam", "Priyathama Priyathama – Majili",
  "Ye Chota Nuvvunna – Saaho", "Adiga Adiga – Ninnu Kori", "Evare – Premam", "Nuvvunte Naa Jathaga – I", "Manohari – Baahubali",
  "Dheevara – Baahubali", "Pacha Bottasi – Baahubali", "Sivuni Aana – Baahubali", "Hamsa Naava – Baahubali 2", "Saahore Baahubali – Baahubali 2",
  "Naatu Naatu – RRR", "Janani – RRR", "Dosti – RRR", "Komuram Bheemudo – RRR", "Nuvvu Nuvvu – Khadgam",
  "Chilipiga – Orange", "Oka Laila Kosam – Oka Laila Kosam", "Hello Rammante – Orange", "Rooba Rooba – Orange", "Vellipomaakey – Saahasam Swaasaga Saagipo",
  "Thanu Nenu – Saahasam Swaasaga Saagipo", "Inthalo Ennenni Vinthalo – Sita Ramam", "Nee Prashnalu – Kotha Bangaru Lokam", "Kalusukovalani – Kalusukovalani", "Nammaka Thappani – Bommarillu",
  "Appudo Ippudo – Bommarillu", "Bommanu Geesthey – Bommarillu", "Nuvvosthanante – Varsham", "Mellaga Karagani – Varsham", "Nuvve Nuvve – Nuvve Nuvve",
  "Oo Antava – Pushpa", "Srivalli – Pushpa", "Saami Saami – Pushpa", "Daakko Daakko Meka – Pushpa", "Kissik – Pushpa 2",
  "Sooseki – Pushpa 2", "Peelings – Pushpa 2", "Pushpa Pushpa – Pushpa 2", "Mind Block – Sarileru Neekevvaru", "Saranga Dariya – Love Story",
  "Ay Pilla – Love Story", "Rang De – Rang De", "Seeti Maar – DJ", "Gudilo Badilo Madilo – DJ", "Ringa Ringa – Arya 2",
  "My Love Is Gone – Arya 2", "Mr. Perfect – Arya", "Feel My Love – Arya", "Pilla Nuvvu Leni Jeevitham – Pilla Nuvvu Leni Jeevitham", "Top Lesi Poddi – Iddarammayilatho",
  "Time To Party – Kanchana", "Cinema Choopistha Mava – Race Gurram", "Down Down Duppa – Race Gurram", "Pakka Local – Janatha Garage", "Rock On Bro – Janatha Garage",
  "Blockbuster – Sarrainodu", "Private Party – Sarrainodu", "Kurchi Madathapetti – Guntur Kaaram", "Dum Masala – Guntur Kaaram", "Kalaavathi – Sarkaru Vaari Paata",
  "Ma Ma Mahesha – Sarkaru Vaari Paata", "Koka Koka – Karthikeya 2", "Bullettu Bandi – Mohana Bhogaraju", "O Rendu Prema Meghaalila – Baby", "Deva Deva – Brahmastra Telugu",
  "Kesariya – Brahmastra Telugu", "Nijame Ne Chebutunna – Ooru Peru Bhairavakona", "Chuttamalle – Devara", "Fear Song – Devara", "Ayudha Pooja – Devara",
  "Daavudi – Devara", "Suttamla Soosi – Gangs of Godavari", "Mastaaru Mastaaru – Sir", "Banjara – Sir", "Vellake – Sita Ramam",
  "Oh My Baby – Guntur Kaaram", "Gaaju Bomma – Hi Nanna", "Samayama – Hi Nanna", "Ammaadi – Hi Nanna", "Adigaa – Hi Nanna",
  "Naa Madhi – Thiru", "Kushi Title Song – Kushi", "Aradhya – Kushi", "Naa Ready – Leo Telugu", "Monica – Coolie Telugu",
  "Chikiri Chikiri – Peddi", "Godari Gattu – Sankranthiki Vasthunam", "Bairan – Banjaare",
];

const KANNADA_SONGS = [
  "Anisuthide – Mungaru Male", "Onde Ondu Saari – Mungaru Male", "Kunidu Kunidu Baare – Mungaru Male", "Ivanu Geleyanalla – Mungaru Male", "Ninnindale – Milana",
  "Male Ninthu Hoda Mele – Milana", "Minchagi Neenu Baralu – Gaalipata", "Aakasha Ishte – Gaalipata", "Baanali Badalago – Simple Agi Ondh Love Story", "Neeralli Sanna – Hudugaru",
  "Jothe Jotheyali – Geetha", "Naguva Nayana – Pallavi Anu Pallavi", "Ee Sundara Beladingala – Amruthavarshini", "Hrudayave Bayaside – Krishnan Love Story", "Bombe Helutaite – Raajakumara",
  "Yaare Koogadali – Sampathige Savaal", "Nagu Endide – Pallavi Anu Pallavi", "Hosa Gaana Bajaana – Nanna Preethiya Hudugi", "Nooru Janmaku – America America", "Yello Maleyagide – Yajamana",
  "Ondu Malebillu – Chakravarthy", "Neenendare Nannolage – James", "Belageddu – Kirik Party", "Thirboki Jeevana – Kirik Party", "Katheyondu Shuruvagide – Kirik Party",
  "Last Bench Party – Kirik Party", "Dwapara – Krishnam Pranaya Sakhi", "Singara Siriye – Kantara", "Karabuu – Pogaru", "Salaga – Salaga",
  "Tagaru Banthu Tagaru – Tagaru", "Dhoom Dhaam – Roberrt", "Bangaara – Gaalipata 2", "Chuttu Chuttu – Raambo 2", "Shaane Top Agavle – Raambo 2",
  "Basanni – Yajamana", "Open the Bottle – Kotigobba 2", "Pataki Poriyo – Kotigobba 3", "Gombe Gombe – Raajakumara", "Appu Dance – Jackie",
  "Kariya I Love You – Kariya", "Karagida Baaninalli – Suryavamsha", "Huttidare Kannada – Aakasmika", "Garbadhi – KGF", "Salaam Rocky Bhai – KGF",
  "Toofan – KGF 2", "Mehabooba – KGF 2", "Sulthana – KGF 2", "Gagana Nee – KGF 2", "Varaha Roopam – Kantara",
  "Karma Song – Kantara", "Ra Ra Rakkamma – Vikrant Rona", "Lullaby – Vikrant Rona", "Hey Fakira – Vikrant Rona", "Sojugada Sooju Mallige – GGVV",
  "Badava Rascal Title Song – Badava Rascal", "Ninnanu Nodida – Love Mocktail", "Adaviye – Dia", "Soul of Dia – Dia", "Sanchariyagu Nee – Dia",
  "Marali Manasaagide – Gentleman", "Neene Modalu Neene Kone – Love Mocktail", "Usire Usire – Hebbuli", "Jagave Neenu Gelathiye – Love Mocktail 2", "Aagide Aagide – Love Mocktail",
  "Kaanada Kadalige – Gaalipata", "Hey Who Are You – Avane Srimannarayana", "Kavaludaari Theme – Kavaludaari", "Nee Amrithadhare – Amrithadhare", "Yeno Onthara – Hudugru",
  "Neenu Iruvaga – Bhajarangi", "Ondu Sari – Mungaru Male 2", "Kannalle – Mungaru Male 2", "Sariyaagi – Mungaru Male", "Nanna Cheluve – Premaloka",
  "Preethse Preethse – Excuse Me", "Anuraagava – Mussanje Maatu", "Nee Sanihake Bandare – Maleyali Jotheyali", "Kanaso Idu – Shishira", "Nee Sigovaregu – Bhajarangi 2",
  "Ninna Gungalli – Love Mocktail 2", "Yaarivanu – Sita Ramam Kannada", "Ninnane Ninnane – Hudugaata", "Kanasalu Neene – Bayalu Daari", "Preethiya Hesare – Excuse Me",
];

const INTERNATIONAL_SONGS = [
  "Blinding Lights – The Weeknd", "Starboy – The Weeknd", "Save Your Tears – The Weeknd", "Die With A Smile – Lady Gaga, Bruno Mars", "APT. – ROSÉ, Bruno Mars",
  "Shape of You – Ed Sheeran", "Perfect – Ed Sheeran", "Thinking Out Loud – Ed Sheeran", "Photograph – Ed Sheeran", "Love Yourself – Justin Bieber",
  "Sorry – Justin Bieber", "Baby – Justin Bieber", "Beauty and a Beat – Justin Bieber", "Stay – The Kid LAROI, Justin Bieber", "Flowers – Miley Cyrus",
  "Wrecking Ball – Miley Cyrus", "Someone Like You – Adele", "Rolling in the Deep – Adele", "Set Fire to the Rain – Adele", "Hello – Adele",
  "The Night We Met – Lord Huron", "Another Love – Tom Odell", "Let Her Go – Passenger", "Memories – Maroon 5", "Sugar – Maroon 5",
  "Payphone – Maroon 5", "Animals – Maroon 5", "Counting Stars – OneRepublic", "Apologize – OneRepublic", "Demons – Imagine Dragons",
  "Believer – Imagine Dragons", "Radioactive – Imagine Dragons", "Thunder – Imagine Dragons", "Viva La Vida – Coldplay", "Paradise – Coldplay",
  "A Sky Full of Stars – Coldplay", "Yellow – Coldplay", "Fix You – Coldplay", "End of Beginning – Djo", "The Fate of Ophelia – Taylor Swift",
  "Babydoll – Dominic Fike", "back to friends – sombr", "SWIM – BTS", "Man I Need – Olivia Dean", "Iris – Goo Goo Dolls",
  "Birds of a Feather – Billie Eilish", "Lovely – Billie Eilish, Khalid", "Happier Than Ever – Billie Eilish", "Golden – KPop Demon Hunters", "DtMF – Bad Bunny",
  "Dynamite – BTS", "Butter – BTS", "Spring Day – BTS", "Boy With Luv – BTS", "Fake Love – BTS",
  "Blood Sweat & Tears – BTS", "Seven – Jung Kook", "Standing Next to You – Jung Kook", "Who – Jimin", "How You Like That – BLACKPINK",
  "Kill This Love – BLACKPINK", "DDU-DU DDU-DU – BLACKPINK", "Pink Venom – BLACKPINK", "Super Shy – NewJeans", "Ditto – NewJeans",
  "Hype Boy – NewJeans", "JUMP – BLACKPINK", "Sparkle – RADWIMPS", "Nandemonaiya – RADWIMPS", "Zenzenzense – RADWIMPS",
  "Lemon – Kenshi Yonezu", "Idol – YOASOBI", "Racing Into The Night – YOASOBI", "Gurenge – LiSA", "Suzume – RADWIMPS",
  "First Love – Hikaru Utada", "Blue Bird – Ikimono-gakari", "Despacito – Luis Fonsi, Daddy Yankee", "Bailando – Enrique Iglesias", "Taki Taki – DJ Snake",
  "Mi Gente – J Balvin, Willy William", "DÁKITI – Bad Bunny, Jhayco", "Tití Me Preguntó – Bad Bunny", "Provenza – KAROL G", "Bzrp Music Sessions, Vol. 53 – Shakira, Bizarrap",
  "La Bachata – Manuel Turizo", "Waka Waka – Shakira", "Alors on danse – Stromae", "Dernière danse – Indila", "Papaoutai – Stromae",
  "Je te laisserai des mots – Patrick Watson", "Bella Ciao – Italian", "Sarà perché ti amo – Ricchi e Poveri", "Dragostea Din Tei – O-Zone", "Habibi Ya Nour El Ain – Amr Diab",
  "Calm Down – Rema, Selena Gomez", "Jerusalema – Master KG, Nomcebo Zikode",
];

const SONG_PAIRS: Record<SongLanguageId, Array<[Omit<ThisOrThatOption, "gradient">, Omit<ThisOrThatOption, "gradient">]>> = {
  hindi: buildSongPairs("hs", HINDI_SONGS),
  english: buildSongPairs("es", INTERNATIONAL_SONGS),
  malayalam: buildSongPairs("ms", MALAYALAM_SONGS),
  tamil: buildSongPairs("ts", TAMIL_SONGS),
  telugu: buildSongPairs("tes", TELUGU_SONGS),
  kannada: buildSongPairs("ks", KANNADA_SONGS),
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
