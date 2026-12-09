import type { Metadata } from "next";
import { createMetadata } from "@/lib/seo";

export const metadata: Metadata = createMetadata({
  path: "/xreferraly",
  title: "Referral Program | eSIM2you",
  description: "Private eSIM2you referral program admin surface.",
  indexable: false
});

export default function AdminReferralProgramLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
