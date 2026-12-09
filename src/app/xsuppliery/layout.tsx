import type { Metadata } from "next";
import { createMetadata } from "@/lib/seo";

export const metadata: Metadata = createMetadata({
  path: "/xsuppliery",
  title: "Suppliers | eSIM2you",
  description: "Private eSIM2you eSIM supplier admin surface.",
  indexable: false
});

export default function AdminSuppliersLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
