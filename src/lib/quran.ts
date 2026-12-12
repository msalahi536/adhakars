import { cachedJson } from "./recite/offline";
import { QURAN_API } from "@/lib/qf-base";
import { MP3_RECITERS } from "./mp3quran-reciters";
import { OWNER_RECITERS } from "./owner-reciters";
import { localReciterPhoto } from "@/lib/reciter-photos";
// Quran content from the public Quran.com API (v4). Fetched in the browser
// and cached in memory per session.
const API = QURAN_API;

export type Chapter = {
  id: number;
  name_simple: string;
  name_arabic: string;
  verses_count: number;
  revelation_place: string;
  bismillah_pre: boolean;
  translated_name: { name: string };
};

export type Word = { position: number; text: string; isEnd: boolean; tj?: string; /** KFGQPC Uthmanic Hafs encoding (`text_qpc_hafs`), what the UthmanicHafs font is drawn for */ qpc?: string };
export type Verse = {
  key: string;
  number: number;
  words: Word[];
  translation: string;
  transliteration: string;
  /** Page of the standard 604-page Madani mushaf. */
  page?: number;
};
export type Timing = { key: string; from: number; to: number; segments: [number, number, number][] };
export type ChapterAudio = { url: string; timings: Timing[] };

// Every recitation Quran.com serves. sync: word = word-by-word timings,
// verse = verse timings only, none = audio only. group: 1 Hafs,
// 2 Haramain Taraweeh, 3 Non-Hafs, 4 with translation.
export type Reciter = {
  id: number; name: string; sync: "word" | "verse" | "none"; group: 1 | 2 | 3 | 4;
  /** mp3quran.net extras: surah folder, verse-timing read id, available surahs. */
  server?: string; read?: number; surahs?: string;
  /** Owner-supplied recordings: surah number -> hosted audio url. */
  files?: Record<number, string>;
};
const QURAN_COM_RECITERS: Reciter[] = [
  { id: 1, name: "AbdulBaset AbdulSamad (Mujawwad)", sync: "word", group: 1 },
  { id: 2, name: "AbdulBaset AbdulSamad (Murattal)", sync: "word", group: 1 },
  { id: 3, name: "Abdur-Rahman as-Sudais", sync: "word", group: 1 },
  { id: 4, name: "Abu Bakr al-Shatri", sync: "word", group: 1 },
  { id: 12, name: "Al-Husary (Teaching)", sync: "word", group: 1 },
  { id: 168, name: "Al-Minshawi (Kids repeat)", sync: "word", group: 1 },
  { id: 8, name: "Al-Minshawi (Mujawwad)", sync: "word", group: 1 },
  { id: 9, name: "Al-Minshawi (Murattal)", sync: "word", group: 1 },
  { id: 172, name: "Hadi Toure", sync: "word", group: 1 },
  { id: 5, name: "Hani ar-Rifai", sync: "word", group: 1 },
  { id: 170, name: "Khalid al-Jalil", sync: "word", group: 1 },
  { id: 161, name: "Khalifa al-Tunaiji", sync: "word", group: 1 },
  { id: 6, name: "Mahmoud Khalil al-Husary", sync: "word", group: 1 },
  { id: 7, name: "Mishary Rashid Alafasy", sync: "word", group: 1 },
  { id: 10, name: "Sa'ud ash-Shuraim", sync: "word", group: 1 },
  { id: 174, name: "Yasser ad-Dossari", sync: "word", group: 1 },
  { id: 158, name: "Abdullah Ali Jabir", sync: "verse", group: 1 },
  { id: 162, name: "Abdullah Awad al-Juhani", sync: "verse", group: 1 },
  { id: 163, name: "Abdullah Basfar", sync: "verse", group: 1 },
  { id: 124, name: "Abdullah Matroud", sync: "verse", group: 1 },
  { id: 11, name: "AbdulMuhsin al-Qasim", sync: "verse", group: 1 },
  { id: 126, name: "Ahmad Nauina", sync: "verse", group: 1 },
  { id: 19, name: "Ahmed ibn Ali al-Ajmy", sync: "verse", group: 1 },
  { id: 127, name: "Akram Al-Alaqmi", sync: "verse", group: 1 },
  { id: 128, name: "Ali Hajjaj Alsouasi", sync: "verse", group: 1 },
  { id: 44, name: "Aziz Alili", sync: "verse", group: 1 },
  { id: 160, name: "Bandar Baleela", sync: "verse", group: 1 },
  { id: 14, name: "Fares Abbad", sync: "verse", group: 1 },
  { id: 159, name: "Maher al-Muaiqly", sync: "verse", group: 1 },
  { id: 129, name: "Mahmood Ali Al-Bana", sync: "verse", group: 1 },
  { id: 122, name: "Mahmoud Khaleel Al-Husary", sync: "verse", group: 1 },
  { id: 95, name: "Mishari al-`Afasy - Taraweeh 1430", sync: "verse", group: 1 },
  { id: 91, name: "Mohammad Al-Tablawi", sync: "verse", group: 1 },
  { id: 88, name: "Mostafa Ismaeel", sync: "verse", group: 1 },
  { id: 169, name: "Muhammad Jibreel", sync: "verse", group: 1 },
  { id: 104, name: "Nasser Al Qatami", sync: "verse", group: 1 },
  { id: 13, name: "Saad al-Ghamdi", sync: "verse", group: 1 },
  { id: 17, name: "Sahl Yasin", sync: "verse", group: 1 },
  { id: 43, name: "Salah al-Budair", sync: "verse", group: 1 },
  { id: 18, name: "Salah Bukhatir", sync: "verse", group: 1 },
  { id: 66, name: "Abdullah Basfar with Ibrahim Walk [Saheeh Intl Translation]", sync: "verse", group: 4 },
  { id: 58, name: "Mishari ibn Rashid al-`Afasy with Ibrahim Walk [Saheeh Intl Translation]", sync: "verse", group: 4 },
  { id: 136, name: "Abdallah Abdal", sync: "none", group: 1 },
  { id: 108, name: "Abdul-Mun'im Abdul-Mubdi'", sync: "none", group: 1 },
  { id: 21, name: "AbdulAzeez al-Ahmad", sync: "none", group: 1 },
  { id: 15, name: "AbdulBari ath-Thubaity", sync: "none", group: 1 },
  { id: 106, name: "AbdulKareem Al Hazmi", sync: "none", group: 1 },
  { id: 69, name: "Abdullah Ali Jabir", sync: "none", group: 1 },
  { id: 24, name: "Abdullah Ali Jabir [Taraweeh]", sync: "none", group: 1 },
  { id: 72, name: "Abdullah Khayat", sync: "none", group: 1 },
  { id: 125, name: "AbdulWadood Haneef", sync: "none", group: 1 },
  { id: 40, name: "AbdulWadud Haneef", sync: "none", group: 1 },
  { id: 109, name: "Abdur-Rashid Sufi", sync: "none", group: 1 },
  { id: 68, name: "Abdur-Razaq bin Abtan al-Dulaimi [Mujawwad]", sync: "none", group: 1 },
  { id: 115, name: "Abu Bakr al-Shatri [Taraweeh]", sync: "none", group: 1 },
  { id: 81, name: "Adel Kalbani", sync: "none", group: 1 },
  { id: 138, name: "Adel Kalbani", sync: "none", group: 1 },
  { id: 55, name: "Al-Hussayni Al-'Azazy (with Children)", sync: "none", group: 1 },
  { id: 167, name: "Ali Abdur-Rahman al-Huthaify", sync: "none", group: 1 },
  { id: 135, name: "Asim Abdul Aleem", sync: "none", group: 1 },
  { id: 117, name: "Bandar Baleela", sync: "none", group: 1 },
  { id: 74, name: "Dr. Shawqy Hamed [Murattal]", sync: "none", group: 1 },
  { id: 134, name: "Fatih Seferagic", sync: "none", group: 1 },
  { id: 64, name: "Hamad Sinan", sync: "none", group: 1 },
  { id: 85, name: "Hatem Farid", sync: "none", group: 1 },
  { id: 139, name: "Hatem Farid - Taraweeh 1430", sync: "none", group: 1 },
  { id: 87, name: "Hatem Farid - Taraweeh 1431", sync: "none", group: 1 },
  { id: 86, name: "Hatem Farid - Taraweeh 1432", sync: "none", group: 1 },
  { id: 96, name: "Hatem Farid - Taraweeh 1433", sync: "none", group: 1 },
  { id: 140, name: "Hatem Farid - Taraweeh 1434", sync: "none", group: 1 },
  { id: 103, name: "Ibrahim Al Akhdar", sync: "none", group: 1 },
  { id: 116, name: "Idrees Akbar", sync: "none", group: 1 },
  { id: 93, name: "Imad Zuhair Hafez", sync: "none", group: 1 },
  { id: 166, name: "Khalid al-Qahtani", sync: "none", group: 1 },
  { id: 65, name: "Maher al-Muaiqly", sync: "none", group: 1 },
  { id: 52, name: "Maher al-Muaiqly [1422-1423]", sync: "none", group: 1 },
  { id: 141, name: "Mahmoud Khaleel Al-Husary (Muallam)", sync: "none", group: 1 },
  { id: 142, name: "Mahmoud Khaleel Al-Husary (with Children)", sync: "none", group: 1 },
  { id: 118, name: "Masjid Quba Taraweeh 1434", sync: "none", group: 1 },
  { id: 92, name: "Mohammad Ismaeel Al-Muqaddim", sync: "none", group: 1 },
  { id: 70, name: "Muhammad Abdul-Kareem", sync: "none", group: 1 },
  { id: 26, name: "Muhammad al-Mehysni", sync: "none", group: 1 },
  { id: 121, name: "Muhammad al-Mehysni - Taraweeh 1435", sync: "none", group: 1 },
  { id: 22, name: "Muhammad Ayyoob", sync: "none", group: 1 },
  { id: 107, name: "Muhammad Ayyoob [Taraweeh]", sync: "none", group: 1 },
  { id: 79, name: "Muhammad Hassan", sync: "none", group: 1 },
  { id: 90, name: "Muhammad Sulaiman Patel", sync: "none", group: 1 },
  { id: 71, name: "Mustafa al-`Azawi", sync: "none", group: 1 },
  { id: 165, name: "Nabil ar-Rifai", sync: "none", group: 1 },
  { id: 156, name: "Sa`ud ash-Shuraym [older recitation]", sync: "none", group: 1 },
  { id: 61, name: "Sadaqat `Ali", sync: "none", group: 1 },
  { id: 80, name: "Salah Al-Hashim", sync: "none", group: 1 },
  { id: 20, name: "Sudais and Shuraym", sync: "none", group: 1 },
  { id: 157, name: "Sudais and Shuraym [older recitation]", sync: "none", group: 1 },
  { id: 23, name: "Tawfeeq ibn Sa`id as-Sawa'igh", sync: "none", group: 1 },
  { id: 130, name: "Wadee Hammadi Al Yamani", sync: "none", group: 1 },
  { id: 25, name: "Madinah Taraweeh 1419", sync: "none", group: 2 },
  { id: 46, name: "Madinah Taraweeh 1423", sync: "none", group: 2 },
  { id: 30, name: "Madinah Taraweeh 1426", sync: "none", group: 2 },
  { id: 33, name: "Madinah Taraweeh 1427", sync: "none", group: 2 },
  { id: 73, name: "Madinah Taraweeh 1428", sync: "none", group: 2 },
  { id: 99, name: "Madinah Taraweeh 1429", sync: "none", group: 2 },
  { id: 100, name: "Madinah Taraweeh 1430", sync: "none", group: 2 },
  { id: 84, name: "Madinah Taraweeh 1431", sync: "none", group: 2 },
  { id: 101, name: "Madinah Taraweeh 1432", sync: "none", group: 2 },
  { id: 102, name: "Madinah Taraweeh 1433", sync: "none", group: 2 },
  { id: 143, name: "Madinah Taraweeh 1434", sync: "none", group: 2 },
  { id: 123, name: "Madinah Taraweeh 1435", sync: "none", group: 2 },
  { id: 144, name: "Madinah Taraweeh 1436", sync: "none", group: 2 },
  { id: 145, name: "Madinah Taraweeh 1437", sync: "none", group: 2 },
  { id: 146, name: "Madinah Taraweeh 1439", sync: "none", group: 2 },
  { id: 147, name: "Madinah Taraweeh 1440", sync: "none", group: 2 },
  { id: 148, name: "Madinah Taraweeh 1441", sync: "none", group: 2 },
  { id: 149, name: "Madinah Taraweeh 1442", sync: "none", group: 2 },
  { id: 63, name: "Makkah Taraweeh 1424", sync: "none", group: 2 },
  { id: 45, name: "Makkah Taraweeh 1425", sync: "none", group: 2 },
  { id: 29, name: "Makkah Taraweeh 1426", sync: "none", group: 2 },
  { id: 34, name: "Makkah Taraweeh 1427", sync: "none", group: 2 },
  { id: 59, name: "Makkah Taraweeh 1428", sync: "none", group: 2 },
  { id: 77, name: "Makkah Taraweeh 1429", sync: "none", group: 2 },
  { id: 82, name: "Makkah Taraweeh 1430", sync: "none", group: 2 },
  { id: 83, name: "Makkah Taraweeh 1431", sync: "none", group: 2 },
  { id: 94, name: "Makkah Taraweeh 1432", sync: "none", group: 2 },
  { id: 98, name: "Makkah Taraweeh 1433", sync: "none", group: 2 },
  { id: 120, name: "Makkah Taraweeh 1434", sync: "none", group: 2 },
  { id: 131, name: "Makkah Taraweeh 1435", sync: "none", group: 2 },
  { id: 132, name: "Makkah Taraweeh 1436", sync: "none", group: 2 },
  { id: 133, name: "Makkah Taraweeh 1437", sync: "none", group: 2 },
  { id: 150, name: "Makkah Taraweeh 1438", sync: "none", group: 2 },
  { id: 151, name: "Makkah Taraweeh 1439", sync: "none", group: 2 },
  { id: 152, name: "Makkah Taraweeh 1440", sync: "none", group: 2 },
  { id: 153, name: "Makkah Taraweeh 1441", sync: "none", group: 2 },
  { id: 154, name: "Makkah Taraweeh 1442", sync: "none", group: 2 },
  { id: 54, name: "AbdulBaset AbdulSamad [Warsh]", sync: "none", group: 3 },
  { id: 110, name: "Abdur-Rashid Sufi [Abi al-Haarith an al-Kasaa'ee]", sync: "none", group: 3 },
  { id: 111, name: "Abdur-Rashid Sufi [ad-Doori an Abi Amr]", sync: "none", group: 3 },
  { id: 62, name: "Abdur-Rashid Sufi [Khalaf]", sync: "none", group: 3 },
  { id: 112, name: "Abdur-Rashid Sufi [Shu'bah an Asim]", sync: "none", group: 3 },
  { id: 137, name: "Abdur-Rashid Sufi [Soosi, 2020]", sync: "none", group: 3 },
  { id: 60, name: "Abdur-Rashid Sufi [Soosi]", sync: "none", group: 3 },
  { id: 114, name: "Ali al-Huthaify [Qaloon]", sync: "none", group: 3 },
  { id: 78, name: "Mahmoud Khalil Al-Husary [Doori]", sync: "none", group: 3 },
  { id: 155, name: "Noreen Siddiq [ad-Doori an Abi Amr]", sync: "none", group: 3 },
  { id: 57, name: "AbdulBaset AbdulSamad with Ibrahim Walk [Saheeh Intl Translation]", sync: "none", group: 4 },
  { id: 47, name: "AbdulBaset AbdulSamad with Naeem Sultan [Pickthall Translation]", sync: "none", group: 4 },
  { id: 39, name: "Muhammad Ayyub with Mikaal Waters [Muhsin Khan Translation]", sync: "none", group: 4 },
  { id: 42, name: "Shakir Qasami with Aslam Athar [Pickthall Translation]", sync: "none", group: 4 },
  { id: 67, name: "Sudais and Shuraym [Urdu Translation]", sync: "none", group: 4 },
  { id: 36, name: "Sudais and Shuraym with Aslam Athar [Pickthall Translation]", sync: "none", group: 4 },
  { id: 48, name: "Sudais and Shuraym with Naeem Sultan [Pickthall Translation]", sync: "none", group: 4 },
];
/** Quran.com first; mp3quran.net only adds reciters Quran.com doesn't have. */
export const RECITERS: Reciter[] = [...QURAN_COM_RECITERS, ...MP3_RECITERS, ...OWNER_RECITERS];

export const RECITER_GROUPS: { label: string; match: (r: Reciter) => boolean }[] = [
  { label: "Word-by-word highlighting", match: (r) => r.group === 1 && r.sync === "word" },
  { label: "Verse-by-verse highlighting", match: (r) => r.group === 1 && r.sync === "verse" },
  { label: "Audio only", match: (r) => r.group === 1 && r.sync === "none" },
  { label: "Haramain Taraweeh", match: (r) => r.group === 2 },
  { label: "Other qira'at (non-Hafs)", match: (r) => r.group === 3 },
  { label: "With English translation", match: (r) => r.group === 4 },
];

const cache = new Map<string, Promise<unknown>>();
function get<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    const p = fetch(API + path).then((r) => {
      if (!r.ok) throw new Error("Quran request failed");
      return r.json();
    });
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return cache.get(path) as Promise<T>;
}

export const stripTags = (s: string) => s.replace(/<sup[^>]*>.*?<\/sup>/g, "").replace(/<[^>]+>/g, "").trim();

export function spacedTransliteration(words: { char_type_name: string; transliteration?: { text?: string | null } }[]) {
  return words.filter(w => w.char_type_name !== "end").map(w => w.transliteration?.text?.trim()).filter(Boolean).join(" ");
}

export async function getChapters(): Promise<Chapter[]> {
  // Kept on the device so the surah list (and "Go to") works offline.
  return (await cachedJson<{ chapters: Chapter[] }>(API + "/chapters?language=en")).chapters;
}

export async function getVerses(chapter: number): Promise<Verse[]> {
  type Raw = { verse_key: string; verse_number: number; page_number?: number; words: { position: number; text_uthmani: string; text_qpc_hafs?: string; text_uthmani_tajweed?: string; char_type_name: string; transliteration?: { text?: string | null } }[]; translations: { text: string }[] };
  const raw: Raw[] = [];
  let page = 1;
  for (;;) {
    const res = await get<{ verses: Raw[]; pagination: { next_page: number | null } }>(
      `/verses/by_chapter/${chapter}?language=en&words=true&word_fields=text_uthmani,text_qpc_hafs,text_uthmani_tajweed&translations=20&fields=page_number&per_page=50&page=${page}`,
    );
    raw.push(...res.verses);
    if (!res.pagination.next_page) break;
    page = res.pagination.next_page;
  }
  const translit = await get<{ translations: { text: string }[] }>(`/quran/translations/57?chapter_number=${chapter}`)
    .then((r) => r.translations).catch(() => []);
  return raw.map((v, i) => ({
    key: v.verse_key,
    number: v.verse_number,
    words: v.words.map((w) => ({ position: w.position, text: w.text_uthmani, qpc: w.text_qpc_hafs, isEnd: w.char_type_name === "end", tj: w.text_uthmani_tajweed })),
    translation: stripTags(v.translations[0]?.text ?? ""),
    transliteration: spacedTransliteration(v.words) || stripTags(translit[i]?.text ?? ""),
    page: v.page_number,
  }));
}

export async function getChapterAudio(reciter: number, chapter: number): Promise<ChapterAudio> {
  const extra = RECITERS.find((r) => r.id === reciter && (r.server || r.files));
  if (extra) return getMp3QuranAudio(extra, chapter);
  type Raw = { audio_file: { audio_url: string; timestamps: { verse_key: string; timestamp_from: number; timestamp_to: number; segments: number[][] }[] } };
  const r = await get<Raw>(`/chapter_recitations/${reciter}/${chapter}?segments=true`);
  return {
    url: r.audio_file.audio_url,
    timings: r.audio_file.timestamps.map((t) => ({
      key: t.verse_key,
      from: t.timestamp_from,
      to: t.timestamp_to,
      segments: (t.segments ?? []).filter((s) => s.length >= 3).map((s) => [s[0], s[1], s[2]] as [number, number, number]),
    })),
  };
}

export function reciterHasSurah(r: Reciter, chapter: number): boolean {
  return !r.surahs || r.surahs.split(",").includes(String(chapter));
}

async function getMp3QuranAudio(r: Reciter, chapter: number): Promise<ChapterAudio> {
  if (!reciterHasSurah(r, chapter)) throw new Error("This reciter hasn't recorded this surah");
  const url = r.files ? r.files[chapter] : `${r.server}${String(chapter).padStart(3, "0")}.mp3`;
  if (!r.read) return { url, timings: [] };
  const key = `mp3q:${r.read}:${chapter}`;
  if (!cache.has(key)) {
    const p = fetch(`https://www.mp3quran.net/api/v3/ayat_timing?surah=${chapter}&read=${r.read}`)
      .then((res) => (res.ok ? res.json() : []));
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  const raw = (await (cache.get(key) as Promise<{ ayah: number; start_time: number; end_time: number }[]>).catch(() => [])) ?? [];
  const timings = (Array.isArray(raw) ? raw : [])
    .filter((t) => t.ayah > 0 && t.end_time > t.start_time)
    .map((t) => ({ key: `${chapter}:${t.ayah}`, from: t.start_time, to: t.end_time, segments: [] }));
  return { url, timings };
}

/** Which verse and word are being recited at `ms` into the chapter audio. */
export function locate(timings: Timing[], ms: number): { key: string | null; word: number | null } {
  const t = timings.find((x) => ms >= x.from && ms < x.to);
  if (!t) return { key: null, word: null };
  const seg = t.segments.find((s) => ms >= s[1] && ms < s[2]);
  return { key: t.key, word: seg ? seg[0] : null };
}

// Quran.com only publishes portraits for these reciters; others show initials.
const PHOTO_BASE = "https://static.qurancdn.com/images/reciters/";
const PHOTOS: [RegExp, string][] = [
  [/mishar|afasy/i, "6/mishary-rashid-alafasy-profile.jpeg"],
  [/abdul ?bas|abdelbas/i, "1/abdelbasset-profile.jpeg"],
  [/sudais|sodais/i, "2/abdul-rahman-al-sudais-profile.jpeg"],
  [/shatri/i, "3/abu-bakr-al-shatri-pofile.jpeg"],
  [/hani ar-rifai/i, "4/hani-ar-rifai-profile.jpeg"],
  [/husar/i, "5/mahmoud-khalil-al-hussary-profile.png"],
  [/minshawi/i, "7/mohamed-siddiq-el-minshawi-profile.jpeg"],
  [/shuraim|shuraym/i, "8/saoud-shuraim-profile.jpeg"],
  [/tunaiji/i, "11/khalifa-al-tunaiji-profile.jpeg"],
];
export function reciterPhoto(r: Reciter): string | null {
  if (r.group === 2) return null;
  const local = localReciterPhoto(r.name);
  if (local) return local;
  if (/&| and | with /i.test(r.name)) return null;
  const hit = PHOTOS.find(([re]) => re.test(r.name));
  return hit ? PHOTO_BASE + hit[1] : null;
}
// Reciters with a portrait come first everywhere; stable sort keeps the original order otherwise.
// Owner-supplied reciters are pinned just below the usual picks so they stay near the top of every list.
export const PINNED_RECITERS = new Set(OWNER_RECITERS.map((r) => r.id));
const hasPhoto = new Map(RECITERS.map((r) => [r.id, !!reciterPhoto(r)]));
/** 0 = usual picks or pinned, 1 = everyone else. */
export const featuredRank = (r: Reciter) => (POPULAR_RECITERS.includes(r.id) || PINNED_RECITERS.has(r.id) ? 0 : 1);
RECITERS.sort((a, b) => Number(!PINNED_RECITERS.has(a.id)) - Number(!PINNED_RECITERS.has(b.id)) || Number(!hasPhoto.get(a.id)) - Number(!hasPhoto.get(b.id)));
export const reciterHasPhoto = (r: Reciter) => !!hasPhoto.get(r.id);
/** What the listener actually sees while this recitation plays. */
const SYNC_LABEL: Record<Reciter["sync"], string> = {
  word: "Word-by-word highlighting",
  verse: "Verse-by-verse highlighting",
  none: "Audio only",
};
/** With a recitation style in front of it there is no room for "highlighting" — the legend above the list explains both terms. */
const SYNC_SHORT: Record<Reciter["sync"], string> = {
  word: "Word-by-word",
  verse: "Verse-by-verse",
  none: "Audio only",
};
export function reciterSubtitle(r: Reciter): string {
  if (r.group === 2) return "Haramain Taraweeh";
  if (r.group === 3) return "Other qira'at";
  if (r.group === 4) return "With translation";
  // Delivery notes like "Streaming" are inaudible to a listener — never show them.
  const style = (r.name.match(/\(([^)]+)\)/)?.[1] ?? "").trim();
  const keep = /streaming/i.test(style) ? "" : style;
  return keep ? `${keep} · ${SYNC_SHORT[r.sync]}` : SYNC_LABEL[r.sync];
}
export const reciterName = (r: Reciter) => r.name.replace(/\s*\([^)]*\)\s*$/, "");
export const POPULAR_RECITERS = [7, 1, 13, 174, 100107, 159, 3, 10, 104, 158, 19];
/** The "Choose a Reciter" strip on the Quran home: Mohammed Al-Luhaidan takes Saad al-Ghamdi's spot. */
export const HOME_RECITER_IDS = [7, 1, 100107, 174, 159, 3, 10, 104, 158, 19];
export const findReciter = (id: number) => RECITERS.find((r) => r.id === id) ?? RECITERS.find((r) => r.id === POPULAR_RECITERS[0]) ?? RECITERS[0];

/**
 * The "Choose a Reciter" strip on the Quran home.
 * The reciter they picked last leads so they can see who is selected, then
 * favorited reciters (newest favorite first), then the usual picks; every name
 * appears once, so a Mujawwad/Murattal pair never shows up twice.
 */
export function homeReciterRow(favs: number[], selected?: number): Reciter[] {
  const row: Reciter[] = [];
  const names = new Set<string>();
  const add = (id: number) => {
    const r = RECITERS.find((x) => x.id === id);
    if (!r) return;
    const name = normalizeQuery(reciterName(r));
    if (names.has(name)) return;
    names.add(name);
    row.push(r);
  };
  if (selected) add(selected);
  favs.forEach(add);
  HOME_RECITER_IDS.forEach(add);
  for (const id of POPULAR_RECITERS) {
    if (row.length >= HOME_RECITER_IDS.length) break;
    add(id);
  }
  return row;
}


/* ---------- smart search ---------- */
/** Lowercase, strip diacritics, apostrophes, hyphens and Arabic article variants. */
export function normalizeQuery(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[`'’‘ʿʾ.\-_]/g, " ")
    .replace(/\b(surah|surat|sura|sheikh|shaykh|al|an|ar|as|ash|ad|at|az|adh|ath)\b/g, " ")
    .replace(/(.)\1+/g, "$1") // collapse doubled letters: Baqarah/Baqara, Muzzammil
    .replace(/ah\b/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/y/g, "i")
    .replace(/\s+/g, "").trim();
}

/** Small edit distance check for typos on longer queries. */
function nearMatch(a: string, b: string): boolean {
  if (a.length < 4) return false;
  for (let i = 0; i + a.length - 1 <= b.length; i++) {
    const w = b.slice(i, i + a.length);
    let diff = 0;
    for (let j = 0; j < a.length && diff <= 1; j++) if (a[j] !== w[j]) diff++;
    if (diff <= 1) return true;
  }
  return false;
}

/** Score 0 = no match; higher is better. */
export function chapterScore(c: Pick<Chapter, "id" | "name_simple" | "name_arabic" | "translated_name">, raw: string): number {
  const q = raw.trim();
  if (!q) return 1;
  const num = q.match(/^(\d{1,3})(?::\d+)?$/);
  if (num) return Number(num[1]) === c.id ? 100 : 0;
  if (/[\u0600-\u06ff]/.test(q)) return c.name_arabic.replace(/[\u064b-\u0652]/g, "").includes(q.replace(/[\u064b-\u0652]/g, "")) ? 90 : 0;
  const n = normalizeQuery(q);
  if (!n) return 0;
  const name = normalizeQuery(c.name_simple);
  const meaning = normalizeQuery(c.translated_name.name);
  if (name === n) return 95;
  if (name.startsWith(n)) return 80;
  if (name.includes(n)) return 60;
  if (meaning.includes(n)) return 50;
  if (nearMatch(n, name)) return 30;
  return 0;
}

export function searchChapters<T extends Pick<Chapter, "id" | "name_simple" | "name_arabic" | "translated_name">>(list: T[], q: string): T[] {
  if (!q.trim()) return list;
  return list.map((c) => [c, chapterScore(c, q)] as const).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1] || a[0].id - b[0].id).map(([c]) => c);
}

/** Spelling-insensitive skeleton: Lohaidan / Luhaidan / Al-Luhaydan all become "lhdn". */
const skeleton = (n: string) => n[0] + n.slice(1).replace(/[aeiouwh]/g, "").replace(/(.)\1+/g, "$1");

/** How well a reciter matches the search; 0 = no match. Tolerates vowel and transliteration variants. */
export function reciterScore(r: Reciter, q: string): number {
  const n = normalizeQuery(q);
  if (n.length < 2) return n ? 0 : 1;
  const name = normalizeQuery(reciterName(r));
  const words = reciterName(r).split(/[\s-]+/).map(normalizeQuery).filter((w) => w.length > 1);
  const sq = skeleton(n);
  if (name === n || words.includes(n)) return 7;
  if (words.some((w) => w.startsWith(n))) return 6;
  if (name.startsWith(n) || name.includes(n)) return 5;
  if (n.length >= 3 && words.some((w) => skeleton(w).startsWith(sq))) return 4;
  if (nearMatch(n, name)) return 2;
  return 0;
}

/** Popular first, then Quran.com, then mp3quran extras. */
const rank = (r: Reciter) => (featuredRank(r) ? (r.server ? 2 : 1) : 0);

export function searchReciters(q: string, limit = 5): Reciter[] {
  const n = normalizeQuery(q);
  if (n.length < 2 || /^\d+$/.test(q.trim())) return [];
  const seen = new Set<string>();
  return RECITERS.map((r) => {
    const name = normalizeQuery(reciterName(r));
    return [r, reciterScore(r, q), name] as const;
  }).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1] || rank(a[0]) - rank(b[0]) || Number(!reciterHasPhoto(a[0])) - Number(!reciterHasPhoto(b[0])) || a[0].group - b[0].group || a[0].name.length - b[0].name.length)
    .filter(([, , name]) => (seen.has(name) ? false : (seen.add(name), true))).slice(0, limit).map(([r]) => r);
}

/* ---------- verse search ---------- */
export type VerseHit = { key: string; text: string; translation: string };

/** "33:33", "33 33", "33.33" or "2:255" -> verse key, if it is a real verse number. */
export function parseVerseRef(q: string, chapters?: Pick<Chapter, "id" | "verses_count">[]): string | null {
  const m = q.trim().match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/);
  if (!m) return null;
  const s = Number(m[1]), v = Number(m[2]);
  if (s < 1 || s > 114 || v < 1) return null;
  const c = chapters?.find((x) => x.id === s);
  if (c && v > c.verses_count) return null;
  return `${s}:${v}`;
}

export async function getVerseByKey(key: string): Promise<VerseHit> {
  type Raw = { verse: { verse_key: string; text_uthmani: string; translations: { text: string }[] } };
  const r = await get<Raw>(`/verses/by_key/${key}?translations=20&fields=text_uthmani`);
  return { key: r.verse.verse_key, text: r.verse.text_uthmani, translation: stripTags(r.verse.translations[0]?.text ?? "") };
}

/** Keyword search across verse translations. */
export async function searchVerses(q: string, size = 6): Promise<VerseHit[]> {
  type Raw = { search: { results: { verse_key: string; text: string; translations?: { text: string }[] }[] } };
  const r = await get<Raw>(`/search?q=${encodeURIComponent(q)}&size=${size}&language=en`);
  return r.search.results.map((x) => ({ key: x.verse_key, text: x.text, translation: stripTags(x.translations?.[0]?.text ?? "") }));
}
