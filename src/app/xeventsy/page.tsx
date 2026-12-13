"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ImageIcon,
  Layers,
  Megaphone,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Trophy,
  type LucideIcon
} from "lucide-react";
import { AdminNav } from "../AdminNav";
import { AdminLoginCard } from "../AdminLoginCard";
import { useAdminSession } from "../useAdminSession";
import { Button } from "@/app/components/Button";
import { adminFetch } from "./api";
import { draftFromRecord, hasVoteBlock, type EventModalRecord } from "./eventModal";
import { resultsHref } from "./editor/editor";
import { thumbnailSrc } from "./editor/imageDropLogic";
import { publishChecklist } from "./forms/checklist";
import { detectKind, type EventKind } from "./forms/kind";
import {
  LIST_FILTERS,
  filterCounts,
  firstImage,
  frequencyLabel,
  kindLabel,
  matchesFilter,
  scheduleLabel,
  type ListFilter
} from "./listView";
import type { EventTemplate } from "./templates";

// Chip colors per stored time state (computed by the backend at read time).
const TIME_STATE_CHIP: Record<string, string> = {
  draft: "bg-slate-100 text-slate-600",
  scheduled: "bg-amber-100 text-amber-800",
  live: "bg-emerald-100 text-emerald-800",
  closed: "bg-orange-100 text-orange-800",
  resolved: "bg-blue-100 text-blue-800",
  ended: "bg-slate-100 text-slate-500",
  archived: "bg-slate-100 text-slate-500"
};

const ROW_BUTTON =
  "inline-flex h-8 items-center rounded-lg border border-line bg-white px-3 text-xs font-bold text-midnight transition hover:border-cyan disabled:cursor-not-allowed disabled:opacity-50";

const KIND_ICON: Record<EventKind, LucideIcon> = {
  image: ImageIcon,
  promo: Megaphone,
  match: Trophy,
  custom: Layers
};

const TEMPLATE_CARDS: Array<{
  template: EventTemplate;
  title: string;
  blurb: string;
  bullets: string[];
  Icon: LucideIcon;
  tile: string;
}> = [
  {
    template: "image",
    title: "Image only",
    blurb: "Upload one finished image. Nothing else.",
    bullets: ["Just the image, no buttons", "Tap outside to close", "Fastest to set up"],
    Icon: ImageIcon,
    tile: "from-ink to-cyanDeep"
  },
  {
    template: "promo",
    title: "Promo",
    blurb: "Show an offer or news when people open the app.",
    bullets: ["Image and text", "Promo code or button", "Ready in a minute"],
    Icon: Megaphone,
    tile: "from-midnight to-cyan"
  },
  {
    template: "match",
    title: "Match giveaway",
    blurb: "People guess the score, you pick winners.",
    bullets: ["Score or winner guess", "Countdown to kickoff", "Results and winners"],
    Icon: Trophy,
    tile: "from-midnight to-ink"
  }
];

const DIALOG_CLASS =
  "m-auto rounded-[18px] border border-line p-0 shadow-card backdrop:bg-midnight/40";

export default function AdminEventModalsPage() {
  const session = useAdminSession();
  const { token, handleUnauthorized } = session;

  const [modals, setModals] = useState<EventModalRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const router = useRouter();
  const [filter, setFilter] = useState<ListFilter>("all");
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDialogElement>(null);
  // The row whose ⋯ menu is open.
  const [menuId, setMenuId] = useState<string | null>(null);
  // An archive is confirmed in a modal <dialog> that names the event.
  const [archiveTarget, setArchiveTarget] = useState<EventModalRecord | null>(null);
  const archiveDialogRef = useRef<HTMLDialogElement>(null);
  // A permanent delete is confirmed in a modal <dialog> that names the event.
  const [deleteTarget, setDeleteTarget] = useState<EventModalRecord | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = pickerRef.current;
    if (!dialog) return;
    if (pickerOpen && !dialog.open) dialog.showModal();
    if (!pickerOpen && dialog.open) dialog.close();
  }, [pickerOpen]);

  useEffect(() => {
    const dialog = archiveDialogRef.current;
    if (!dialog) return;
    if (archiveTarget && !dialog.open) dialog.showModal();
    if (!archiveTarget && dialog.open) dialog.close();
  }, [archiveTarget]);

  useEffect(() => {
    if (!menuId) return;
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Element | null;
      if (!target?.closest("[data-row-menu]")) setMenuId(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuId(null);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuId]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (deleteTarget && !dialog.open) dialog.showModal();
    if (!deleteTarget && dialog.open) dialog.close();
  }, [deleteTarget]);

  const loadModals = useCallback(
    async (nextToken: string) => {
      setIsLoading(true);
      setError("");
      const result = await adminFetch<{ eventModals: EventModalRecord[] }>("", {
        token: nextToken,
        onUnauthorized: handleUnauthorized
      });
      setIsLoading(false);
      if (result.ok) {
        setModals(result.data.eventModals ?? []);
      } else {
        setModals([]);
        setError(result.message);
      }
    },
    [handleUnauthorized]
  );

  useEffect(() => {
    if (token) void loadModals(token);
  }, [token, loadModals]);

  async function runAction(id: string, action: "publish" | "duplicate" | "archive", successNotice: string) {
    setBusyId(id);
    setError("");
    setNotice("");
    const result = await adminFetch<unknown>(`/${encodeURIComponent(id)}/${action}`, {
      token,
      method: "POST",
      onUnauthorized: handleUnauthorized
    });
    setBusyId(null);
    setArchiveTarget(null);
    if (result.ok) {
      setNotice(successNotice);
      await loadModals(token);
    } else {
      setError(result.message);
    }
  }

  async function deleteModal(id: string) {
    setBusyId(id);
    setError("");
    setNotice("");
    const result = await adminFetch<{ deleted: true }>(`/${encodeURIComponent(id)}`, {
      token,
      method: "DELETE",
      onUnauthorized: handleUnauthorized
    });
    setBusyId(null);
    setDeleteTarget(null);
    if (result.ok) {
      setNotice("Deleted.");
      await loadModals(token);
    } else {
      setError(result.message);
    }
  }

  const counts = filterCounts(modals);
  const visible = modals.filter((modal) => matchesFilter(modal, filter));
  const now = new Date();

  function startNew(template: EventTemplate) {
    setPickerOpen(false);
    router.push(`/xeventsy/new?template=${template}`);
  }

  return (
    <>
      <AdminNav />
      <div className="min-h-screen bg-cloud px-6 py-7 md:px-9">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-cyanDeep">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-cyan shadow-[0_0_8px_#00d9f5]" />
              Admin · Events
            </p>
            <h1 className="mt-1 font-display text-[26px] font-black tracking-tight text-midnight md:text-[30px]">
              Event modals
            </h1>
            <p className="mt-1 text-sm font-semibold text-muted">
              What people see when they open the app. Create one, schedule it and track how it does.
            </p>
          </div>
          {token ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                className="inline-flex h-8 items-center rounded-lg border border-line bg-white px-3 text-xs font-bold text-midnight transition hover:border-cyan disabled:opacity-50"
                disabled={isLoading}
                onClick={() => void loadModals(token)}
                type="button"
              >
                <RefreshCw aria-hidden="true" className="mr-2" size={14} />
                Refresh
              </button>
              <button
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-midnight to-ink px-4 text-xs font-bold text-aqua shadow-glow transition hover:opacity-90"
                onClick={() => setPickerOpen(true)}
                type="button"
              >
                <Plus aria-hidden="true" size={14} />
                New event
              </button>
            </div>
          ) : null}
        </div>

        {error ? <p className="mb-4 text-sm font-bold text-red-700">{error}</p> : null}
        {notice ? <p className="mb-4 text-sm font-bold text-emerald-700">{notice}</p> : null}

        {!token ? (
          <AdminLoginCard
            email={session.email}
            error={session.error}
            isLoggingIn={session.isLoggingIn}
            onSubmit={(event) => void session.login(event)}
            password={session.password}
            setEmail={session.setEmail}
            setPassword={session.setPassword}
          />
        ) : modals.length === 0 ? (
          isLoading ? null : (
            <div className="flex flex-col items-center rounded-2xl border border-line bg-white px-6 py-14 text-center shadow-card">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-midnight to-ink text-aqua">
                <Megaphone aria-hidden="true" size={26} />
              </span>
              <h2 className="mt-4 font-display text-xl font-black text-midnight">No events yet</h2>
              <p className="mt-1 max-w-sm text-sm font-semibold text-muted">
                Show a promo when people open the app, or run a match score giveaway.
              </p>
              <button
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-midnight to-ink px-4 text-xs font-bold text-aqua shadow-glow transition hover:opacity-90"
                onClick={() => setPickerOpen(true)}
                type="button"
              >
                <Plus aria-hidden="true" size={14} />
                Create your first event
              </button>
            </div>
          )
        ) : (
          <>
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter events">
              {LIST_FILTERS.map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    aria-pressed={active}
                    className={`inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-bold transition ${
                      active
                        ? "border-midnight bg-midnight text-white"
                        : "border-line bg-white text-midnight hover:border-cyan"
                    }`}
                    key={item.id}
                    onClick={() => setFilter(item.id)}
                    type="button"
                  >
                    {item.label}
                    <span className={active ? "text-aqua" : "text-muted"}>{counts[item.id]}</span>
                  </button>
                );
              })}
            </div>

            {visible.length === 0 ? (
              <p className="rounded-2xl border border-line bg-white p-6 text-sm font-semibold text-muted shadow-card">
                No events here.
              </p>
            ) : (
              <ul className="space-y-3">
                {visible.map((modal) => {
                  const busy = busyId === modal.id;
                  const kind = detectKind(modal.blocks);
                  const KindIcon = KIND_ICON[kind];
                  const image = firstImage(modal.blocks);
                  const src = image ? thumbnailSrc(image.imageId, image.url) : "";
                  const isDraft = modal.status === "draft";
                  const missing = isDraft
                    ? publishChecklist(draftFromRecord(modal), kind).filter((item) => !item.ok).length
                    : 0;
                  const isLive = modal.timeState === "live";
                  const menuOpen = menuId === modal.id;
                  return (
                    <li
                      className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-white p-3 shadow-card"
                      key={modal.id}
                    >
                      <div
                        aria-hidden="true"
                        className={`flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-cover bg-center ${
                          src ? "bg-slate-100" : "bg-gradient-to-br from-midnight to-ink text-aqua"
                        }`}
                        style={src ? { backgroundImage: `url("${src}")` } : undefined}
                      >
                        {src ? null : <KindIcon size={18} />}
                      </div>

                      <div className="min-w-0 flex-1 basis-60">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-semibold text-midnight">{modal.title}</span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${
                              TIME_STATE_CHIP[modal.timeState] ?? TIME_STATE_CHIP.draft
                            }`}
                          >
                            {isLive ? (
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600 motion-reduce:animate-none"
                              />
                            ) : null}
                            {modal.timeState}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-muted">
                          {kindLabel(kind)} · {scheduleLabel(modal, now)} ·{" "}
                          {frequencyLabel(modal.frequency.mode, modal.frequency.n)}
                          {isDraft ? (
                            <>
                              {" · "}
                              {missing === 0
                                ? "Ready to publish"
                                : `${missing} ${missing === 1 ? "thing" : "things"} missing to publish`}
                            </>
                          ) : null}
                        </p>
                      </div>

                      <div className="flex gap-5 text-right text-xs font-semibold text-muted">
                        <div>
                          <p className="text-base font-black text-midnight">{modal.stats.shown}</p>
                          shown
                        </div>
                        {kind !== "image" ? (
                          <div>
                            <p className="text-base font-black text-midnight">{modal.stats.cta_clicked}</p>
                            taps
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link className={ROW_BUTTON} href={`/xeventsy/${modal.id}`}>
                          Edit
                        </Link>
                        {hasVoteBlock(modal.blocks) && !isDraft ? (
                          <Link className={`${ROW_BUTTON} border-cyan`} href={resultsHref(modal.id)}>
                            Results
                          </Link>
                        ) : null}
                        {isDraft ? (
                          <button
                            className={ROW_BUTTON}
                            disabled={busy}
                            onClick={() => void runAction(modal.id, "publish", "Published.")}
                            type="button"
                          >
                            Publish
                          </button>
                        ) : null}
                        <div className="relative" data-row-menu>
                          <button
                            aria-expanded={menuOpen}
                            aria-haspopup="menu"
                            aria-label={`More actions for ${modal.title}`}
                            className={`${ROW_BUTTON} px-2`}
                            disabled={busy}
                            onClick={() => setMenuId(menuOpen ? null : modal.id)}
                            type="button"
                          >
                            <MoreHorizontal aria-hidden="true" size={16} />
                          </button>
                          {menuOpen ? (
                            <div
                              className="absolute right-0 top-9 z-10 w-40 rounded-xl border border-line bg-white p-1 shadow-card"
                              role="menu"
                            >
                              <button
                                className="block w-full rounded-lg px-3 py-2 text-left text-xs font-bold text-midnight hover:bg-cloud"
                                onClick={() => {
                                  setMenuId(null);
                                  void runAction(modal.id, "duplicate", "Duplicated as a draft.");
                                }}
                                role="menuitem"
                                type="button"
                              >
                                Duplicate
                              </button>
                              {modal.status !== "archived" ? (
                                <button
                                  className="block w-full rounded-lg px-3 py-2 text-left text-xs font-bold text-midnight hover:bg-cloud"
                                  onClick={() => {
                                    setMenuId(null);
                                    setArchiveTarget(modal);
                                  }}
                                  role="menuitem"
                                  type="button"
                                >
                                  Archive…
                                </button>
                              ) : null}
                              <button
                                className="block w-full rounded-lg px-3 py-2 text-left text-xs font-bold text-red-700 hover:bg-cloud"
                                onClick={() => {
                                  setMenuId(null);
                                  setDeleteTarget(modal);
                                }}
                                role="menuitem"
                                type="button"
                              >
                                Delete…
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>

      <dialog
        ref={pickerRef}
        aria-labelledby="new-event-title"
        onClick={(event) => {
          if (event.target === pickerRef.current) setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
        className={`${DIALOG_CLASS} w-[min(860px,calc(100vw-2.5rem))]`}
      >
        <div className="p-6">
          <h3 id="new-event-title" className="font-display text-xl font-black text-midnight">
            What do you want to create?
          </h3>
          <p className="mt-1 text-sm font-semibold text-muted">You can change everything later.</p>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {TEMPLATE_CARDS.map((card) => (
              <button
                className="overflow-hidden rounded-2xl border border-line bg-white text-left transition hover:border-cyan hover:shadow-card"
                key={card.template}
                onClick={() => startNew(card.template)}
                type="button"
              >
                <span className={`flex h-24 items-center justify-center bg-gradient-to-br ${card.tile} text-aqua`}>
                  <card.Icon aria-hidden="true" size={34} />
                </span>
                <span className="block p-4">
                  <span className="block text-base font-black text-midnight">{card.title}</span>
                  <span className="mt-1 block text-sm font-semibold text-muted">{card.blurb}</span>
                  <span className="mt-3 block space-y-1 text-xs font-semibold text-midnight">
                    {card.bullets.map((bullet) => (
                      <span className="flex items-center gap-2" key={bullet}>
                        <span aria-hidden="true" className="h-1 w-1 rounded-full bg-cyanDeep" />
                        {bullet}
                      </span>
                    ))}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setPickerOpen(false)} tone="brand" type="button" variant="tint">
              Cancel
            </Button>
          </div>
        </div>
      </dialog>

      <dialog
        ref={archiveDialogRef}
        aria-labelledby="archive-event-title"
        onCancel={(event) => {
          if (busyId) event.preventDefault();
        }}
        onClick={(event) => {
          if (event.target === archiveDialogRef.current && !busyId) setArchiveTarget(null);
        }}
        onClose={() => setArchiveTarget(null)}
        className={`${DIALOG_CLASS} w-[min(420px,calc(100vw-2.5rem))]`}
      >
        {archiveTarget ? (
          <div className="p-6">
            <h3 id="archive-event-title" className="text-lg font-black text-midnight">
              Archive event?
            </h3>
            <p className="mt-3 text-sm font-semibold text-midnight">{archiveTarget.title}</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              People stop seeing it. You can still find it under Ended.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                loading={busyId === archiveTarget.id}
                onClick={() => void runAction(archiveTarget.id, "archive", "Archived.")}
                type="button"
              >
                Yes, archive it
              </Button>
              <Button
                disabled={busyId === archiveTarget.id}
                onClick={() => setArchiveTarget(null)}
                tone="brand"
                type="button"
                variant="tint"
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>

      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-event-modal-title"
        onCancel={(event) => {
          // Escape must not close the dialog while the delete request is running.
          if (busyId) event.preventDefault();
        }}
        onClick={(event) => {
          if (event.target === deleteDialogRef.current && !busyId) setDeleteTarget(null);
        }}
        onClose={() => setDeleteTarget(null)}
        className="m-auto w-[min(420px,calc(100vw-2.5rem))] rounded-[18px] border border-line p-0 backdrop:bg-midnight/40"
      >
        {deleteTarget ? (
          <div className="p-6">
            <h3 id="delete-event-modal-title" className="text-lg font-black text-red-700">
              Delete event modal?
            </h3>
            <p className="mt-3 text-sm font-semibold text-midnight">{deleteTarget.title}</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Deletes it for good, with its stats, votes and winners. This cannot be undone.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                loading={busyId === deleteTarget.id}
                onClick={() => void deleteModal(deleteTarget.id)}
                tone="danger"
                type="button"
              >
                Yes, delete it
              </Button>
              <Button
                disabled={busyId === deleteTarget.id}
                onClick={() => setDeleteTarget(null)}
                tone="brand"
                type="button"
                variant="tint"
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
