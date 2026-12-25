import type { LanguageCode } from "../config/languages";

type Words = {
  /** Alice, Dinah, the White Rabbit and the rabbit-hole. The names match the ones in lib/ui-text. */
  names: [string, string, string, string];
  /** What the bottle, the cake, a dangerous bottle and the jar say. */
  labels: [string, string, string, string];
  telescope: string;
  latitude: string;
  longitude: string;
  /** How a child wonders aloud, and how she guesses. */
  wonder: string;
  guess: string;
  letMeSee: string;
  upOrDown: string;
};

/** The model follows a phrase in the language itself far better than a description of one. */
const notes = ({ names, labels, telescope, latitude, longitude, wonder, guess, letMeSee, upOrDown }: Words) => `Notes for this book:
- Alice is a young girl of about seven. Speak of her as a storyteller speaks of a child: not with the respectful forms used for elders, and with feminine forms where the language has them.
- Names and words to use every time: Alice = ${names[0]}; Dinah (her cat, female) = ${names[1]}; the White Rabbit = ${names[2]}; rabbit-hole = ${names[3]}; telescope = ${telescope}; Latitude = ${latitude}; Longitude = ${longitude}.
- The labels: DRINK ME = ‘${labels[0]}’; EAT ME = ‘${labels[1]}’; poison = ‘${labels[2]}’; ORANGE MARMALADE = ‘${labels[3]}’.
- “I wonder…” is “${wonder}”, never “I am surprised” or “I am thinking”.
- “I must be shrinking” is a guess: “${guess}”, never “I should”.
- “Let me see” is “${letMeSee}”, when Alice works something out.
- “Which way? Which way?” is “${upOrDown}”: is she growing up or down?`;

/** Notes for the Alice demo, which is prepared ahead of time. */
export const ALICE_NOTES: Partial<Record<LanguageCode, string>> = {
  hi: `Notes for this book:
- Alice is a young girl: use feminine verbs and "वह" for her, never "वे" or "आप". The White Rabbit is masculine.
- Names: ऐलिस, डाइना (her cat, feminine), सफ़ेद ख़रगोश.
- Use these words: waistcoat = वास्कट; waistcoat-pocket = वास्कट की जेब; daisy-chain = डेज़ी के फूलों की माला; rabbit-hole = ख़रगोश का बिल; well = कुआँ; passage = गलियारा; hall = हॉल; golden key = सुनहरी चाबी; telescope = दूरबीन; to shut up like a telescope = दूरबीन की तरह सिमट जाना; orange marmalade = संतरे का मुरब्बा; to curtsey = झुककर सलाम करना; poker = सलाख़; currants = किशमिश; cake = केक (masculine).`,
  bn: notes({
    names: ["অ্যালিস", "ডাইনা", "সাদা খরগোশ", "খরগোশের গর্ত"],
    labels: ["আমাকে পান করো", "আমাকে খাও", "বিষ", "কমলালেবুর মার্মালেড"],
    telescope: "দূরবিন",
    latitude: "অক্ষাংশ",
    longitude: "দ্রাঘিমাংশ",
    wonder: "কে জানে…",
    guess: "মনে হচ্ছে আমি…",
    letMeSee: "একটু ভাবি",
    upOrDown: "উপরে, না নিচে?",
  }),
  ta: notes({
    names: ["ஆலிஸ்", "டைனா", "வெள்ளை முயல்", "முயல் வளை"],
    labels: ["என்னைக் குடி", "என்னைச் சாப்பிடு", "விஷம்", "ஆரஞ்சு மார்மலேட்"],
    telescope: "தொலைநோக்கி",
    latitude: "அட்சரேகை",
    longitude: "தீர்க்கரேகை",
    wonder: "…என்னவோ தெரியவில்லை",
    guess: "நான் …கிறேன் போலிருக்கிறது",
    letMeSee: "கொஞ்சம் யோசிக்கிறேன்",
    upOrDown: "மேலேயா, கீழேயா?",
  }),
  te: notes({
    names: ["ఆలిస్", "డైనా", "తెల్ల కుందేలు", "కుందేలు బొరియ"],
    labels: ["నన్ను తాగు", "నన్ను తిను", "విషం", "ఆరెంజ్ మార్మలేడ్"],
    telescope: "టెలిస్కోప్",
    latitude: "అక్షాంశం",
    longitude: "రేఖాంశం",
    wonder: "…ఏమో",
    guess: "నేను …తున్నట్టున్నాను",
    letMeSee: "కొంచెం ఆలోచించనీ",
    upOrDown: "పైకా, కిందకా?",
  }),
  kn: notes({
    names: ["ಆಲಿಸ್", "ಡೈನಾ", "ಬಿಳಿ ಮೊಲ", "ಮೊಲದ ಬಿಲ"],
    labels: ["ನನ್ನನ್ನು ಕುಡಿ", "ನನ್ನನ್ನು ತಿನ್ನು", "ವಿಷ", "ಆರೆಂಜ್ ಮಾರ್ಮಲೇಡ್"],
    telescope: "ದೂರದರ್ಶಕ",
    latitude: "ಅಕ್ಷಾಂಶ",
    longitude: "ರೇಖಾಂಶ",
    wonder: "…ಏನೋ ಗೊತ್ತಿಲ್ಲ",
    guess: "ನಾನು …ತ್ತಿರುವ ಹಾಗಿದೆ",
    letMeSee: "ಸ್ವಲ್ಪ ಯೋಚಿಸುತ್ತೇನೆ",
    upOrDown: "ಮೇಲಕ್ಕೋ, ಕೆಳಕ್ಕೋ?",
  }),
  ml: notes({
    names: ["ആലീസ്", "ഡൈന", "വെള്ളമുയൽ", "മുയൽമാളം"],
    labels: ["എന്നെ കുടിക്കൂ", "എന്നെ തിന്നൂ", "വിഷം", "ഓറഞ്ച് മാർമലേഡ്"],
    telescope: "ദൂരദർശിനി",
    latitude: "അക്ഷാംശം",
    longitude: "രേഖാംശം",
    wonder: "…ആവോ",
    guess: "ഞാൻ …കയാണെന്നു തോന്നുന്നു",
    letMeSee: "ഒന്ന് ആലോചിക്കട്ടെ",
    upOrDown: "മുകളിലേക്കോ, താഴേക്കോ?",
  }),
  mr: notes({
    names: ["ॲलिस", "डायना", "पांढरा ससा", "सशाचे बीळ"],
    labels: ["मला पी", "मला खा", "विष", "संत्र्याचा मुरंबा"],
    telescope: "दुर्बीण",
    latitude: "अक्षांश",
    longitude: "रेखांश",
    wonder: "कोण जाणे…",
    guess: "बहुतेक मी …",
    letMeSee: "जरा विचार करू दे",
    upOrDown: "वर की खाली?",
  }),
  gu: notes({
    names: ["એલિસ", "ડાઇના", "સફેદ સસલું", "સસલાનું દર"],
    labels: ["મને પી લે", "મને ખાઈ લે", "ઝેર", "નારંગીનો મુરબ્બો"],
    telescope: "દૂરબીન",
    latitude: "અક્ષાંશ",
    longitude: "રેખાંશ",
    wonder: "કોણ જાણે…",
    guess: "લાગે છે કે હું …",
    letMeSee: "જરા વિચારું",
    upOrDown: "ઉપર કે નીચે?",
  }),
  pa: notes({
    names: ["ਐਲਿਸ", "ਡਾਇਨਾ", "ਚਿੱਟਾ ਖਰਗੋਸ਼", "ਖਰਗੋਸ਼ ਦੀ ਖੁੱਡ"],
    labels: ["ਮੈਨੂੰ ਪੀ ਲਓ", "ਮੈਨੂੰ ਖਾ ਲਓ", "ਜ਼ਹਿਰ", "ਸੰਤਰੇ ਦਾ ਮੁਰੱਬਾ"],
    telescope: "ਦੂਰਬੀਨ",
    latitude: "ਅਕਸ਼ਾਂਸ਼",
    longitude: "ਰੇਖਾਂਸ਼",
    wonder: "ਪਤਾ ਨਹੀਂ…",
    guess: "ਲੱਗਦਾ ਹੈ ਮੈਂ …",
    letMeSee: "ਜ਼ਰਾ ਸੋਚਾਂ",
    upOrDown: "ਉੱਪਰ ਜਾਂ ਹੇਠਾਂ?",
  }),
  or: notes({
    names: ["ଆଲିସ୍", "ଡାଇନା", "ଧଳା ଠେକୁଆ", "ଠେକୁଆ ଗାତ"],
    labels: ["ମୋତେ ପିଅ", "ମୋତେ ଖାଅ", "ବିଷ", "କମଳାର ମାର୍ମାଲେଡ୍"],
    telescope: "ଦୂରବୀଣ",
    latitude: "ଅକ୍ଷାଂଶ",
    longitude: "ଦ୍ରାଘିମା",
    wonder: "କେଜାଣି…",
    guess: "ବୋଧହୁଏ ମୁଁ …",
    letMeSee: "ଟିକେ ଭାବେ",
    upOrDown: "ଉପରକୁ ନା ତଳକୁ?",
  }),
};

/** Notes about particular lines, which would only distract when writing cards. */
export const ALICE_TRANSLATION_NOTES: Partial<Record<LanguageCode, string>> = {
  hi: `- Translate the labels too: DRINK ME = ‘मुझे पी लो’; EAT ME = ‘मुझे खा लो’.
- ‘Which way?’ is Alice asking whether she is growing up or down: ‘ऊपर या नीचे?’
- ‘Would the fall never come to an end!’ is a complaint: ‘क्या यह गिरना कभी ख़त्म नहीं होगा!’
- ‘Let me see’ is Alice working something out: ‘ज़रा सोचूँ’. Latitude = अक्षांश; Longitude = देशांतर.
- A long, low hall = एक लंबा, नीची छत वाला हॉल.
- ‘to box her own ears for having cheated herself’: she cheated against herself, so she tried to slap herself as a punishment: ‘ख़ुद से बेईमानी करने पर ख़ुद को ही चाँटा मारने की कोशिश की’.
- ‘The Antipathies’ is Alice's mistake for the Antipodes: ‘ऐंटीपैथीज़’.`,
};

/** For languages without notes of their own. */
export const ALICE_STYLE_NOTES = `- "you know" and "you see" are fillers. Leave them out or use a light filler, never "you know it" or "as you can see".
- Never leave an English word in English letters. Translate it, or write its sound in the target script.`;

/** What the lines that are easy to get wrong really mean, by sentence ID. Only the ones being translated are sent. */
export const ALICE_LINE_NOTES: Record<string, string> = {
  "c1-p1-s1": "The bank is a grassy slope. ‘What is the use of a book without pictures or conversation?’ is one question, split by ‘thought Alice’.",
  "c1-p3-s3": "A waistcoat is a sleeveless vest worn over a shirt. The Rabbit goes down a hole in the ground, under a hedge of bushes.",
  "c1-p5-s1": "She had no time to think of stopping before she was already falling.",
  "c1-p6-s6": "Translate the label ORANGE MARMALADE. She is afraid the falling jar would hit and kill somebody below, so she does not drop it. She succeeds in putting it into a cupboard.",
  "c1-p7-s1": "After this fall, falling down the stairs will seem like nothing to her.",
  "c1-p8-s1": "She keeps falling down and down. Say it the way a storyteller would.",
  "c1-p8-s2": "A complaint: will this fall never end!",
  "c1-p8-s5": "‘Let me see’ is Alice working out a sum in her head. She is not looking at anything. Latitude and Longitude are the words used in school geography.",
  "c1-p8-s6": "Use the same words for Latitude and Longitude as in the sentence before.",
  "c1-p9-s1": "‘Presently’ means after a little while.",
  "c1-p9-s2": "She asks herself whether she will fall all the way through the earth and out of the other side.",
  "c1-p9-s3": "She imagines herself coming out on the other side, among people who walk upside down.",
  "c1-p9-s4": "‘The Antipathies’ is Alice's mistake for the Antipodes. Write the sound of the wrong word in the target script. Leave out ‘you know’.",
  "c1-p9-s5": "‘Ma’am’ is a polite word for a lady she does not know.",
  "c1-p10-s1": "She keeps falling down and down. Say it the way a storyteller would.",
  "c1-p10-s3": "Dinah will miss Alice, because Alice is not at home.",
  "c1-p10-s8": "Leave out ‘you know’.",
  "c1-p11-s4": "A long, low hall is a long hall with a low ceiling.",
  "c1-p13-s1": "‘Solid glass’ means the whole table is made of glass.",
  "c1-p14-s2": "Two facts: she longed very much to be in the garden, but not even her head would fit through the doorway.",
  "c1-p14-s4": "A wish: if only I could fold up small, the way a telescope slides into itself!",
  "c1-p15-s1": "Translate the label DRINK ME as an order to the reader. ‘Shutting people up like telescopes’ means folding them up small.",
  "c1-p16-s1": "Use the same words for ‘Drink me’ as on the label.",
  "c1-p16-s3": "Write ‘a red-hot iron rod’ for the poker, and do not write the sound of the English word. It burns you if you hold it too long.",
  "c1-p16-s2": "Translate ‘poison’ too. It is what a label would say.",
  "c1-p18-s1": "‘I must be’ is a guess about what is happening right now, not a duty: she feels herself getting smaller, folding up like a telescope.",
  "c1-p19-s3": "Leave out ‘you know’. She is afraid she may shrink until she vanishes, as a candle flame goes out.",
  "c1-p19-s4": "She asks herself what she would be like then.",
  "c1-p21-s3": "She once cheated in a game she was playing against herself, so she tried to slap herself as a punishment.",
  "c1-p21-s4": "It is no use pretending to be two people now.",
  "c1-p21-s5": "She has become so small that what is left is hardly enough for one proper person.",
  "c1-p22-s1": "Translate the label EAT ME as an order to the reader. It is written with small dried currants.",
  "c1-p23-s1": "‘Which way?’ means up or down: is she growing taller or shorter? Use the words given above for it.",
};
