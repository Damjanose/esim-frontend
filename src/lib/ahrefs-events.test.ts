import { afterEach, describe, expect, it, vi } from "vitest";
import { sendAhrefsEvent, trySendAhrefsEvent, type AhrefsWindow } from "./ahrefs-events";

function fakeWindow(pathname = "/checkout", withScript = true) {
  const sendEvent = vi.fn();
  const win: AhrefsWindow = {
    location: { pathname },
    ...(withScript ? { AhrefsAnalytics: { sendEvent } } : {})
  };
  return { win, sendEvent };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("trySendAhrefsEvent", () => {
  it("sends the event name with its props", () => {
    const { win, sendEvent } = fakeWindow();
    expect(trySendAhrefsEvent(win, "checkout_started", { package: "pkg-1" })).toBe(true);
    expect(sendEvent).toHaveBeenCalledWith("checkout_started", { props: { package: "pkg-1" } });
  });

  it("reports false while the Ahrefs script is not loaded", () => {
    const { win } = fakeWindow("/checkout", false);
    expect(trySendAhrefsEvent(win, "checkout_started", {})).toBe(false);
  });
});

describe("sendAhrefsEvent", () => {
  it("retries until the async script has loaded", () => {
    vi.useFakeTimers();
    const { win } = fakeWindow("/checkout", false);
    const sendEvent = vi.fn();
    sendAhrefsEvent("purchase_completed", { package: "pkg-1", value: "9.99" }, win);
    expect(sendEvent).not.toHaveBeenCalled();
    win.AhrefsAnalytics = { sendEvent };
    vi.advanceTimersByTime(250);
    expect(sendEvent).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(sendEvent).toHaveBeenCalledTimes(1);
  });

  it("gives up after 10 seconds without the script", () => {
    vi.useFakeTimers();
    const { win } = fakeWindow("/checkout", false);
    sendAhrefsEvent("checkout_started", {}, win);
    vi.advanceTimersByTime(10_000);
    const sendEvent = vi.fn();
    win.AhrefsAnalytics = { sendEvent };
    vi.advanceTimersByTime(5000);
    expect(sendEvent).not.toHaveBeenCalled();
  });

  it("never sends from admin x* paths", () => {
    const { win, sendEvent } = fakeWindow("/xinsightsy");
    sendAhrefsEvent("checkout_started", {}, win);
    expect(sendEvent).not.toHaveBeenCalled();
  });
});
