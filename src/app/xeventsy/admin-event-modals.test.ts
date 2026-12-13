import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { privateRoutePrefixes } from "@/lib/seo";

describe("hidden event modals admin list page", () => {
  it("publishes a hidden /xeventsy route with noindex metadata", () => {
    expect(existsSync("src/app/xeventsy/layout.tsx")).toBe(true);
    expect(existsSync("src/app/xeventsy/page.tsx")).toBe(true);

    const layoutSource = readFileSync("src/app/xeventsy/layout.tsx", "utf8");
    expect(layoutSource).toContain('path: "/xeventsy"');
    expect(layoutSource).toContain("indexable: false");
  });

  it("keeps the route out of the public sitemap source", () => {
    expect(privateRoutePrefixes).toContain("/xeventsy");
  });

  it("is a client page that uses the shared admin session and the xeventsy api helper", () => {
    const pageSource = readFileSync("src/app/xeventsy/page.tsx", "utf8");

    expect(pageSource).toContain('"use client"');
    expect(pageSource).toContain("AdminNav");
    expect(pageSource).toContain("AdminLoginCard");
    expect(pageSource).toContain("useAdminSession");
    expect(pageSource).toContain('from "./api"');
    expect(pageSource).toContain("adminFetch");
    expect(pageSource).toContain("handleUnauthorized");
  });

  it("loads the list and routes every action through the event-modals BFF", () => {
    const pageSource = readFileSync("src/app/xeventsy/page.tsx", "utf8");

    expect(pageSource).toContain('adminFetch<{ eventModals: EventModalRecord[] }>(');
    expect(pageSource).toContain('"publish"');
    expect(pageSource).toContain('"duplicate"');
    expect(pageSource).toContain('"archive"');
    expect(pageSource).toContain("method: \"POST\"");
  });

  it("opens a template picker dialog and links to the edit route", () => {
    const pageSource = readFileSync("src/app/xeventsy/page.tsx", "utf8");

    expect(pageSource).toContain("New event");
    expect(pageSource).not.toContain("New match giveaway");
    expect(pageSource).toContain("What do you want to create?");
    expect(pageSource).toContain("You can change everything later.");
    for (const template of ['"image"', '"promo"', '"match"']) {
      expect(pageSource).toContain(`template: ${template}`);
    }
    expect(pageSource).toContain("/xeventsy/new?template=${template}");
    expect(pageSource).toContain("<dialog");
    expect(pageSource).toContain("showModal()");
    expect(pageSource).toContain("href={`/xeventsy/${");
    expect(pageSource).toContain("hasVoteBlock");
  });

  it("confirms archive in a dialog, not window.confirm", () => {
    const pageSource = readFileSync("src/app/xeventsy/page.tsx", "utf8");

    expect(pageSource).toContain("Archive event?");
    expect(pageSource).toContain("archiveTarget");
    expect(pageSource).toContain("Archive…");
    expect(pageSource).not.toContain("Confirm archive");
    expect(pageSource).not.toContain("window.confirm");
    expect(pageSource).not.toContain("alert(");
  });

  it("deletes a modal through DELETE on the detail BFF route after a confirm modal", () => {
    const pageSource = readFileSync("src/app/xeventsy/page.tsx", "utf8");

    expect(pageSource).toContain('method: "DELETE"');
    expect(pageSource).toContain("Delete");
    // The confirm is a native <dialog> opened as a modal, naming the event being deleted.
    expect(pageSource).toContain("<dialog");
    expect(pageSource).toContain("showModal()");
    expect(pageSource).toContain("Delete event modal?");
    expect(pageSource).toContain("deleteTarget.title");
    expect(pageSource).toContain("Yes, delete it");
    expect(pageSource).toContain("votes and winners");
    // No inline confirm left in the row.
    expect(pageSource).not.toContain("Confirm delete");
  });

  it("colors status chips by time state, filters, and has empty states", () => {
    const pageSource = readFileSync("src/app/xeventsy/page.tsx", "utf8");

    for (const state of ["draft", "scheduled", "live", "closed", "resolved", "ended", "archived"]) {
      expect(pageSource).toContain(`${state}:`);
    }
    expect(pageSource).toContain("LIST_FILTERS");
    expect(pageSource).toContain("matchesFilter");
    expect(pageSource).toContain("motion-reduce:animate-none");
    expect(pageSource).toContain('aria-haspopup="menu"');
    expect(pageSource).toContain("No events yet");
    expect(pageSource).toContain("Create your first event");
    expect(pageSource).toContain("No events here.");
  });

  it("is registered in the admin sidebar in the Product group", () => {
    const navSource = readFileSync("src/app/AdminNav.tsx", "utf8");

    expect(navSource).toContain('{ href: "/xeventsy", label: "Modals", full: "Event modals", Icon: Megaphone }');
    expect(navSource).toMatch(/title: "Product", hrefs: \[[^\]]*"\/xeventsy"/);
  });
});
