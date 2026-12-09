"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, LogOut, Cpu } from "lucide-react";
import { AdminNav } from "../AdminNav";
import { AdminLoginCard } from "../AdminLoginCard";
import { useAdminSession } from "../useAdminSession";
import { pricingListPath, withProvider, type PricingProvider } from "./pricing-provider";

type DiscountType = "percentage" | "flat";
type DiscountDirection = "decrease" | "increase";
const PAGE_SIZE = 30;

type RowFilter = "all" | "adjust" | "trending" | "discount-label";

type PricingRow = {
  packageId: string;
  title: string;
  country: string | null;
  countryCode: string | null;
  flagUrl: string | null;
  type: string;
  /** Supplier of this package. Older backends omit it, so the column only shows when present. */
  provider?: string | null;
  /** eSIMHub only: what the supplier charges us in USD. */
  providerCostUsd?: number | null;
  /** eSIMHub only: false when the package cannot be sold right now. */
  sellable?: boolean;
  blockedReason?: string | null;
  network: string | null;
  dataLabel: string;
  durationDays: number;
  /** Weekly-snapshot Airalo net cost (what we pay). */
  originalPrice: number;
  /** Weekly-snapshot Airalo suggested resale price; caps the sell price. */
  recommendedRetailPrice?: number;
  /** This package's own markup %, or null when it follows the default. */
  markupPct: number | null;
  /** Markup actually applied (own ?? default); null = no default set, sells at suggested. */
  effectiveMarkupPct: number | null;
  /** True when the markup was cut down to the suggested sell price. */
  capped: boolean;
  retailPrice: number;
  discountEnabled: boolean;
  discountLabel: boolean;
  trending: boolean;
  /** Admin-chosen position among trending packages (lower first); null = unordered. */
  trendingOrder?: number | null;
  discountType: DiscountType;
  discountValue: number;
  discountDirection: DiscountDirection;
  finalPrice: number;
};

type PricingListPayload = {
  status?: string;
  data?: { packages?: PricingRow[]; defaultMarkupPct?: number | null; basePricesCapturedAt?: string | null };
  message?: string;
};

type PricingRowPayload = {
  status?: string;
  data?: { pricing?: PricingRow };
  message?: string;
};

type BulkDiscountPayload = {
  status?: string;
  data?: { updatedCount?: number };
  message?: string;
};

type BulkMarkupPayload = {
  status?: string;
  data?: { updatedCount?: number; cappedCount?: number; markupPct?: number | null };
  message?: string;
};

type PricingSettingsPayload = {
  status?: string;
  data?: { defaultMarkupPct?: number | null; basePricesCapturedAt?: string | null };
  message?: string;
};

type RefreshBasePayload = {
  status?: string;
  data?: { packageCount?: number; capturedAt?: string | null };
  message?: string;
};

type ResetPricingPayload = {
  status?: string;
  data?: { resetCount?: number; packages?: PricingRow[] };
  message?: string;
};

type Draft = {
  /** Markup % as typed; "" = follow the default markup. */
  markup: string;
  discountEnabled: boolean;
  discountLabel: boolean;
  trending: boolean;
  trendingOrder: number | null;
  discountType: DiscountType;
  discountValue: string;
  discountDirection: DiscountDirection;
};

function compareTrendingOrder(drafts: Record<string, Draft>, a: PricingRow, b: PricingRow) {
  const oa = (drafts[a.packageId] ?? toDraft(a)).trendingOrder;
  const ob = (drafts[b.packageId] ?? toDraft(b)).trendingOrder;
  if (oa == null && ob == null) return a.title.localeCompare(b.title);
  if (oa == null) return 1;
  if (ob == null) return -1;
  return oa - ob || a.title.localeCompare(b.title);
}

function toDraft(row: PricingRow): Draft {
  return {
    markup: row.markupPct == null ? "" : String(row.markupPct),
    discountEnabled: row.discountEnabled,
    discountLabel: Boolean(row.discountLabel),
    trending: Boolean(row.trending),
    trendingOrder: row.trendingOrder ?? null,
    discountType: row.discountType,
    discountValue: String(row.discountValue),
    discountDirection: row.discountDirection
  };
}

/** Fixed Pokpay fee shown on every pricing row (EUR). */
const POK_FEE = 0.25;
const MAX_MARKUP_PCT = 1000;

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

/** Same as the backend: any cents round up to the next .00 / .50. */
function roundUpToHalf(value: number) {
  const cents = Math.round(value * 100);
  return Math.ceil(cents / 50) / 2;
}

function formatPrice(value: number) {
  return new Intl.NumberFormat("en", { style: "currency", currency: "EUR" }).format(value);
}

function formatUsd(value: number) {
  return new Intl.NumberFormat("en", { style: "currency", currency: "USD" }).format(value);
}

function formatPct(value: number) {
  return `${Number(value.toFixed(2))}%`;
}

function suggestedSellPrice(row: Pick<PricingRow, "originalPrice" | "recommendedRetailPrice">) {
  return row.recommendedRetailPrice ?? row.originalPrice;
}

/** "" → null (use default); otherwise a markup between 0 and MAX, or NaN when invalid. */
function parseMarkupDraft(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= MAX_MARKUP_PCT ? parsed : Number.NaN;
}

/**
 * Mirrors the backend's computeRetailPrice: net × (1 + markup%), clamped to
 * [net, Airalo suggested]; with no markup at all it sells at suggested.
 */
function previewSellPrice(
  row: Pick<PricingRow, "originalPrice" | "recommendedRetailPrice">,
  markupDraft: string,
  defaultMarkupPct: number | null
): { sellPrice: number; capped: boolean } | null {
  const own = parseMarkupDraft(markupDraft);
  if (Number.isNaN(own)) return null;
  const cost = roundMoney(row.originalPrice);
  const cap = Math.max(cost, roundMoney(suggestedSellPrice(row)));
  const pct = own ?? defaultMarkupPct;
  if (pct == null) return { sellPrice: cap, capped: false };
  const uncapped = roundMoney(cost * (1 + pct / 100));
  return { sellPrice: Math.min(cap, Math.max(cost, uncapped)), capped: uncapped > cap };
}

function previewFinalPrice(sellPrice: number, draft: Draft): number | null {
  const discountValue = Number(draft.discountValue);
  if (!draft.discountEnabled) return roundUpToHalf(sellPrice);
  if (!Number.isFinite(discountValue) || discountValue < 0) return null;

  const delta = draft.discountType === "flat" ? discountValue : sellPrice * (discountValue / 100);
  const raw = draft.discountDirection === "increase" ? sellPrice + delta : sellPrice - delta;
  return Math.max(0, roundUpToHalf(raw));
}

function formatCapturedAt(value: string | null) {
  if (!value) return "never (snapshot fills on first catalog sync)";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function PricingTable({ provider }: { provider: PricingProvider }) {
  const isHub = provider === "esimhub";
  const supplier = isHub ? "eSIMHub" : "Airalo";
  const session = useAdminSession();
  const { token, handleUnauthorized } = session;

  const [packages, setPackages] = useState<PricingRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [rowFilter, setRowFilter] = useState<RowFilter>("all");

  // "Plan discount" on the insights holidays links here as /xpricing?q=<country>.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearch(q);
  }, []);
  const [page, setPage] = useState(1);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [bulkEnabled, setBulkEnabled] = useState(true);
  const [bulkType, setBulkType] = useState<DiscountType>("percentage");
  const [bulkValue, setBulkValue] = useState("10");
  const [bulkDirection, setBulkDirection] = useState<DiscountDirection>("decrease");
  const [isBulkApplying, setIsBulkApplying] = useState(false);
  const [bulkMarkupValue, setBulkMarkupValue] = useState("30");
  const [isBulkMarkupApplying, setIsBulkMarkupApplying] = useState(false);
  const [defaultMarkupPct, setDefaultMarkupPct] = useState<number | null>(null);
  const [defaultMarkupDraft, setDefaultMarkupDraft] = useState("");
  const [basePricesCapturedAt, setBasePricesCapturedAt] = useState<string | null>(null);
  const [isSavingDefault, setIsSavingDefault] = useState(false);
  const [isRefreshingBase, setIsRefreshingBase] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  async function loadPricing(nextToken = token, options?: { clearError?: boolean }) {
    if (!nextToken) return;
    setIsLoading(true);
    if (options?.clearError !== false) {
      setError("");
    }

    try {
      const response = await fetch(pricingListPath(provider), {
        headers: { Authorization: `Bearer ${nextToken}` },
        cache: "no-store"
      });
      const payload = (await response.json()) as PricingListPayload;

      if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Session expired. Sign in again.");
      }
      if (!response.ok || payload.status !== "success") {
        throw new Error(payload.message ?? "Could not load package pricing");
      }

      const rows = payload.data?.packages ?? [];
      const nextDefault = payload.data?.defaultMarkupPct ?? null;
      setDefaultMarkupPct(nextDefault);
      setDefaultMarkupDraft(nextDefault == null ? "" : String(nextDefault));
      setBasePricesCapturedAt(payload.data?.basePricesCapturedAt ?? null);
      setPackages(rows);
      setDrafts(Object.fromEntries(rows.map((row) => [row.packageId, toDraft(row)])));
      setSelectedIds(new Set());
    } catch (err) {
      if (options?.clearError !== false) {
        setError(err instanceof Error ? err.message : "Could not load package pricing");
      }
      setPackages([]);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (token) void loadPricing(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = packages.filter((row) => {
      const draft = drafts[row.packageId] ?? toDraft(row);
      const matchesSearch =
        !q ||
        row.title.toLowerCase().includes(q) ||
        (row.country ?? "").toLowerCase().includes(q) ||
        row.packageId.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      switch (rowFilter) {
        case "adjust":
          return draft.discountEnabled;
        case "trending":
          return draft.trending;
        case "discount-label":
          return draft.discountLabel;
        default:
          return true;
      }
    });
    return rows;
  }, [drafts, packages, rowFilter, search]);

  // Pagination only slices the filtered list; search/filter live in their own state, so changing
  // page never resets them. Changing search or filter jumps back to page 1.
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageRows = useMemo(() => filtered.slice(pageStart, pageStart + PAGE_SIZE), [filtered, pageStart]);

  /** All trending rows in their current draft order: the order the public site uses. */
  const trendingRows = useMemo(
    () =>
      packages
        .filter((row) => (drafts[row.packageId] ?? toDraft(row)).trending)
        .sort((a, b) => compareTrendingOrder(drafts, a, b)),
    [drafts, packages],
  );
  // Dirty when what the table shows is not what the backend has: an unsaved move, a newly ticked
  // package, or rows still on the display-only fallback order (saved trendingOrder is null).
  const orderDirty = useMemo(
    () => trendingRows.some((row, index) => !row.trending || (row.trendingOrder ?? null) !== index),
    [trendingRows],
  );

  const discountedCount = useMemo(() => packages.filter((row) => row.discountEnabled).length, [packages]);

  function updateDraft(packageId: string, patch: Partial<Draft>) {
    setDrafts((current) => ({ ...current, [packageId]: { ...current[packageId], ...patch } }));
  }

  function orderedTrendingRows() {
    return [...trendingRows];
  }

  function moveTrending(packageId: string, direction: -1 | 1) {
    const list = orderedTrendingRows();
    const from = list.findIndex((row) => row.packageId === packageId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= list.length) return;
    [list[from], list[to]] = [list[to], list[from]];
    setDrafts((current) => {
      const next = { ...current };
      list.forEach((row, index) => {
        next[row.packageId] = { ...(next[row.packageId] ?? toDraft(row)), trendingOrder: index };
      });
      return next;
    });
  }

  async function saveTrendingOrder() {
    const list = orderedTrendingRows();
    setIsSavingOrder(true);
    setError("");
    setNotice("");
    try {
      const updatedRows = new Map<string, PricingRow>();
      for (const [index, row] of list.entries()) {
        if ((row.trendingOrder ?? null) === index && row.trending) continue;
        const response = await fetch(`/bff/admin/packages/pricing/${encodeURIComponent(row.packageId)}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ trending: true, trendingOrder: index })
        });
        const payload = (await response.json()) as PricingRowPayload;
        if (response.status === 401) {
          handleUnauthorized();
          throw new Error("Session expired. Sign in again.");
        }
        if (!response.ok || payload.status !== "success" || !payload.data?.pricing) {
          throw new Error(payload.message ?? "Could not save trending order");
        }
        updatedRows.set(row.packageId, payload.data.pricing);
      }
      setPackages((current) => current.map((item) => updatedRows.get(item.packageId) ?? item));
      setDrafts((current) => {
        const next = { ...current };
        for (const [id, updated] of updatedRows) next[id] = { ...next[id], trendingOrder: updated.trendingOrder ?? null };
        return next;
      });
      setNotice("Trending order saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save trending order");
    } finally {
      setIsSavingOrder(false);
    }
  }

  async function removeTrending(packageId: string) {
    setSavingId(packageId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/bff/admin/packages/pricing/${encodeURIComponent(packageId)}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ trending: false, trendingOrder: null })
      });
      const payload = (await response.json()) as PricingRowPayload;
      if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Session expired. Sign in again.");
      }
      if (!response.ok || payload.status !== "success" || !payload.data?.pricing) {
        throw new Error(payload.message ?? "Could not remove from trending");
      }
      const updated = payload.data.pricing;
      setPackages((current) => current.map((item) => (item.packageId === packageId ? updated : item)));
      setDrafts((current) => ({ ...current, [packageId]: { ...current[packageId], trending: false, trendingOrder: null } }));
      setNotice(`Removed ${updated.title} from trending.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove from trending");
    } finally {
      setSavingId(null);
    }
  }

  function toggleSelected(packageId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(packageId)) next.delete(packageId);
      else next.add(packageId);
      return next;
    });
  }

  function toggleSelectAllVisible() {
    setSelectedIds((current) => {
      const allSelected = pageRows.every((row) => current.has(row.packageId));
      const next = new Set(current);
      for (const row of pageRows) {
        if (allSelected) next.delete(row.packageId);
        else next.add(row.packageId);
      }
      return next;
    });
  }

  async function saveRow(packageId: string) {
    const draft = drafts[packageId];
    const row = packages.find((item) => item.packageId === packageId);
    if (!draft || !row) return;

    const markupPct = parseMarkupDraft(draft.markup);
    const discountValue = Number(draft.discountValue);
    if (Number.isNaN(markupPct)) {
      setError(`Markup must be a number between 0 and ${MAX_MARKUP_PCT}, or empty to use the default.`);
      return;
    }
    if (draft.discountEnabled && (!Number.isFinite(discountValue) || discountValue < 0)) {
      setError("Discount value must be a number of 0 or more.");
      return;
    }

    setSavingId(packageId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/bff/admin/packages/pricing/${encodeURIComponent(packageId)}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          markupPct,
          discountEnabled: draft.discountEnabled,
          discountLabel: draft.discountLabel,
          trending: draft.trending,
          trendingOrder: draft.trending ? draft.trendingOrder : null,
          discountType: draft.discountType,
          discountValue,
          discountDirection: draft.discountDirection
        })
      });
      const payload = (await response.json()) as PricingRowPayload;

      if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Session expired. Sign in again.");
      }
      if (!response.ok || payload.status !== "success" || !payload.data?.pricing) {
        throw new Error(payload.message ?? "Could not save pricing");
      }

      const updated = payload.data.pricing;
      setPackages((current) => current.map((item) => (item.packageId === packageId ? updated : item)));
      setDrafts((current) => ({ ...current, [packageId]: toDraft(updated) }));
      setNotice(`Saved ${updated.title}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save pricing");
    } finally {
      setSavingId(null);
    }
  }

  async function applyBulkDiscount(scope: "selected" | "all") {
    if (scope === "selected" && selectedIds.size === 0) {
      setError("Select at least one package first.");
      return;
    }

    const value = Number(bulkValue);
    if (bulkEnabled && (!Number.isFinite(value) || value < 0)) {
      setError("Enter a valid discount value.");
      return;
    }

    setIsBulkApplying(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/bff/admin/packages/pricing/bulk-discount", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(
          withProvider(
            {
              packageIds: scope === "all" ? "all" : Array.from(selectedIds),
              discountEnabled: bulkEnabled,
              discountType: bulkType,
              discountValue: bulkEnabled ? value : 0,
              discountDirection: bulkDirection
            },
            provider
          )
        )
      });
      const payload = (await response.json()) as BulkDiscountPayload;

      if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Session expired. Sign in again.");
      }
      if (!response.ok || payload.status !== "success") {
        throw new Error(payload.message ?? "Could not apply bulk discount");
      }

      setNotice(`Applied discount to ${payload.data?.updatedCount ?? 0} package(s).`);
      await loadPricing();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not apply bulk discount");
    } finally {
      setIsBulkApplying(false);
    }
  }

  async function applyBulkMarkup(scope: "selected" | "all", clear = false) {
    if (scope === "selected" && selectedIds.size === 0) {
      setError("Select at least one package first.");
      return;
    }

    const markupPct = clear ? null : parseMarkupDraft(bulkMarkupValue);
    if (!clear && (markupPct == null || Number.isNaN(markupPct))) {
      setError(`Enter a markup between 0 and ${MAX_MARKUP_PCT}.`);
      return;
    }

    setIsBulkMarkupApplying(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/bff/admin/packages/pricing/bulk-markup", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(
          withProvider({ packageIds: scope === "all" ? "all" : Array.from(selectedIds), markupPct }, provider)
        )
      });
      const payload = (await response.json()) as BulkMarkupPayload;

      if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Session expired. Sign in again.");
      }
      if (!response.ok || payload.status !== "success") {
        throw new Error(payload.message ?? "Could not apply bulk markup");
      }

      const updatedCount = payload.data?.updatedCount ?? 0;
      const cappedCount = payload.data?.cappedCount ?? 0;
      const label = markupPct == null ? "Cleared markup (now default)" : `Set markup to ${formatPct(markupPct)}`;
      const capNote = cappedCount > 0 ? ` (${cappedCount} capped at ${supplier} suggested sell)` : "";
      setNotice(`${label} on ${updatedCount} package(s)${capNote}.`);
      await loadPricing(token, { clearError: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not apply bulk markup");
    } finally {
      setIsBulkMarkupApplying(false);
    }
  }

  async function saveDefaultMarkup() {
    const next = parseMarkupDraft(defaultMarkupDraft);
    if (Number.isNaN(next)) {
      setError(`Default markup must be a number between 0 and ${MAX_MARKUP_PCT}, or empty for none.`);
      return;
    }

    setIsSavingDefault(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/bff/admin/pricing/settings", {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ defaultMarkupPct: next })
      });
      const payload = (await response.json()) as PricingSettingsPayload;

      if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Session expired. Sign in again.");
      }
      if (!response.ok || payload.status !== "success") {
        throw new Error(payload.message ?? "Could not save default markup");
      }

      setNotice(next == null ? "Default markup cleared." : `Default markup set to ${formatPct(next)}.`);
      await loadPricing(token, { clearError: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save default markup");
    } finally {
      setIsSavingDefault(false);
    }
  }

  async function refreshBasePrices() {
    setIsRefreshingBase(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/bff/admin/packages/pricing/refresh-base", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      const payload = (await response.json()) as RefreshBasePayload;

      if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Session expired. Sign in again.");
      }
      if (!response.ok || payload.status !== "success") {
        throw new Error(payload.message ?? "Could not refresh prices from Airalo");
      }

      setNotice(`Pulled Airalo's latest prices for ${payload.data?.packageCount ?? 0} package(s).`);
      await loadPricing(token, { clearError: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not refresh prices from Airalo");
    } finally {
      setIsRefreshingBase(false);
    }
  }

  async function resetPricing(packageIds: "all" | string[]) {
    if (packageIds !== "all" && packageIds.length === 0) {
      setError("Select at least one package first.");
      return;
    }

    setIsResetting(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/bff/admin/packages/pricing/reset", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(withProvider({ packageIds }, provider))
      });
      const payload = (await response.json()) as ResetPricingPayload;

      if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Session expired. Sign in again.");
      }
      if (!response.ok || payload.status !== "success") {
        throw new Error(payload.message ?? "Could not reset package pricing");
      }

      setNotice(`Reset ${payload.data?.resetCount ?? 0} package(s) to the default markup.`);
      await loadPricing();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset package pricing");
    } finally {
      setIsResetting(false);
    }
  }

  return (
    <>
      <AdminNav />
      <div className="min-h-screen bg-cloud px-6 py-7 md:px-9">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-cyanDeep">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-cyan shadow-[0_0_8px_#00d9f5]" />
              Admin · Live
            </p>
            <h1 className="mt-1 font-display text-[26px] font-black tracking-tight text-midnight md:text-[30px]">
              {isHub ? "eSIMHub pricing" : "Price management"}
            </h1>
            {isHub ? (
              <p className="mt-1 text-sm font-semibold text-muted">
                Buy price is what eSIMHub charges us. The price cap (suggested sell) comes from the eSIMHub retail
                markup set on <a className="font-bold text-cyanDeep underline" href="/xsuppliery">/xsuppliery</a>.
              </p>
            ) : null}
            {!isHub ? (
            <p className="mt-1 text-sm font-semibold text-muted">
              Buy price is what Airalo charges us, frozen weekly (Monday 03:00). Sell price is buy price plus the
              markup % (the package&apos;s own, or the default), capped at Airalo&apos;s suggested sell. Price is
              the final marketplace amount after adjustments, rounded up to .00/.50.
            </p>
            ) : null}
          </div>
          {token ? (
            <div className="flex gap-2">
              <button
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-xs font-bold text-midnight shadow-sm transition hover:border-cyan disabled:opacity-50"
                disabled={isLoading}
                onClick={() => void loadPricing()}
                type="button"
              >
                <RefreshCw aria-hidden="true" size={14} />
                {isLoading ? "Loading..." : "Refresh"}
              </button>
              <button
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-midnight to-ink px-4 text-xs font-bold text-aqua shadow-glow transition hover:opacity-90"
                onClick={session.logout}
                type="button"
              >
                <LogOut aria-hidden="true" size={14} />
                Logout
              </button>
            </div>
          ) : null}
        </div>

        {!token ? (
          <AdminLoginCard
            email={session.email}
            error={session.error}
            isLoggingIn={session.isLoggingIn}
            onSubmit={session.login}
            password={session.password}
            setEmail={session.setEmail}
            setPassword={session.setPassword}
          />
        ) : (
          <div className="grid min-w-0 gap-5">
            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                {error}
              </div>
            ) : null}
            {notice ? (
              <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-bold text-green-700">
                {notice}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="relative overflow-hidden rounded-2xl border border-line bg-white p-4 shadow-card">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[radial-gradient(circle,rgba(0,217,245,0.14),transparent_70%)]"
                />
                <p className="text-[10px] font-black uppercase tracking-wide text-muted">Total packages</p>
                <p className="mt-1 font-display text-2xl font-black text-midnight">{packages.length}</p>
              </div>
              <div className="relative overflow-hidden rounded-2xl border border-line bg-white p-4 shadow-card">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[radial-gradient(circle,rgba(0,217,245,0.14),transparent_70%)]"
                />
                <p className="text-[10px] font-black uppercase tracking-wide text-muted">With discount</p>
                <p className="mt-1 font-display text-2xl font-black text-midnight">{discountedCount}</p>
              </div>
              <div className="relative overflow-hidden rounded-2xl border border-line bg-white p-4 shadow-card">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[radial-gradient(circle,rgba(0,217,245,0.14),transparent_70%)]"
                />
                <p className="text-[10px] font-black uppercase tracking-wide text-muted">Selected</p>
                <p className="mt-1 font-display text-2xl font-black text-midnight">{selectedIds.size}</p>
              </div>
            </div>

            <section className="rounded-2xl border border-line bg-white shadow-card" id="trending-order">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-5 py-3.5">
                <div>
                  <h2 className="text-[11px] font-black uppercase tracking-wide text-muted">Trending order</h2>
                  <p className="mt-1 text-xs text-muted">
                    Row 1 is shown first in &ldquo;Trending now&rdquo; on the public site. Tick Trending on a
                    package in the table below to add it here.
                  </p>
                </div>
                <button
                  className="h-10 rounded-xl bg-midnight px-4 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-50"
                  disabled={!orderDirty || isSavingOrder}
                  onClick={() => void saveTrendingOrder()}
                  type="button"
                >
                  {isSavingOrder ? "Saving…" : "Save order"}
                </button>
              </div>
              <div className="max-w-full overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-[#f8fdfe]">
                      <th className="w-12 px-5 py-3 text-[10px] font-black uppercase tracking-wide text-muted">#</th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">Coverage</th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">Package</th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">Validity</th>
                      <th className="px-5 py-3 text-right text-[10px] font-black uppercase tracking-wide text-muted">
                        Order
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {trendingRows.map((row, index) => (
                      <tr className="border-t border-line/60" key={row.packageId}>
                        <td className="px-5 py-3 text-xs font-black text-muted">{index + 1}</td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            {row.flagUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img alt="" className="h-4 w-6 rounded-sm object-cover" src={row.flagUrl} />
                            ) : null}
                            <p className="font-bold text-midnight">{row.country ?? "N/A"}</p>
                          </div>
                          <p className="text-xs text-muted">{row.packageId}</p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-midnight">{row.dataLabel}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-midnight">{row.durationDays} days</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              aria-label="Move up"
                              className="h-8 w-8 rounded-lg border border-line text-xs font-bold text-midnight transition hover:border-cyan disabled:opacity-40"
                              disabled={index === 0}
                              onClick={() => moveTrending(row.packageId, -1)}
                              type="button"
                            >
                              ↑
                            </button>
                            <button
                              aria-label="Move down"
                              className="h-8 w-8 rounded-lg border border-line text-xs font-bold text-midnight transition hover:border-cyan disabled:opacity-40"
                              disabled={index === trendingRows.length - 1}
                              onClick={() => moveTrending(row.packageId, 1)}
                              type="button"
                            >
                              ↓
                            </button>
                            <button
                              className="h-8 rounded-lg border border-red-200 px-2 text-xs font-black text-red-700 transition hover:border-red-400 disabled:opacity-50"
                              disabled={savingId === row.packageId}
                              onClick={() => void removeTrending(row.packageId)}
                              type="button"
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {trendingRows.length === 0 ? (
                      <tr>
                        <td className="px-5 py-6 text-center font-bold text-muted" colSpan={5}>
                          {isLoading ? "Loading…" : "No trending packages yet"}
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
              <h2 className="text-[11px] font-black uppercase tracking-wide text-muted">Pricing basis</h2>
              <div className="mt-3 grid gap-3 md:grid-cols-6 md:items-end">
                {isHub ? (
                  <div className="text-xs font-semibold text-muted md:col-span-4">
                    Default markup %
                    <p className="mt-1 text-sm font-bold text-midnight">
                      {defaultMarkupPct == null ? "none" : formatPct(defaultMarkupPct)}
                    </p>
                    <p className="mt-1">
                      Shared with Airalo — change it on <a className="font-bold text-cyanDeep underline" href="/xpricing">/xpricing</a>
                    </p>
                  </div>
                ) : null}
                {!isHub ? (
                <label className="text-xs font-bold text-muted md:col-span-2">
                  Default markup %
                  <input
                    className="mt-1 h-10 w-full rounded-xl border border-line px-2 text-sm font-normal text-midnight"
                    inputMode="decimal"
                    onChange={(event) => setDefaultMarkupDraft(event.target.value)}
                    placeholder="none — sells at Airalo suggested"
                    value={defaultMarkupDraft}
                  />
                </label>
                ) : null}
                {!isHub ? (
                <button
                  className="h-10 rounded-xl bg-gradient-to-r from-midnight to-ink px-4 text-xs font-black text-aqua shadow-glow transition hover:opacity-90 disabled:opacity-50"
                  disabled={isSavingDefault}
                  onClick={() => void saveDefaultMarkup()}
                  type="button"
                >
                  {isSavingDefault ? "Saving..." : "Save default"}
                </button>
                ) : null}
                {!isHub ? (
                <div className="text-xs font-semibold text-muted md:col-span-2">
                  Airalo prices last updated
                  <p className="mt-1 text-sm font-bold text-midnight">{formatCapturedAt(basePricesCapturedAt)}</p>
                </div>
                ) : null}
                {!isHub ? (
                <button
                  className="h-10 rounded-xl border border-line bg-white px-4 text-xs font-bold text-midnight shadow-sm transition hover:border-cyan disabled:opacity-50"
                  disabled={isRefreshingBase}
                  onClick={() => void refreshBasePrices()}
                  type="button"
                >
                  {isRefreshingBase ? "Refreshing..." : "Refresh prices now"}
                </button>
                ) : null}
              </div>
              {!isHub ? (
              <p className="mt-3 text-xs font-semibold text-muted">
                Applies to every package without its own markup
                {defaultMarkupPct == null ? " (none set: those packages sell at Airalo's suggested price)" : ` (now ${formatPct(defaultMarkupPct)})`}.
                Airalo prices refresh automatically every Monday at 03:00; &ldquo;Refresh prices now&rdquo; pulls them
                immediately and may move every price.
              </p>
              ) : null}
            </section>

            <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
              <h2 className="text-[11px] font-black uppercase tracking-wide text-muted">Bulk discount</h2>
              <div className="mt-3 grid gap-3 md:grid-cols-6 md:items-end">
                <label className="flex items-center gap-2 text-sm font-bold text-midnight">
                  <input
                    checked={bulkEnabled}
                    onChange={(event) => setBulkEnabled(event.target.checked)}
                    type="checkbox"
                  />
                  Enable adjustment
                </label>
                <label className="text-xs font-bold text-muted">
                  Direction
                  <select
                    className="mt-1 h-10 w-full rounded-xl border border-line px-2 text-sm font-normal text-midnight disabled:opacity-50"
                    disabled={!bulkEnabled}
                    onChange={(event) => setBulkDirection(event.target.value as DiscountDirection)}
                    value={bulkDirection}
                  >
                    <option value="decrease">Decrease (discount)</option>
                    <option value="increase">Increase (markup)</option>
                  </select>
                </label>
                <label className="text-xs font-bold text-muted">
                  Type
                  <select
                    className="mt-1 h-10 w-full rounded-xl border border-line px-2 text-sm font-normal text-midnight disabled:opacity-50"
                    disabled={!bulkEnabled}
                    onChange={(event) => setBulkType(event.target.value as DiscountType)}
                    value={bulkType}
                  >
                    <option value="percentage">Percentage</option>
                    <option value="flat">Flat amount</option>
                  </select>
                </label>
                <label className="text-xs font-bold text-muted">
                  Value
                  <input
                    className="mt-1 h-10 w-full rounded-xl border border-line px-2 text-sm font-normal text-midnight disabled:opacity-50"
                    disabled={!bulkEnabled}
                    inputMode="decimal"
                    onChange={(event) => setBulkValue(event.target.value)}
                    value={bulkValue}
                  />
                </label>
                <button
                  className="h-10 rounded-xl bg-gradient-to-r from-midnight to-ink px-4 text-xs font-black text-aqua shadow-glow transition hover:opacity-90 disabled:opacity-50"
                  disabled={isBulkApplying}
                  onClick={() => void applyBulkDiscount("selected")}
                  type="button"
                >
                  Apply to selected ({selectedIds.size})
                </button>
                <button
                  className="h-10 rounded-xl border border-red-200 bg-white px-4 text-xs font-black text-red-700 transition hover:border-red-400 disabled:opacity-50"
                  disabled={isBulkApplying}
                  onClick={() => void applyBulkDiscount("all")}
                  type="button"
                >
                  Apply to ALL packages
                </button>
              </div>
              <p className="mt-3 text-xs font-semibold text-muted">
                Bulk discount only changes the adjustment fields — markups are left as they are.
              </p>
            </section>

            <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
              <h2 className="text-[11px] font-black uppercase tracking-wide text-muted">Bulk markup</h2>
              <div className="mt-3 grid gap-3 md:grid-cols-6 md:items-end">
                <label className="text-xs font-bold text-muted">
                  Markup %
                  <input
                    className="mt-1 h-10 w-full rounded-xl border border-line px-2 text-sm font-normal text-midnight"
                    inputMode="decimal"
                    onChange={(event) => setBulkMarkupValue(event.target.value)}
                    placeholder="30"
                    value={bulkMarkupValue}
                  />
                </label>
                <button
                  className="h-10 rounded-xl bg-gradient-to-r from-midnight to-ink px-4 text-xs font-black text-aqua shadow-glow transition hover:opacity-90 disabled:opacity-50"
                  disabled={isBulkMarkupApplying}
                  onClick={() => void applyBulkMarkup("selected")}
                  type="button"
                >
                  {isBulkMarkupApplying ? "Applying…" : `Apply to selected (${selectedIds.size})`}
                </button>
                <button
                  className="h-10 rounded-xl border border-red-200 bg-white px-4 text-xs font-black text-red-700 transition hover:border-red-400 disabled:opacity-50"
                  disabled={isBulkMarkupApplying}
                  onClick={() => void applyBulkMarkup("all")}
                  type="button"
                >
                  {isBulkMarkupApplying ? "Applying…" : "Apply to ALL packages"}
                </button>
                <button
                  className="h-10 rounded-xl border border-line bg-white px-4 text-xs font-bold text-midnight shadow-sm transition hover:border-cyan disabled:opacity-50"
                  disabled={isBulkMarkupApplying}
                  onClick={() => void applyBulkMarkup("selected", true)}
                  type="button"
                >
                  Use default for selected
                </button>
              </div>
              <p className="mt-3 text-xs font-semibold text-muted">
                Sets each target package&apos;s own markup. Sell price = buy price × (1 + markup), capped at {supplier}&apos;s
                suggested sell. Adjustment fields are left unchanged.
              </p>
            </section>

            <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
              <h2 className="text-[11px] font-black uppercase tracking-wide text-muted">Reset to default</h2>
              <p className="mt-1 text-xs font-semibold text-muted">
                Clears a package&apos;s own markup and adjustment, so it goes back to the default markup with no
                adjustment.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  className="h-10 rounded-xl border border-line bg-white px-4 text-xs font-bold text-midnight shadow-sm transition hover:border-cyan disabled:opacity-50"
                  disabled={isResetting}
                  onClick={() => void resetPricing(Array.from(selectedIds))}
                  type="button"
                >
                  {isResetting ? "Resetting..." : `Reset selected (${selectedIds.size})`}
                </button>
                <button
                  className="h-10 rounded-xl border border-red-200 bg-white px-4 text-xs font-black text-red-700 transition hover:border-red-400 disabled:opacity-50"
                  disabled={isResetting}
                  onClick={() => void resetPricing("all")}
                  type="button"
                >
                  {isResetting ? "Resetting..." : "Reset ALL to default"}
                </button>
              </div>
            </section>

            <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-5 py-3.5">
                <div className="flex w-full max-w-2xl flex-wrap items-center gap-2">
                  <input
                    className="h-10 min-w-[240px] flex-1 rounded-xl border border-line px-3.5 text-sm outline-none transition focus:border-cyan"
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder="Search by title, country, or package id"
                    value={search}
                  />
                  <select
                    className="h-10 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-midnight outline-none transition focus:border-cyan"
                    onChange={(event) => {
                      setRowFilter(event.target.value as RowFilter);
                      setPage(1);
                    }}
                    value={rowFilter}
                  >
                    <option value="all">All rows</option>
                    <option value="adjust">Adjust on</option>
                    <option value="trending">Trending on</option>
                    <option value="discount-label">Discount label on</option>
                  </select>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-xs font-bold text-muted">
                    Showing {pageStart + (pageRows.length ? 1 : 0)}–{pageStart + pageRows.length} of {filtered.length}
                    {filtered.length !== packages.length ? ` (${packages.length} total)` : ""}
                  </p>
                </div>
              </div>
              <div className="max-w-full overflow-x-auto overscroll-x-contain">
                <table className="w-max min-w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-[#f8fdfe]">
                      <th className="px-5 py-3">
                        <input
                          checked={pageRows.length > 0 && pageRows.every((row) => selectedIds.has(row.packageId))}
                          onChange={toggleSelectAllVisible}
                          type="checkbox"
                        />
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Coverage
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Type
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Network
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Package
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Validity
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Buy price (weekly)
                      </th>
                      {isHub ? (
                        <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                          Cost (USD)
                        </th>
                      ) : null}
                      {isHub ? (
                        <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                          For sale
                        </th>
                      ) : null}
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Pok
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Suggested sell
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Markup %
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Sell price
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Profit
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Adjustment
                      </th>
                      <th className="px-3 py-3 text-[10px] font-black uppercase tracking-wide text-muted">
                        Price
                      </th>
                      <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wide text-muted">Save</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((row) => {
                      const draft = drafts[row.packageId] ?? toDraft(row);
                      const sell = previewSellPrice(row, draft.markup, defaultMarkupPct);
                      const sellPrice = sell?.sellPrice ?? null;
                      const preview = sellPrice == null ? null : previewFinalPrice(sellPrice, draft);
                      const markupInvalid = sell == null;
                      const discounted =
                        draft.discountEnabled &&
                        preview != null &&
                        sellPrice != null &&
                        preview !== sellPrice;

                      return (
                        <tr className="border-t border-line/60 align-top hover:bg-[#fbfeff]" key={row.packageId}>
                          <td className="px-5 py-3">
                            <input
                              checked={selectedIds.has(row.packageId)}
                              onChange={() => toggleSelected(row.packageId)}
                              type="checkbox"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2">
                              {row.flagUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img alt="" className="h-4 w-6 rounded-sm object-cover" src={row.flagUrl} />
                              ) : null}
                              <p className="font-bold text-midnight">{row.country ?? "N/A"}</p>
                            </div>
                            <p className="text-xs text-muted">{row.packageId}</p>
                          </td>
                          <td className="px-3 py-3 text-muted" title={row.type}>
                            <Cpu aria-hidden="true" size={18} />
                          </td>
                          <td className="px-3 py-3 text-midnight">{row.network ?? "N/A"}</td>
                          <td className="whitespace-nowrap px-3 py-3 text-midnight">{row.dataLabel}</td>
                          <td className="whitespace-nowrap px-3 py-3 text-midnight">{row.durationDays} days</td>
                          <td className="whitespace-nowrap px-3 py-3 text-muted" title={`What ${supplier} charges us for this package`}>
                            {formatPrice(row.originalPrice)}
                          </td>
                          {isHub ? (
                            <td className="whitespace-nowrap px-3 py-3 text-muted" title="What eSIMHub charges us in USD">
                              {row.providerCostUsd == null ? "—" : formatUsd(row.providerCostUsd)}
                            </td>
                          ) : null}
                          {isHub ? (
                            <td className="px-3 py-3 text-midnight">
                              {row.sellable === false ? (
                                <>
                                  <span className="font-bold text-red-700">No</span>
                                  {row.blockedReason ? (
                                    <p className="text-xs text-muted">{row.blockedReason}</p>
                                  ) : null}
                                </>
                              ) : (
                                <span className="font-bold text-emerald-700">Yes</span>
                              )}
                            </td>
                          ) : null}
                          <td
                            className="whitespace-nowrap px-3 py-3 text-muted"
                            title="Fixed Pokpay fee"
                          >
                            {formatPrice(POK_FEE)}
                          </td>
                          <td
                            className="whitespace-nowrap px-3 py-3 text-muted"
                            title={isHub ? "Buy price plus the eSIMHub retail markup" : "Airalo recommended retail price"}
                          >
                            {formatPrice(row.recommendedRetailPrice ?? row.originalPrice)}
                          </td>
                          <td className="px-3 py-3">
                            <input
                              className={`h-9 w-20 rounded-lg border px-2 text-sm outline-none focus:border-cyan ${
                                markupInvalid ? "border-red-400 text-red-600" : "border-line text-midnight"
                              }`}
                              inputMode="decimal"
                              onChange={(event) => updateDraft(row.packageId, { markup: event.target.value })}
                              placeholder={defaultMarkupPct == null ? "—" : String(defaultMarkupPct)}
                              title="Empty = use the default markup"
                              value={draft.markup}
                            />
                            {draft.markup.trim() === "" ? (
                              <p className="mt-1 text-[10px] font-bold text-muted">default</p>
                            ) : null}
                          </td>
                          <td
                            className="whitespace-nowrap px-3 py-3 font-bold text-midnight"
                            title={`Buy × (1 + markup), capped at suggested ${formatPrice(suggestedSellPrice(row))}`}
                          >
                            {sellPrice == null ? "—" : formatPrice(sellPrice)}
                            {sell?.capped ? (
                              <span className="ml-1.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-800">
                                capped
                              </span>
                            ) : null}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-midnight" title="Sell price − buy price">
                            {sellPrice == null ? "—" : formatPrice(roundMoney(sellPrice - row.originalPrice))}
                          </td>
                          <td className="px-3 py-3">
                            <label className="flex items-center gap-1.5 whitespace-nowrap text-xs font-bold text-midnight">
                              <input
                                checked={draft.discountEnabled}
                                onChange={(event) =>
                                  updateDraft(row.packageId, { discountEnabled: event.target.checked })
                                }
                                type="checkbox"
                              />
                              Adjust
                            </label>
                            <label className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-xs font-bold text-midnight">
                              <input
                                checked={draft.discountLabel}
                                onChange={(event) =>
                                  updateDraft(row.packageId, { discountLabel: event.target.checked })
                                }
                                type="checkbox"
                              />
                              Discount label
                            </label>
                            <label className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-xs font-bold text-midnight">
                              <input
                                checked={draft.trending}
                                onChange={(event) =>
                                  updateDraft(row.packageId, { trending: event.target.checked })
                                }
                                type="checkbox"
                              />
                              Trending
                            </label>
                            <div className="mt-1.5 flex gap-1">
                              <select
                                className="h-9 rounded-lg border border-line px-1 text-xs disabled:opacity-50"
                                disabled={!draft.discountEnabled}
                                onChange={(event) =>
                                  updateDraft(row.packageId, {
                                    discountDirection: event.target.value as DiscountDirection
                                  })
                                }
                                value={draft.discountDirection}
                              >
                                <option value="decrease">−</option>
                                <option value="increase">+</option>
                              </select>
                              <select
                                className="h-9 rounded-lg border border-line px-1 text-xs disabled:opacity-50"
                                disabled={!draft.discountEnabled}
                                onChange={(event) =>
                                  updateDraft(row.packageId, { discountType: event.target.value as DiscountType })
                                }
                                value={draft.discountType}
                              >
                                <option value="percentage">%</option>
                                <option value="flat">flat</option>
                              </select>
                              <input
                                className="h-9 w-16 rounded-lg border border-line px-2 text-xs disabled:opacity-50"
                                disabled={!draft.discountEnabled}
                                inputMode="decimal"
                                onChange={(event) => updateDraft(row.packageId, { discountValue: event.target.value })}
                                value={draft.discountValue}
                              />
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            {preview == null ? (
                              "—"
                            ) : discounted ? (
                              <span className="flex flex-col leading-tight">
                                <span className="text-xs text-muted line-through">
                                  {formatPrice(sellPrice!)}
                                </span>
                                <span className="font-black text-midnight">{formatPrice(preview)}</span>
                              </span>
                            ) : (
                              <span className="font-black text-midnight">{formatPrice(preview)}</span>
                            )}
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex gap-1.5">
                              <button
                                className="h-9 rounded-lg bg-gradient-to-r from-midnight to-ink px-3 text-xs font-black text-aqua shadow-sm transition hover:opacity-90 disabled:opacity-50"
                                disabled={savingId === row.packageId}
                                onClick={() => void saveRow(row.packageId)}
                                type="button"
                              >
                                {savingId === row.packageId ? "Saving..." : "Save"}
                              </button>
                              <button
                                className="h-9 rounded-lg border border-line px-3 text-xs font-bold text-midnight transition hover:border-cyan disabled:opacity-50"
                                disabled={isResetting}
                                onClick={() => void resetPricing([row.packageId])}
                                type="button"
                              >
                                Reset
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filtered.length === 0 ? (
                      <tr>
                        <td className="px-5 py-8 text-center font-bold text-muted" colSpan={isHub ? 17 : 15}>
                          {isLoading
                            ? "Loading packages..."
                            : isHub && packages.length === 0
                              ? "No eSIMHub plans yet. Add the API key and allow a country on /xsuppliery."
                              : "No packages found"}
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 px-5 py-3">
                <p className="text-xs font-bold text-muted">
                  Page {safePage} of {totalPages} · {PAGE_SIZE} per page
                </p>
                <div className="flex items-center gap-2">
                  <button
                    className="h-9 rounded-lg border border-line px-3 text-xs font-bold text-midnight transition hover:border-cyan disabled:opacity-40"
                    disabled={safePage <= 1}
                    onClick={() => setPage(safePage - 1)}
                    type="button"
                  >
                    Previous
                  </button>
                  <button
                    className="h-9 rounded-lg border border-line px-3 text-xs font-bold text-midnight transition hover:border-cyan disabled:opacity-40"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage(safePage + 1)}
                    type="button"
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
