"use client";

import { useEffect, useMemo, useState } from "react";
import { formatDate, formatMoney, type Dashboard, type Purchase } from "../xloginy/dashboard-model";
import { requestAdminData } from "../xloginy/dashboard-requests";
import { HUB_ORDERS_PATH, needsAttention, sortHubOrders } from "./hub-orders-model";

export function HubOrders({ token, onUnauthorized }: { token: string; onUnauthorized: () => void }) {
  const [purchases, setPurchases] = useState<Purchase[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setError("");
    requestAdminData<Dashboard>(HUB_ORDERS_PATH, {
      token,
      signal: controller.signal,
      isCurrent: () => !controller.signal.aborted,
      onUnauthorized
    })
      .then((data) => setPurchases(data.purchases))
      .catch((err) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load eSIMHub orders");
      });
    return () => controller.abort();
  }, [token, onUnauthorized]);

  const rows = useMemo(() => sortHubOrders(purchases ?? []), [purchases]);

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] font-black uppercase tracking-wide text-muted">eSIMHub orders</p>
        <a className="text-xs font-bold text-cyanDeep underline" href="/xloginy?provider=esimhub">
          See all
        </a>
      </div>
      {error ? <p className="mt-3 text-xs font-bold text-red-700">{error}</p> : null}
      {!error && purchases === null ? <p className="mt-3 text-xs font-semibold text-muted">Loading…</p> : null}
      {purchases !== null && rows.length === 0 ? (
        <p className="mt-3 text-xs font-semibold text-muted">No eSIMHub orders yet.</p>
      ) : null}
      {rows.length > 0 ? (
        <div className="mt-3 max-w-full overflow-x-auto">
          <table className="w-max min-w-full border-collapse text-left text-xs">
            <thead>
              <tr>
                {["Date", "Customer", "Package", "ICCID", "Status", "Cost", "Price", "Profit"].map((label) => (
                  <th className="px-2 py-2 text-[10px] font-black uppercase tracking-wide text-muted" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const attention = needsAttention(row);
                return (
                  <tr className={`border-t border-line/60 align-top ${attention ? "bg-red-50/50" : ""}`} key={row.id}>
                    <td className="whitespace-nowrap px-2 py-2 text-midnight">{formatDate(row.createdAt)}</td>
                    <td className="px-2 py-2 text-midnight">{row.userEmail}</td>
                    <td className="px-2 py-2 text-midnight">{row.packageTitle ?? row.packageId}</td>
                    <td className="px-2 py-2 text-muted">{row.iccids.length ? row.iccids.join(", ") : "—"}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-midnight">
                      {row.paymentStatus ?? "—"}
                      {attention ? (
                        <span className="ml-2 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-black uppercase text-red-700">
                          Needs attention
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-muted">{formatMoney(row.costCents, row.costCurrency)}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-midnight">
                      {formatMoney(row.paymentAmountCents, row.paymentCurrency)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-midnight">
                      {row.profitCents == null ? "—" : formatMoney(row.profitCents, row.profitCurrency ?? null)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
