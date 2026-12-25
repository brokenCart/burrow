import { LANGUAGES, type LanguageCode } from "./config/languages";

const hi = {
  language: "भाषा",
  ready: "तैयार",
  notReady: "अभी तैयार नहीं",
  start: "पढ़ना शुरू करें",
  onlyIn: (book: string, wanted: LanguageCode, ready: LanguageCode) =>
    `${book} अभी ${LANGUAGES[wanted].name} में तैयार नहीं है। यह ${LANGUAGES[ready].name} में खुलेगी।`,
  yourBooks: "आपकी किताबें",
  addBook: "EPUB किताब जोड़ें",
  addBookLater: "किताब जोड़ने की सुविधा अभी तैयार नहीं है।",
  chapter: (n: number) => `अध्याय ${n}`,
  readPassage: "पूरा अंश पढ़ें",
  listen: "सुनें",
  toLibrary: "किताबों पर लौटें",
  toCards: "कार्ड पर लौटें",
  view: "किस भाषा में पढ़ना है",
  both: "दोनों",
  chapterEnd: (n: number) => `अध्याय ${n} यहाँ पूरा हुआ`,
  nextLater: "अगला अध्याय अभी तैयार नहीं है।",
  readChapter: "पूरा अध्याय पढ़ें",
};

const en: typeof hi = {
  language: "Language",
  ready: "Ready",
  notReady: "Not ready yet",
  start: "Start reading",
  onlyIn: (book, wanted, ready) =>
    `${book} isn’t ready in ${LANGUAGES[wanted].english} yet. It will open in ${LANGUAGES[ready].english}.`,
  yourBooks: "Your books",
  addBook: "Add an EPUB book",
  addBookLater: "Adding books isn’t ready yet.",
  chapter: (n) => `Chapter ${n}`,
  readPassage: "Read the passage",
  listen: "Listen",
  toLibrary: "Back to books",
  toCards: "Back to the cards",
  view: "Languages to show",
  both: "Both",
  chapterEnd: (n) => `That’s the end of chapter ${n}`,
  nextLater: "The next chapter isn’t ready yet.",
  readChapter: "Read the whole chapter",
};

/** The interface is in Hindi or English for now. Other languages get English. */
export const uiText = (lang: LanguageCode) =>
  lang === "hi" ? { lang: "hi" as const, t: hi } : { lang: "en" as const, t: en };
