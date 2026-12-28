import { describe, expect, it } from "vitest";
import { tidyQuotes, tidyTranslation } from "@/lib/punctuation";

describe("tidyQuotes", () => {
  it("uses double marks outside and single marks inside", () => {
    expect(tidyQuotes("‘इस पर ‘ज़हर’ लिखा है’", "hi")).toBe("“इस पर ‘ज़हर’ लिखा है”");
    expect(tidyQuotes(`"हाय!" उसने कहा`, "hi")).toBe("“हाय!” उसने कहा");
  });

  it("leaves apostrophes inside words alone", () => {
    expect(tidyQuotes("ତା’ର ପକେଟ, ତା’ ପଛେ କ’ଣ", "or")).toBe("ତା’ର ପକେଟ, ତା’ ପଛେ କ’ଣ");
    expect(tidyQuotes("‘ਮੇਜ਼ 'ਤੇ ਘੜੀ ਹੈ,’ ਉਸ ਨੇ ਕਿਹਾ", "pa")).toBe("“ਮੇਜ਼ ’ਤੇ ਘੜੀ ਹੈ,” ਉਸ ਨੇ ਕਿਹਾ");
  });

  it("leaves the apostrophe at the end or the start of an English word alone", () => {
    const same = (text: string) => expect(tidyQuotes(text, "en")).toBe(text);
    same("The stamping of horses’ feet woke ’em in the 1860’s.");
    same("“I met him at the gasfitters’ ball,” she said. “They were singin’ all night.”");
    expect(tidyQuotes("“The boys' school,” he said.", "en")).toBe("“The boys’ school,” he said.");
  });

  it("still ends English speech in single marks, also after a word", () => {
    expect(tidyQuotes("‘Hello,’ he said. ‘Is it “Alice”?’", "en")).toBe("“Hello,” he said. “Is it ‘Alice’?”");
    expect(tidyQuotes("It said ‘Drink me’ on it.", "en")).toBe("It said “Drink me” on it.");
    // Where a passage starts in the middle of what someone says.
    expect(tidyQuotes("and then I left,’ he said.", "en")).toBe("and then I left,” he said.");
  });
});

describe("tidyTranslation", () => {
  it("replaces English clause marks with a danda, but only in languages that use it", () => {
    expect(tidyTranslation("दरवाज़े बंद थे;", "They were locked;", "hi")).toBe("दरवाज़े बंद थे।");
    expect(tidyTranslation("கதவுகள் பூட்டப்பட்டிருந்தன;", "They were locked;", "ta")).toMatch(/;$/);
  });

  it("restores a quotation mark that the translation dropped", () => {
    expect(tidyTranslation("मुझे देर हो जाएगी!", "‘I shall be late!’", "hi")).toBe("“मुझे देर हो जाएगी!”");
    expect(tidyTranslation("मैं वहाँ पहुँच रही हूँ।", "‘I must be getting there.", "hi")).toBe("“मैं वहाँ पहुँच रही हूँ।");
  });

  it("does not add a mark when the words were reordered", () => {
    const text = "ऐलिस ने कहा, “कितना अजीब है!”";
    expect(tidyTranslation(text, "‘How odd!’ said Alice; ‘I must be dreaming.’", "hi")).toBe(text);
  });

  it("removes a closing mark when the speech carries on", () => {
    expect(tidyTranslation("‘अब फ़ायदा नहीं,’ उसने सोचा, ‘नाटक करने का!’", "‘It’s no use,’ she thought, ‘to pretend!", "hi")).toBe(
      "“अब फ़ायदा नहीं,” उसने सोचा, “नाटक करने का!",
    );
  });

  it("closes a bracket that the source closes", () => {
    expect(tidyTranslation("(डाइना बिल्ली थी।", "(Dinah was the cat.)", "hi")).toBe("(डाइना बिल्ली थी।)");
  });
});
