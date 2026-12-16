"use client";

import { useEffect, useRef } from "react";
import { track, type TrackEvent as TrackedEvent } from "@/lib/track";

/** Sends one tracked event per mount. Use for events that happen when a page is shown. */
export function TrackEvent({ event }: { event: TrackedEvent }) {
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track(event);
  }, [event]);

  return null;
}
