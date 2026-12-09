import type { Metadata } from "next";
import { createMetadata } from "@/lib/seo";

export const metadata: Metadata = createMetadata({
  path: "/xhubpricy",
  title: "eSIMHub Pricing | eSIM2you",
  description: "Private eSIM2you eSIMHub package pricing admin surface.",
  indexable: false
});

export default function AdminHubPricingLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
