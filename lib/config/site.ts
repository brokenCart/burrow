export const SITE = {
  /** Always in Latin script, whatever the interface language. */
  name: "Burrow",
  /** The red of the icon and the first card. */
  color: "#e2583e",
  tagline: {
    en: "Fall into any book, in your language.",
    hi: "किसी भी किताब में खो जाइए, अपनी भाषा में।",
    bn: "যেকোনো বইয়ে হারিয়ে যান, নিজের ভাষায়।",
    ta: "எந்தப் புத்தகத்திலும் மூழ்குங்கள், உங்கள் மொழியில்.",
    te: "ఏ పుస్తకంలోనైనా లీనమైపోండి, మీ భాషలో.",
    kn: "ಯಾವುದೇ ಪುಸ್ತಕದಲ್ಲಿ ಮುಳುಗಿ, ನಿಮ್ಮದೇ ಭಾಷೆಯಲ್ಲಿ.",
    ml: "ഏതു പുസ്തകത്തിലും മുഴുകൂ, സ്വന്തം ഭാഷയിൽ.",
    mr: "कोणत्याही पुस्तकात हरवून जा, आपल्या भाषेत.",
    gu: "કોઈ પણ પુસ્તકમાં ખોવાઈ જાઓ, તમારી ભાષામાં.",
    pa: "ਕਿਸੇ ਵੀ ਕਿਤਾਬ ਵਿੱਚ ਗੁਆਚ ਜਾਓ, ਆਪਣੀ ਭਾਸ਼ਾ ਵਿੱਚ।",
    or: "ଯେକୌଣସି ବହିରେ ହଜିଯାଆନ୍ତୁ, ନିଜ ଭାଷାରେ।",
  },
} as const;

/** Where readers can write to whoever runs Burrow. */
export const ISSUES = "https://github.com/brokenCart/burrow/issues";

/** Pages to be read before agreeing to anything, so the language question doesn't cover them. */
export const LEGAL_PAGES: readonly string[] = ["/privacy", "/terms"];

/** Where the reader's language is remembered on their device. */
export const LANGUAGE_KEY = "burrow-language";

/** Says that the guide has been shown on this device, so it no longer opens by itself. */
export const GUIDE_KEY = "burrow-guide";

/** Where the reader's text size is remembered, and the sizes there are, as percentages. */
export const SIZE_KEY = "burrow-text-size";
export const SIZES: readonly number[] = [85, 100, 115, 130, 150, 175];
/** The CSS variable that text from books follows: in chapters, on cards and in saved passages. */
export const SCALE = "--text-scale";

/** Where the reader's choice of a light or dark page is remembered. It is light until they choose. */
export const THEME_KEY = "burrow-theme";
export const DARK = "dark";

/**
 * Runs in the page's head, before anything is drawn. Pages are built in Hindi, so for anyone
 * else the page stays hidden until it is in their language. ChooseLanguage then shows it.
 * The text size and the dark page are set here too, so that neither changes in front of the reader.
 */
export const HOLD_PAGE = [
  "var r=document.documentElement,g=function(k){try{return localStorage.getItem(k)}catch(e){}}",
  `if(g("${LANGUAGE_KEY}")!=="hi")r.dataset.waiting=""`,
  `if(g("${THEME_KEY}")==="${DARK}")r.dataset.theme="${DARK}"`,
  `if(${JSON.stringify(SIZES.map(String))}.indexOf(g("${SIZE_KEY}"))>=0)r.style.setProperty("${SCALE}",g("${SIZE_KEY}")/100)`,
].join(";");

/** Says that Chrome's offer to install the app has come or gone. */
export const INSTALL_OFFERED = "burrow-install";

/**
 * Runs in the page's head, because Chrome can make its offer before the app has started.
 * Holding it back lets the button in the library make it. See lib/install.ts.
 */
export const CATCH_INSTALL = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.installOffer=e;dispatchEvent(new Event("${INSTALL_OFFERED}"))})`;

/** Where the service worker keeps fonts. */
export const FONT_CACHE = "burrow-fonts";

/**
 * Where the service worker keeps Alice's recordings, word meanings and cards, for
 * the languages used on this device. Raise the number whenever those files change.
 */
export const ALICE_CACHE = "burrow-alice-3";
