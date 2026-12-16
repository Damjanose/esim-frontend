/** Country names whose first sound differs from their first letter. Matched case-insensitively. */
const ARTICLE_OVERRIDES: Record<string, "a" | "an"> = {
  "united states": "a",
  "united kingdom": "a",
  "united arab emirates": "a",
  europe: "a",
  uganda: "a",
  ukraine: "a",
  uruguay: "an",
  uzbekistan: "an",
  oman: "an"
};

/** "an Italy", "a Greece", "a United States". Vowel letter → "an", except for the overrides above. */
export function withArticle(name: string): string {
  const trimmed = name.trim();
  const override = ARTICLE_OVERRIDES[trimmed.toLowerCase()];
  const article = override ?? (/^[aeiou]/i.test(trimmed) ? "an" : "a");
  return `${article} ${trimmed}`;
}
