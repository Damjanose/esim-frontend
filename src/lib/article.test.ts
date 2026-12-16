import { describe, expect, it } from "vitest";
import { withArticle } from "./article";

describe("withArticle", () => {
  it("uses an before a vowel letter", () => {
    expect(withArticle("Italy")).toBe("an Italy");
    expect(withArticle("Austria")).toBe("an Austria");
    expect(withArticle("Albania")).toBe("an Albania");
  });

  it("uses a before a consonant", () => {
    expect(withArticle("Greece")).toBe("a Greece");
    expect(withArticle("Japan")).toBe("a Japan");
  });

  it("follows the override list for names whose first sound differs from the letter", () => {
    expect(withArticle("United States")).toBe("a United States");
    expect(withArticle("united kingdom")).toBe("a united kingdom");
    expect(withArticle("Uganda")).toBe("a Uganda");
    expect(withArticle("Uruguay")).toBe("an Uruguay");
    expect(withArticle("Oman")).toBe("an Oman");
  });

  it("trims spaces", () => {
    expect(withArticle("  Italy ")).toBe("an Italy");
  });
});
