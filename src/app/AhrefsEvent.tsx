"use client";

import { useEffect, useRef } from "react";
import { sendAhrefsEvent, type AhrefsEventName, type AhrefsProps } from "@/lib/ahrefs-events";

/** Sends one Ahrefs custom event per mount. Cookieless, so no consent check (see ahrefs-events.ts). */
export function AhrefsEvent({ name, props }: { name: AhrefsEventName; props: AhrefsProps }) {
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    sendAhrefsEvent(name, props);
  }, [name, props]);

  return null;
}
