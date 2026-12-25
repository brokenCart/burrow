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
