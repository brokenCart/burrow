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

/** Where the reader's language is remembered on their device. */
export const LANGUAGE_KEY = "burrow-language";

/**
 * Runs in the page's head, before anything is drawn. Pages are built in Hindi, so for anyone
 * else the page stays hidden until it is in their language. ChooseLanguage then shows it.
 */
export const HOLD_PAGE = `var l;try{l=localStorage.getItem("${LANGUAGE_KEY}")}catch(e){}if(l!=="hi")document.documentElement.dataset.waiting=""`;

/** Where the service worker keeps fonts. */
export const FONT_CACHE = "burrow-fonts";

/**
 * Where the service worker keeps Alice's recordings and word meanings, for the
 * languages used on this device. Raise the number whenever those files change.
 */
export const ALICE_CACHE = "burrow-alice-1";
