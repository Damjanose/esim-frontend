import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PROMTS_BLOG_SITE, PROMTS_BLOG_SRC } from "./PromtsBlog";

describe("/blog Promts widget", () => {
  it("loads the vendor snippet exactly: script src, data-site and the #promts-blog container", () => {
    const widget = readFileSync("src/app/blog/PromtsBlog.tsx", "utf8");

    expect(PROMTS_BLOG_SRC).toBe("https://new.promtsdesign.com/widget/blog.js");
    expect(PROMTS_BLOG_SITE).toBe("esim2you");
    expect(widget).toContain('id="promts-blog"');
    expect(widget).toContain("script.async = true");
    expect(widget).toContain("script.dataset.site = PROMTS_BLOG_SITE");
  });

  it("renders the widget on /blog and no longer loads Soro", () => {
    const page = readFileSync("src/app/blog/page.tsx", "utf8");

    expect(page).toContain("<PromtsBlog />");
    expect(page).not.toMatch(/soro/i);
  });
});
