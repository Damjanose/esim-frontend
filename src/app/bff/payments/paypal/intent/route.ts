import { errorJson } from "@/lib/route-response";

/** Web checkout supports Card and Crypto only. */
export async function POST() {
  return errorJson("PayPal is not available on the web. Please pay with Card or Crypto.", 403);
}
