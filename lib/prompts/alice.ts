import type { LanguageCode } from "../config/languages";

/** Notes for the Alice demo, which is prepared ahead of time. */
export const ALICE_NOTES: Partial<Record<LanguageCode, string>> = {
  hi: `Notes for this book:
- Alice is a young girl: use feminine verbs and "वह" for her, never "वे" or "आप". The White Rabbit is masculine.
- Names: ऐलिस, डाइना (her cat, feminine), सफ़ेद ख़रगोश.
- Use these words: waistcoat = वास्कट; waistcoat-pocket = वास्कट की जेब; daisy-chain = डेज़ी के फूलों की माला; rabbit-hole = ख़रगोश का बिल; well = कुआँ; passage = गलियारा; hall = हॉल; golden key = सुनहरी चाबी; telescope = दूरबीन; to shut up like a telescope = दूरबीन की तरह सिमट जाना; orange marmalade = संतरे का मुरब्बा; to curtsey = झुककर सलाम करना; poker = सलाख़; currants = किशमिश; cake = केक (masculine).`,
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
