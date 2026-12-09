"use client";

import { useEffect } from "react";

/** Promts (promtsdesign.com) hosts the blog; its widget renders posts into #promts-blog. */
export const PROMTS_BLOG_SRC = "https://new.promtsdesign.com/widget/blog.js";
export const PROMTS_BLOG_SITE = "esim2you";

/**
 * Same markup as the vendor snippet:
 *   <div id="promts-blog"></div>
 *   <script src=".../widget/blog.js" data-site="esim2you" async></script>
 * A plain <script> or next/script runs only on the first full page load, so a
 * client-side navigation back to /blog would leave the container empty.
 * Re-adding the script on every mount re-runs it.
 */
export function PromtsBlog() {
  useEffect(() => {
    const container = document.getElementById("promts-blog");
    const script = document.createElement("script");
    script.src = PROMTS_BLOG_SRC;
    script.async = true;
    script.dataset.site = PROMTS_BLOG_SITE;
    document.body.appendChild(script);
    return () => {
      script.remove();
      if (container) container.innerHTML = "";
    };
  }, []);

  return <div className="mt-10 min-h-[24rem]" id="promts-blog" />;
}
