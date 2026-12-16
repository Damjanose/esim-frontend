import type { Metadata } from "next";
import { Globe2 } from "lucide-react";
import { createMetadata } from "@/lib/seo";
import { planRowTags } from "@/lib/planRow";
import { landingContent } from "@/content/landing";
import { getPackageOption, getPackageOptionWithDetails } from "@/services/server-packages";
import { Navbar } from "../../components/Navbar";
import { PlanRow } from "../../components/PlanRow";
import { SiteFooter } from "../../SiteFooter";
import { OpenAppActions } from "./OpenAppActions";
import { PlanDetailsCard } from "./PlanDetailsCard";
import { RefCodeCapture } from "./RefCodeCapture";
import { FlagImage } from "@/app/components/FlagImage";
import { GaEvent } from "@/app/GaEvent";
import { MetaEvent } from "@/app/MetaEvent";
import { metaProductParams } from "@/lib/meta-pixel";
import { GA_CURRENCY, gaItem, roundMoney } from "@/lib/analytics";

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const plan = await getPackageOption(safeDecode(id));
  return createMetadata({
    path: `/pkg/${id}`,
    title: plan ? `${plan.country} eSIM · ${plan.title} | eSIM2you` : "eSIM plan | eSIM2you",
    description: plan
      ? `${plan.title} for ${plan.price}. Open it in the eSIM2you app or buy it on the web.`
      : "Open this eSIM plan in the eSIM2you app, or download the app to get it.",
    indexable: false
  });
}

/**
 * Landing for a package shared from the mobile app (`/pkg/{id}`).
 *
 * With the app installed, universal / App Links open the app before this page
 * loads. Reaching it means the app isn't installed, or the link was opened
 * somewhere links don't fire (in-app browsers, a debug build), so it shows the
 * plan itself and offers every next step: open in the app, buy on the web, or
 * download the app. It never gates the plan behind a download.
 */
export default async function PackageLinkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const packageId = safeDecode(id);
  const plan = await getPackageOptionWithDetails(packageId);
  const { appLinks } = landingContent;

  const coverage = plan?.countries ?? [];

  return (
    <main className="min-h-screen bg-surface text-onSurface">
      <Navbar />

      <section className="mx-auto w-full max-w-[520px] px-5 pb-24 pt-28">
        <p className="text-xs font-bold text-brandBlue">Shared with you</p>

        {plan ? (
          <>
            <div className="mt-4 flex items-center gap-4">
              {plan.flagUri ? (
                <FlagImage alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" src={plan.flagUri} width={48} />
              ) : (
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-outline bg-mist text-brandBlue">
                  <Globe2 size={22} />
                </span>
              )}
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-black tracking-[-0.02em] text-brandInk sm:text-3xl">
                  {plan.country}
                </h1>
                <p className="text-sm text-onSurfaceVariant">{plan.title}</p>
              </div>
            </div>

            <GaEvent
              name="view_item"
              params={{ currency: GA_CURRENCY, value: roundMoney(plan.priceNumeric), items: [gaItem(plan)] }}
            />
            <MetaEvent
              name="ViewContent"
              params={metaProductParams([plan.id], roundMoney(plan.priceNumeric), GA_CURRENCY)}
            />
            <RefCodeCapture />
            <div className="mt-6">
              <PlanRow plan={plan} showTitle={false} tags={planRowTags(plan, { position: null })} />
              <PlanDetailsCard plan={plan} />
              {coverage.length > 1 ? (
                <p className="mt-3 rounded-[14px] bg-surfaceBright px-4 py-3 text-xs text-onSurfaceVariant">
                  Covers {coverage.length} countries: {coverage.map((country) => country.title).join(", ")}
                </p>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <h1 className="mt-3 font-display text-2xl font-black tracking-[-0.02em] text-brandInk sm:text-3xl">
              Get this eSIM plan in eSIM2you
            </h1>
            <p className="mt-2 text-sm text-onSurfaceVariant">
              This plan is no longer available on the web. Open eSIM2you to see the latest plans.
            </p>
          </>
        )}

        <OpenAppActions
          packageId={packageId}
          webCheckoutUrl={plan ? `/checkout?package=${encodeURIComponent(plan.id)}` : null}
          webPlan={plan ? { id: plan.id, price: plan.priceNumeric } : null}
          appStoreUrl={appLinks.ios.href}
          playStoreUrl={appLinks.android.href}
        />
      </section>

      <SiteFooter />
    </main>
  );
}
