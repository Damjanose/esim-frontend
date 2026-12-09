import type { Metadata } from "next";
import { createMetadata } from "@/lib/seo";

export const metadata: Metadata = createMetadata({
  path: "/r",
  title: "Friend invite | eSIM2you",
  description: "A friend invited you to eSIM2you. Get the app to use the invite.",
  indexable: false
});

export default function ReferralLinkLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
