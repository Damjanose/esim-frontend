"use client";

import { useEffect, useRef, useState } from "react";
import { LogOut, RefreshCw } from "lucide-react";
import { AdminNav } from "../AdminNav";
import { AdminLoginCard } from "../AdminLoginCard";
import { useAdminSession } from "../useAdminSession";
import { buildReferralsPath } from "./referrals-query";

type ReferralSettings = {
  /** The API still returns this (always true); the page ignores it. */
  enabled?: boolean;
  friendDiscountPct: number;
  cashbackPct: number;
  holdDays: number;
  maxCreditSharePct: number;
  expiryMonths: number;
  monthlyRewardLimit: number;
};

type ReferralStatus = "Pending" | "Available" | "Cancelled" | "Blocked";

type Referral = {
  id: string;
  code: string;
  referrerEmail: string;
  friendEmail: string;
  friendPaidCents: number;
  cashbackCents: number;
  status: ReferralStatus;
  blockedReason: string | null;
  availableAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
};

type ReferrerSummary = {
  referrerEmail: string;
  code: string | null;
  friends: number;
  blockedOrCancelled: number;
  earnedCents: number;
  pendingCents: number;
  availableCents: number;
  usedCents: number;
  expiredCents: number;
  lastReferralAt: string;
};

type ReferrersPayload = { status?: string; data?: { items: ReferrerSummary[] }; message?: string };

type ReferralPage = { items: Referral[]; nextCursor: string | null };

type SettingsPayload = { status?: string; data?: ReferralSettings; message?: string };
type ReferralPagePayload = { status?: string; data?: ReferralPage; message?: string };
type CancelPayload = { status?: string; data?: { id: string; status: string }; message?: string };

/** Form state: numbers as strings so a half-typed value doesn't snap back. */
type Draft = {
  friendDiscountPct: string;
  cashbackPct: string;
  holdDays: string;
  maxCreditSharePct: string;
  expiryMonths: string;
  monthlyRewardLimit: string;
};

type NumberKey = Exclude<keyof ReferralSettings, "enabled">;

/** Same inclusive limits as the backend's referralSettings.service.ts. */
const NUMBER_FIELDS: Array<{ key: NumberKey; label: string; hint: string; min: number; max: number }> = [
  { key: "friendDiscountPct", label: "Friend discount %", hint: "Off the friend's first purchase", min: 0, max: 30 },
  { key: "cashbackPct", label: "Cashback %", hint: "Credit paid to the referrer", min: 0, max: 30 },
  { key: "holdDays", label: "Hold days", hint: "Before cashback can be used", min: 0, max: 60 },
  { key: "maxCreditSharePct", label: "Max credit share %", hint: "Most of one purchase credit can pay", min: 1, max: 100 },
  { key: "expiryMonths", label: "Credit expires after (months)", hint: "From the moment it becomes usable", min: 1, max: 36 },
  { key: "monthlyRewardLimit", label: "Monthly reward limit", hint: "Rewards per month", min: 0, max: 1000 }
];

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "Pending", label: "Pending" },
  { value: "Available", label: "Available" },
  { value: "Cancelled", label: "Cancelled" },
  { value: "Blocked", label: "Blocked" }
];

const STATUS_CLASSES: Record<ReferralStatus, string> = {
  Pending: "border-cyan/40 bg-[rgba(0,217,245,0.08)] text-cyanDeep",
  Available: "border-green-200 bg-green-50 text-green-700",
  Cancelled: "border-line bg-cloud text-muted",
  Blocked: "border-red-200 bg-red-50 text-red-700"
};

class AdminRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function toDraft(settings: ReferralSettings): Draft {
  return {
    friendDiscountPct: String(settings.friendDiscountPct),
    cashbackPct: String(settings.cashbackPct),
    holdDays: String(settings.holdDays),
    maxCreditSharePct: String(settings.maxCreditSharePct),
    expiryMonths: String(settings.expiryMonths),
    monthlyRewardLimit: String(settings.monthlyRewardLimit)
  };
}

function formatDay(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(value));
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function formatEuro(cents: number) {
  return new Intl.NumberFormat("en", { style: "currency", currency: "EUR" }).format(cents / 100);
}

export default function AdminReferralProgramPage() {
  const session = useAdminSession();
  const { token, handleUnauthorized } = session;

  const [draft, setDraft] = useState<Draft | null>(null);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [referrers, setReferrers] = useState<ReferrerSummary[]>([]);
  const [referrersLoaded, setReferrersLoaded] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [referrerFilter, setReferrerFilter] = useState("");
  const listRef = useRef<HTMLElement | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function adminFetch<T>(path: string, init: RequestInit = {}, nextToken = token): Promise<T> {
    const response = await fetch(path, {
      ...init,
      headers: { Authorization: `Bearer ${nextToken}`, "Content-Type": "application/json" },
      cache: "no-store"
    });
    const payload = (await response.json()) as { status?: string; message?: string };
    if (response.status === 401) {
      handleUnauthorized();
      throw new Error("Session expired. Sign in again.");
    }
    if (!response.ok || payload.status !== "success") {
      throw new AdminRequestError(payload.message ?? "Request failed", response.status);
    }
    return payload as T;
  }

  async function fetchReferralPage(filter: string, referrer: string, cursor: string | null, nextToken = token) {
    const path = buildReferralsPath({ status: filter, referrer, cursor });
    const payload = await adminFetch<ReferralPagePayload>(path, {}, nextToken);
    return { items: payload.data?.items ?? [], nextCursor: payload.data?.nextCursor ?? null };
  }

  async function refreshList(filter = statusFilter, referrer = referrerFilter) {
    const page = await fetchReferralPage(filter, referrer, null);
    setReferrals(page.items);
    setNextCursor(page.nextCursor);
  }

  async function load(nextToken = token) {
    if (!nextToken) return;
    setIsLoading(true);
    setError("");
    try {
      const [settingsPayload, page, referrersPayload] = await Promise.all([
        adminFetch<SettingsPayload>("/bff/admin/referrals/settings", {}, nextToken),
        fetchReferralPage(statusFilter, referrerFilter, null, nextToken),
        adminFetch<ReferrersPayload>("/bff/admin/referrals/referrers", {}, nextToken)
      ]);
      setReferrers(referrersPayload.data?.items ?? []);
      setReferrersLoaded(true);
      if (!settingsPayload.data) throw new Error("Could not load the referral program");
      setDraft(toDraft(settingsPayload.data));
      setReferrals(page.items);
      setNextCursor(page.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the referral program");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (token) void load(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function changeFilter(value: string) {
    setStatusFilter(value);
    setConfirmId(null);
    setError("");
    setIsLoading(true);
    try {
      await refreshList(value);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load referrals");
    } finally {
      setIsLoading(false);
    }
  }

  async function changeReferrer(value: string) {
    setReferrerFilter(value);
    setConfirmId(null);
    setError("");
    setIsLoading(true);
    try {
      await refreshList(statusFilter, value);
      if (value) listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load referrals");
    } finally {
      setIsLoading(false);
    }
  }

  async function loadMore() {
    if (!nextCursor) return;
    setIsLoadingMore(true);
    setError("");
    try {
      const page = await fetchReferralPage(statusFilter, referrerFilter, nextCursor);
      setReferrals((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load more referrals");
    } finally {
      setIsLoadingMore(false);
    }
  }

  async function save() {
    if (!draft) return;
    const numbers: Record<string, number> = {};
    for (const field of NUMBER_FIELDS) {
      const value = Number(draft[field.key]);
      if (draft[field.key].trim() === "" || !Number.isInteger(value) || value < field.min || value > field.max) {
        setError(`${field.label} must be a whole number from ${field.min} to ${field.max}.`);
        return;
      }
      numbers[field.key] = value;
    }

    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = await adminFetch<SettingsPayload>("/bff/admin/referrals/settings", {
        method: "PATCH",
        body: JSON.stringify(numbers)
      });
      if (payload.data) setDraft(toDraft(payload.data));
      setNotice("Referral settings saved.");
    } catch (err) {
      // The backend answers 400 with the reason (for example "cashbackPct must be an integer from 0 to 30").
      setError(err instanceof Error ? err.message : "Could not save the referral settings");
    } finally {
      setIsSaving(false);
    }
  }

  async function cancelReferral(referral: Referral) {
    setCancelingId(referral.id);
    setError("");
    setNotice("");
    try {
      await adminFetch<CancelPayload>(`/bff/admin/referrals/${encodeURIComponent(referral.id)}/cancel`, {
        method: "POST"
      });
      setReferrals((current) =>
        current.map((row) => (row.id === referral.id ? { ...row, status: "Cancelled", cancelledAt: new Date().toISOString() } : row))
      );
      setNotice(`Referral ${referral.code} cancelled.`);
    } catch (err) {
      if (err instanceof AdminRequestError && err.status === 404) {
        setError("That referral no longer exists.");
      } else if (err instanceof AdminRequestError && err.status === 409) {
        setError("Only Pending or Available referrals can be cancelled. The list has been refreshed.");
        await refreshList().catch(() => undefined);
      } else {
        setError(err instanceof Error ? err.message : "Could not cancel the referral");
      }
    } finally {
      setCancelingId(null);
      setConfirmId(null);
    }
  }

  const update = (patch: Partial<Draft>) => setDraft((current) => (current ? { ...current, ...patch } : current));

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
              Referral program
            </h1>
            <p className="mt-1 max-w-2xl text-sm font-semibold text-muted">
              Customers invite friends with a code. The friend gets a discount on their first purchase and the referrer
              earns cashback as credit once the hold period passes. The program is always on.
            </p>
          </div>
          {token ? (
            <div className="flex gap-2">
              <button
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-xs font-bold text-midnight shadow-sm transition hover:border-cyan disabled:opacity-50"
                disabled={isLoading}
                onClick={() => void load()}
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
          <div className="grid gap-5">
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

            {draft ? (
              <section className="max-w-3xl rounded-2xl border border-line bg-white p-5 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[10px] font-black uppercase tracking-wide text-muted">Program settings</p>
                  <span className="inline-flex rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-[10px] font-black uppercase text-green-700">
                    Always on
                  </span>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {NUMBER_FIELDS.map((field) => (
                    <label className="block text-xs font-bold text-muted" key={field.key}>
                      {field.label}
                      <input
                        className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-sm font-normal text-midnight outline-none focus:border-cyan"
                        inputMode="numeric"
                        max={field.max}
                        min={field.min}
                        onChange={(event) => update({ [field.key]: event.target.value })}
                        type="number"
                        value={draft[field.key]}
                      />
                      <span className="mt-1 block text-[11px] font-semibold text-muted">
                        {field.hint}. {field.min} to {field.max}.
                      </span>
                    </label>
                  ))}
                </div>

                <button
                  className="mt-5 h-10 w-full rounded-xl bg-gradient-to-r from-midnight to-ink text-xs font-black text-aqua shadow-glow transition hover:opacity-90 disabled:opacity-50 sm:w-48"
                  disabled={isSaving}
                  onClick={() => void save()}
                  type="button"
                >
                  {isSaving ? "Saving..." : "Save"}
                </button>
              </section>
            ) : null}

            <section className="max-w-6xl rounded-2xl border border-line bg-white p-5 shadow-card">
              <p className="text-[10px] font-black uppercase tracking-wide text-muted">Referrers</p>
              <p className="mt-1 text-xs font-semibold text-muted">People whose code friends used</p>

              {referrers.length === 0 ? (
                <p className="mt-3 text-xs font-semibold text-muted">
                  {isLoading || !referrersLoaded ? "Loading..." : "No one has earned from a referral yet."}
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-[10px] font-black uppercase tracking-wide text-muted">
                        <th className="py-2 pr-3">Referrer</th>
                        <th className="py-2 pr-3">Friends</th>
                        <th className="py-2 pr-3">Earned</th>
                        <th className="py-2 pr-3">Pending</th>
                        <th className="py-2 pr-3">Available</th>
                        <th className="py-2 pr-3">Used</th>
                        <th className="py-2 pr-3">Expired</th>
                        <th className="py-2">Last referral</th>
                      </tr>
                    </thead>
                    <tbody>
                      {referrers.map((row) => (
                        <tr
                          className={`border-b border-line/60 font-semibold text-midnight last:border-0 ${
                            row.referrerEmail === referrerFilter ? "bg-cloud" : ""
                          }`}
                          key={row.referrerEmail}
                        >
                          <td className="py-2 pr-3">
                            <button
                              className="text-left transition hover:text-cyanDeep"
                              onClick={() => void changeReferrer(row.referrerEmail)}
                              type="button"
                            >
                              <span className="block">{row.referrerEmail}</span>
                              <span className="block font-normal text-muted">{row.code ?? "—"}</span>
                            </button>
                          </td>
                          <td className="py-2 pr-3">{row.friends}</td>
                          <td className="py-2 pr-3">{formatEuro(row.earnedCents)}</td>
                          <td className="py-2 pr-3">{formatEuro(row.pendingCents)}</td>
                          <td className="py-2 pr-3">{formatEuro(row.availableCents)}</td>
                          <td className="py-2 pr-3">{formatEuro(row.usedCents)}</td>
                          <td className="py-2 pr-3">{formatEuro(row.expiredCents)}</td>
                          <td className="py-2">{formatDay(row.lastReferralAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="max-w-6xl rounded-2xl border border-line bg-white p-5 shadow-card" ref={listRef}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[10px] font-black uppercase tracking-wide text-muted">Referrals</p>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-midnight">
                  Status
                  <select
                    className="h-9 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-midnight outline-none focus:border-cyan"
                    onChange={(event) => void changeFilter(event.target.value)}
                    value={statusFilter}
                  >
                    {STATUS_FILTERS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {referrerFilter ? (
                <button
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-cloud px-3 py-1 text-[11px] font-bold text-midnight transition hover:border-cyan"
                  onClick={() => void changeReferrer("")}
                  type="button"
                >
                  Referrer: {referrerFilter} <span aria-hidden="true">×</span>
                  <span className="sr-only">Clear referrer filter</span>
                </button>
              ) : null}

              {referrals.length === 0 ? (
                <p className="mt-3 text-xs font-semibold text-muted">{isLoading ? "Loading..." : "No referrals yet"}</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[960px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-[10px] font-black uppercase tracking-wide text-muted">
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Referrer</th>
                        <th className="py-2 pr-3">Friend</th>
                        <th className="py-2 pr-3">Paid</th>
                        <th className="py-2 pr-3">Cashback</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">Reason</th>
                        <th className="py-2">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {referrals.map((referral) => {
                        const cancellable = referral.status === "Pending" || referral.status === "Available";
                        const reason = referral.blockedReason ?? referral.cancelReason;
                        return (
                          <tr className="border-b border-line/60 font-semibold text-midnight last:border-0" key={referral.id}>
                            <td className="py-2 pr-3">{formatDate(referral.createdAt)}</td>
                            <td className="py-2 pr-3">{referral.referrerEmail}</td>
                            <td className="py-2 pr-3">{referral.friendEmail}</td>
                            <td className="py-2 pr-3">{formatEuro(referral.friendPaidCents)}</td>
                            <td className="py-2 pr-3">{formatEuro(referral.cashbackCents)}</td>
                            <td className="py-2 pr-3">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black uppercase ${STATUS_CLASSES[referral.status]}`}
                              >
                                {referral.status}
                              </span>
                            </td>
                            <td className="py-2 pr-3 font-normal text-muted">{reason ?? "—"}</td>
                            <td className="py-2">
                              {!cancellable ? (
                                "—"
                              ) : confirmId === referral.id ? (
                                <span className="inline-flex gap-2">
                                  <button
                                    className="h-8 rounded-lg border border-red-200 bg-red-50 px-3 text-[11px] font-black text-red-700 transition hover:opacity-90 disabled:opacity-50"
                                    disabled={cancelingId === referral.id}
                                    onClick={() => void cancelReferral(referral)}
                                    type="button"
                                  >
                                    {cancelingId === referral.id ? "Cancelling..." : "Confirm cancel"}
                                  </button>
                                  <button
                                    className="h-8 rounded-lg border border-line bg-white px-3 text-[11px] font-bold text-midnight transition hover:border-cyan"
                                    disabled={cancelingId === referral.id}
                                    onClick={() => setConfirmId(null)}
                                    type="button"
                                  >
                                    Keep
                                  </button>
                                </span>
                              ) : (
                                <button
                                  className="h-8 rounded-lg border border-line bg-white px-3 text-[11px] font-bold text-midnight transition hover:border-cyan"
                                  onClick={() => setConfirmId(referral.id)}
                                  type="button"
                                >
                                  Cancel
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {nextCursor ? (
                <button
                  className="mt-4 h-9 rounded-xl border border-line bg-white px-4 text-xs font-bold text-midnight shadow-sm transition hover:border-cyan disabled:opacity-50"
                  disabled={isLoadingMore}
                  onClick={() => void loadMore()}
                  type="button"
                >
                  {isLoadingMore ? "Loading..." : "Load more"}
                </button>
              ) : null}
            </section>
          </div>
        )}
      </div>
    </>
  );
}
