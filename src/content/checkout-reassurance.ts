import { activationNote, type PlanDetails } from "@/lib/planDetails";
import { PHONE_SUPPORT_LINK, REFUND_ANSWER, phoneSupportAnswer, type BuyingCheck } from "./destination-buying";

/**
 * The "Before you pay" answers on checkout: the doubts that stop people paying.
 * Phone support and refunds reuse the /esim page wording (which mirrors the terms).
 * The start rule comes from the plan's own activation policy, never a guess.
 */
export function checkoutReassurance(input: {
  activationPolicy: PlanDetails["activationPolicy"] | null | undefined;
  country?: string;
}): BuyingCheck[] {
  return [
    {
      question: "Will my phone work with this eSIM?",
      answer: phoneSupportAnswer("this plan"),
      link: PHONE_SUPPORT_LINK
    },
    planStart(input.activationPolicy ?? null, input.country),
    {
      question: "Can I get a refund?",
      answer: REFUND_ANSWER,
      link: { label: "Help and refunds", href: "/support" }
    }
  ];
}

function planStart(policy: string | null, country?: string): BuyingCheck {
  const question = "When does my plan start?";
  const note = activationNote(policy ? ({ activationPolicy: policy } as PlanDetails) : undefined, country);
  if (policy === "first-usage" && note) {
    return {
      question,
      answer: `${note}. Your QR code is ready right after payment, so you can install it now on Wi-Fi: the days only start counting at that first connection.`
    };
  }
  if (policy === "installation" && note) {
    return {
      question,
      answer: `${note}. Your QR code is ready right after payment. Install it shortly before you travel, because the days start counting from the install.`
    };
  }
  return {
    question,
    answer:
      "Your QR code is ready right after payment. Most plans start when you first connect at your destination, and some start when you install the eSIM. " +
      "Ask our support chat before installing early if you are not sure.",
    link: { label: "Ask support", href: "/support" }
  };
}
