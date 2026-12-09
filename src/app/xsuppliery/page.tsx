"use client";

import { useEffect, useRef, useState } from "react";
import { LogOut, RefreshCw, X } from "lucide-react";
import { AdminNav } from "../AdminNav";
import { AdminLoginCard } from "../AdminLoginCard";
import { useAdminSession } from "../useAdminSession";
import { HubOrders } from "./HubOrders";
import {
  addCountry,
  buildSettingsPatch,
  countryDisplayName,
  detectStaleSettings,
  parseErrorMessage,
  toDraft,
  validateNumbers,
  type ProviderDraft,
  type ProvidersResponse
} from "./providerSettings";

type ProvidersPayload = { status?: string; data?: ProvidersResponse; message?: string };

const NUMBER_FIELDS: Array<{
  key: "esimhubRetailMarkupPct" | "esimhubMinBalanceUsd" | "esimhubAlertBalanceUsd";
  label: string;
  hint: string;
}> = [
  { key: "esimhubRetailMarkupPct", label: "Retail markup %", hint: "Added on top of the eSIMHub cost" },
  { key: "esimhubMinBalanceUsd", label: "Minimum balance (USD)", hint: "Below this, eSIMHub plans stop being sold" },
  { key: "esimhubAlertBalanceUsd", label: "Alert balance (USD)", hint: "Admins get an email below this. At least the minimum." }
];

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function formatUsd(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en", { style: "currency", currency: "USD" }).format(value);
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-black uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1 text-sm font-bold text-midnight">{children}</div>
    </div>
  );
}

export default function AdminSuppliersPage() {
  const session = useAdminSession();
  const { token, handleUnauthorized } = session;

  const [data, setData] = useState<ProvidersResponse | null>(null);
  const [draft, setDraft] = useState<ProviderDraft | null>(null);
  const [countryInput, setCountryInput] = useState("");
  const [countryError, setCountryError] = useState("");
  const [confirmOn, setConfirmOn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const requestSeq = useRef(0);
  const toggleRef = useRef<HTMLInputElement>(null);
  const keepOffRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const busy = isLoading || isSaving;

  async function adminFetch(init: RequestInit = {}, nextToken = token): Promise<ProvidersResponse> {
    const response = await fetch("/bff/admin/providers", {
      ...init,
      headers: { Authorization: `Bearer ${nextToken}`, "Content-Type": "application/json" },
      cache: "no-store"
    });
    const text = await response.text();
    if (response.status === 401) {
      handleUnauthorized();
      throw new Error("Session expired. Sign in again.");
    }
    if (!response.ok) throw new Error(parseErrorMessage(text, response.status));
    let payload: ProvidersPayload;
    try {
      payload = JSON.parse(text) as ProvidersPayload;
    } catch {
      throw new Error(parseErrorMessage(text, response.status));
    }
    if (payload.status !== "success" || !payload.data) {
      throw new Error(payload.message ?? `Request failed (HTTP ${response.status})`);
    }
    return payload.data;
  }

  function apply(next: ProvidersResponse) {
    setData(next);
    setDraft(toDraft(next.settings));
  }

  async function load(nextToken = token) {
    if (!nextToken) return;
    const seq = ++requestSeq.current;
    setIsLoading(true);
    setError("");
    try {
      const next = await adminFetch({}, nextToken);
      if (seq === requestSeq.current) apply(next);
    } catch (err) {
      if (seq === requestSeq.current) setError(err instanceof Error ? err.message : "Could not load the suppliers");
    } finally {
      if (seq === requestSeq.current) setIsLoading(false);
    }
  }

  useEffect(() => {
    if (token) void load(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const update = (patch: Partial<ProviderDraft>) => setDraft((current) => (current ? { ...current, ...patch } : current));

  function submitCountry() {
    if (!draft || !countryInput.trim()) return;
    const result = addCountry(draft.esimhubCountries, countryInput);
    setCountryError(result.error ?? "");
    if (!result.error) {
      update({ esimhubCountries: result.list });
      setCountryInput("");
    }
  }

  function closeConfirm() {
    setConfirmOn(false);
    toggleRef.current?.focus();
  }

  useEffect(() => {
    if (confirmOn) keepOffRef.current?.focus();
  }, [confirmOn]);

  function onDialogKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeConfirm();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])");
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function toggleEnabled(next: boolean) {
    if (next) setConfirmOn(true);
    else update({ esimhubEnabled: false });
  }

  async function save() {
    if (!draft || !data || busy) return;
    const invalid = validateNumbers(draft);
    if (invalid) {
      setError(invalid);
      return;
    }
    const patch = buildSettingsPatch(data.settings, draft);
    if (Object.keys(patch).length === 0) {
      setError("");
      setNotice("Nothing to save.");
      return;
    }
    const seq = ++requestSeq.current;
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const latest = await adminFetch();
      const stale = detectStaleSettings(data.settings.updatedAt, latest.settings);
      if (stale) {
        setError(stale);
        return;
      }
      const saved = await adminFetch({ method: "PUT", body: JSON.stringify(patch) });
      if (seq === requestSeq.current) {
        apply(saved);
        setNotice("Supplier settings saved.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the supplier settings");
    } finally {
      setIsSaving(false);
    }
  }

  const hub = data?.esimhub;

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
              eSIM suppliers
            </h1>
            <p className="mt-1 max-w-2xl text-sm font-semibold text-muted">
              eSIMHub is a second supplier next to Airalo. It stays off until switched on here, and only the allowed
              countries are sold from it.
            </p>
          </div>
          {token ? (
            <div className="flex gap-2">
              <button
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-xs font-bold text-midnight shadow-sm transition hover:border-cyan disabled:opacity-50"
                disabled={busy}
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

            {draft && data ? (
              <section className="max-w-3xl rounded-2xl border border-line bg-white p-5 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[10px] font-black uppercase tracking-wide text-muted">eSIMHub settings</p>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-midnight">
                    <input
                      checked={draft.esimhubEnabled}
                      className="h-4 w-4 accent-cyan"
                      onChange={(event) => toggleEnabled(event.target.checked)}
                      ref={toggleRef}
                      type="checkbox"
                    />
                    {draft.esimhubEnabled ? "eSIMHub is on" : "eSIMHub is off"}
                  </label>
                </div>
                <p className="mt-2 text-[11px] font-semibold text-muted">
                  Last changed {formatDate(data.settings.updatedAt)}
                  {data.settings.updatedBy ? ` by ${data.settings.updatedBy}` : ""}. Changes apply when you press Save.
                </p>

                <div className="mt-4">
                  <p className="text-xs font-bold text-muted">Allowed countries</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {draft.esimhubCountries.length === 0 ? (
                      <span className="text-xs font-semibold text-muted">No countries yet, so nothing is sold.</span>
                    ) : null}
                    {draft.esimhubCountries.map((code) => (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border border-cyan/40 bg-[rgba(0,217,245,0.08)] px-3 py-1 text-xs font-bold text-midnight"
                        key={code}
                      >
                        {code} · {countryDisplayName(code)}
                        <button
                          aria-label={`Remove ${code}`}
                          className="text-muted transition hover:text-red-700"
                          onClick={() =>
                            update({ esimhubCountries: draft.esimhubCountries.filter((item) => item !== code) })
                          }
                          type="button"
                        >
                          <X aria-hidden="true" size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <input
                      aria-label="Add country code"
                      className="h-10 w-28 rounded-xl border border-line px-3 text-sm font-normal uppercase text-midnight outline-none focus:border-cyan"
                      maxLength={2}
                      onChange={(event) => {
                        setCountryInput(event.target.value);
                        setCountryError("");
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          submitCountry();
                        }
                      }}
                      placeholder="AL"
                      value={countryInput}
                    />
                    <button
                      className="h-10 rounded-xl border border-line bg-white px-4 text-xs font-bold text-midnight transition hover:border-cyan"
                      onClick={submitCountry}
                      type="button"
                    >
                      Add
                    </button>
                  </div>
                  {countryError ? <p className="mt-1 text-[11px] font-bold text-red-700">{countryError}</p> : null}
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  {NUMBER_FIELDS.map((field) => (
                    <label className="block text-xs font-bold text-muted" key={field.key}>
                      {field.label}
                      <input
                        className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-sm font-normal text-midnight outline-none focus:border-cyan"
                        inputMode="decimal"
                        min={0}
                        onChange={(event) => update({ [field.key]: event.target.value })}
                        step="any"
                        type="number"
                        value={draft[field.key]}
                      />
                      <span className="mt-1 block text-[11px] font-semibold text-muted">{field.hint}</span>
                    </label>
                  ))}
                </div>

                <button
                  className="mt-5 h-10 w-full rounded-xl bg-gradient-to-r from-midnight to-ink text-xs font-black text-aqua shadow-glow transition hover:opacity-90 disabled:opacity-50 sm:w-48"
                  disabled={busy}
                  onClick={() => void save()}
                  type="button"
                >
                  {isSaving ? "Saving..." : "Save"}
                </button>
              </section>
            ) : null}

            {hub ? (
              <section className="max-w-3xl rounded-2xl border border-line bg-white p-5 shadow-card">
                <p className="text-[10px] font-black uppercase tracking-wide text-muted">eSIMHub status</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <Stat label="Wallet balance">
                    {!hub.configured ? (
                      <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-black uppercase text-red-700">
                        Not configured
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        {formatUsd(hub.balanceUsd)}
                        {hub.isTestKey ? (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-black uppercase text-amber-800">
                            Test key
                          </span>
                        ) : null}
                      </span>
                    )}
                  </Stat>
                  <Stat label="Packages">{hub.catalog.packageCount}</Stat>
                  <Stat label="Sellable now">{hub.catalog.sellableCount}</Stat>
                  <Stat label="Last catalog sync">{formatDate(hub.catalog.lastRefreshAt)}</Stat>
                  <Stat label="Orders today">{hub.today.orders}</Stat>
                  <Stat label="Cost today">{formatUsd(hub.today.costUsd)}</Stat>
                </div>

                <div className="mt-4">
                  <p className="text-[10px] font-black uppercase tracking-wide text-muted">Skipped packages</p>
                  {Object.keys(hub.catalog.skipped).length === 0 ? (
                    <p className="mt-1 text-xs font-semibold text-muted">None</p>
                  ) : (
                    <ul className="mt-1 grid gap-1 text-xs font-semibold text-midnight">
                      {Object.entries(hub.catalog.skipped).map(([reason, count]) => (
                        <li key={reason}>
                          {reason}: {count}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {hub.catalog.lastError ? (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
                    Last error: {hub.catalog.lastError}
                  </div>
                ) : null}
              </section>
            ) : null}

            <HubOrders onUnauthorized={handleUnauthorized} token={token} />
          </div>
        )}
      </div>

      {confirmOn ? (
        <div
          aria-labelledby="confirm-esimhub-title"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-midnight/40 p-6"
          onClick={(event) => event.target === event.currentTarget && closeConfirm()}
          onKeyDown={onDialogKeyDown}
          role="dialog"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-card" ref={dialogRef}>
            <h2 id="confirm-esimhub-title" className="font-display text-lg font-black text-midnight">Turn eSIMHub on?</h2>
            <p className="mt-2 text-sm font-semibold text-muted">
              Customers will be able to buy eSIMHub plans in the allowed countries once you press Save. Each order
              spends money from the eSIMHub wallet, so check the balance first.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                className="h-10 rounded-xl border border-line bg-white px-4 text-xs font-bold text-midnight transition hover:border-cyan"
                onClick={closeConfirm}
                ref={keepOffRef}
                type="button"
              >
                Keep it off
              </button>
              <button
                className="h-10 rounded-xl bg-gradient-to-r from-midnight to-ink px-4 text-xs font-black text-aqua shadow-glow transition hover:opacity-90"
                onClick={() => {
                  update({ esimhubEnabled: true });
                  closeConfirm();
                }}
                type="button"
              >
                Turn on
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
