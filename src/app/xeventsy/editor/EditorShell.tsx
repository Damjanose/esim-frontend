"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Archive, ArrowLeft, Check, Copy, MoreHorizontal, Save, Send, Trash2 } from "lucide-react";
import { AdminNav } from "../../AdminNav";
import { AdminLoginCard } from "../../AdminLoginCard";
import { useAdminSession } from "../../useAdminSession";
import { adminFetch } from "../api";
import {
  draftFromRecord,
  draftToRequestBody,
  emptyDraft,
  hasVoteBlock,
  validateDraft,
  voteBlocksOf,
  type Block,
  type EditorDraft,
  type EventModalRecord
} from "../eventModal";
import { resolveKind, type EventKind } from "../forms/kind";
import { publishChecklist, publishSummary } from "../forms/checklist";
import { draftForTemplate, type EventTemplate } from "../templates";
import { AudienceFrequencyTab } from "./AudienceFrequencyTab";
import { BlocksTab } from "./BlocksTab";
import { PreviewPanel } from "./PreviewPanel";
import { ResultsTab } from "./ResultsTab";
import { ImageEditor } from "./ImageEditor";
import { MatchEditor } from "./MatchEditor";
import { PromoEditor } from "./PromoEditor";
import { RulesTab } from "./RulesTab";
import { ScheduleTab } from "./ScheduleTab";
import {
  BLOCKS_V2_NOTE,
  EDITOR_TABS,
  isNewModalId,
  needsBlocksV2,
  resultsHref,
  splitBackendMessage,
  visibleTabs,
  type EditorTab
} from "./editor";

type RecordResponse = { eventModal: EventModalRecord };

const BUTTON =
  "inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-xs font-bold text-midnight shadow-sm transition hover:border-cyan disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY_BUTTON =
  "inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-midnight to-ink px-4 text-xs font-bold text-aqua shadow-glow transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

type DialogName = "publish" | "archive" | "delete" | null;

/** Opens a native <dialog> as a modal while `open` is true, and closes it when it turns false. */
function useModalDialog(ref: RefObject<HTMLDialogElement | null>, open: boolean) {
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [ref, open]);
}

const DIALOG =
  "m-auto w-[min(420px,calc(100vw-2.5rem))] rounded-[18px] border border-line p-0 backdrop:bg-midnight/40";

const STATUS_CHIP: Record<string, string> = {
  new: "bg-slate-100 text-slate-600",
  draft: "bg-slate-100 text-slate-600",
  published: "bg-emerald-100 text-emerald-800",
  resolved: "bg-blue-100 text-blue-800",
  archived: "bg-slate-100 text-slate-500"
};

export function EditorShell({ id, template = null }: { id: string; template?: EventTemplate | null }) {
  const router = useRouter();
  const session = useAdminSession();
  const { token, handleUnauthorized } = session;
  const isNew = isNewModalId(id);

  const [draft, setDraft] = useState<EditorDraft>(() => (isNew ? draftForTemplate(template) : emptyDraft()));
  const [record, setRecord] = useState<EventModalRecord | null>(null);
  const [loaded, setLoaded] = useState(isNew);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<EditorTab>("content");
  // New events start from the template's kind. Saved events are classified once, when the record first loads,
  // with the template (from the URL) as a hint so an empty Image-only draft does not reopen as Promo.
  const [kind, setKind] = useState<EventKind>(isNew ? (template ?? "promo") : "promo");
  const kindDetected = useRef(isNew);
  const [blockEditor, setBlockEditor] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>("content");
  const [dialog, setDialog] = useState<DialogName>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const publishRef = useRef<HTMLDialogElement>(null);
  const archiveRef = useRef<HTMLDialogElement>(null);
  const deleteRef = useRef<HTMLDialogElement>(null);
  useModalDialog(publishRef, dialog === "publish");
  useModalDialog(archiveRef, dialog === "archive");
  useModalDialog(deleteRef, dialog === "delete");

  const loadRecord = useCallback(
    async (nextToken: string) => {
      const result = await adminFetch<RecordResponse>(`/${encodeURIComponent(id)}`, {
        token: nextToken,
        onUnauthorized: handleUnauthorized
      });
      if (result.ok) {
        setRecord(result.data.eventModal);
        setDraft(draftFromRecord(result.data.eventModal));
        if (!kindDetected.current) {
          kindDetected.current = true;
          setKind(resolveKind(result.data.eventModal.blocks, template));
        }
        setDirty(false);
        setError([]);
      } else {
        setError(splitBackendMessage(result.message));
      }
      setLoaded(true);
    },
    [id, handleUnauthorized, template]
  );

  // Reloads only the saved record (used after results actions), keeping the draft the admin is editing.
  const refreshRecord = useCallback(async () => {
    if (!token) return;
    const result = await adminFetch<RecordResponse>(`/${encodeURIComponent(id)}`, {
      token,
      onUnauthorized: handleUnauthorized
    });
    if (result.ok) setRecord(result.data.eventModal);
    else setError(splitBackendMessage(result.message));
  }, [id, token, handleUnauthorized]);

  useEffect(() => {
    if (token && !isNew) void loadRecord(token);
  }, [token, isNew, loadRecord]);

  const draftRef = useRef(draft);
  draftRef.current = draft;

  const patchDraft = useCallback((patch: Partial<EditorDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setDirty(true);
  }, []);

  // Block edits are functional so they apply to the latest blocks, not the ones captured when an upload started.
  const updateBlocks = useCallback((fn: (blocks: Block[]) => Block[]) => {
    setDraft((current) => ({ ...current, blocks: fn(current.blocks) }));
    setDirty(true);
  }, []);

  const view: EventKind = kind === "custom" || blockEditor ? "custom" : kind;
  // Empty blocks are only dropped for the simple forms, which create them before they are filled in.
  const dropEmptyBlocks = view !== "custom";

  /** Creates (POST) or updates (PUT) the modal. Returns the saved record, or null on failure. */
  async function save(): Promise<EventModalRecord | null> {
    setSaving(true);
    setError([]);
    setNotice("");
    const snapshot = draft;
    const body = draftToRequestBody(draft, record ?? undefined, { dropEmptyBlocks });
    const result = record
      ? await adminFetch<RecordResponse>(`/${encodeURIComponent(record.id)}`, {
          token,
          method: "PUT",
          body,
          onUnauthorized: handleUnauthorized
        })
      : await adminFetch<RecordResponse>("", {
          token,
          method: "POST",
          body,
          onUnauthorized: handleUnauthorized
        });
    setSaving(false);

    if (!result.ok) {
      setError(splitBackendMessage(result.message));
      return null;
    }

    const saved = result.data.eventModal;
    setRecord(saved);
    // Edits typed while the request was in flight stay marked as unsaved.
    setDirty(draftRef.current !== snapshot);
    return saved;
  }

  // Navigating to the new id remounts the shell, so do it only once the whole flow is finished.
  // Image and promo carry their kind in the URL, because their saved blocks can be ambiguous (see resolveKind).
  function goToCreated(id: string) {
    const hint = kind === "image" || kind === "promo" ? `?template=${kind}` : "";
    router.replace(`/xeventsy/${encodeURIComponent(id)}${hint}`);
  }

  async function handleSave() {
    const wasNew = record === null;
    const saved = await save();
    if (!saved) return;
    setNotice("Saved.");
    if (wasNew) goToCreated(saved.id);
  }

  async function handlePublish() {
    const problems = validateDraft(draft);
    if (problems.length > 0) {
      setError(problems);
      setNotice("");
      return;
    }
    const wasNew = record === null;
    const saved = await save();
    if (!saved) return;

    setSaving(true);
    const result = await adminFetch<RecordResponse>(`/${encodeURIComponent(saved.id)}/publish`, {
      token,
      method: "POST",
      onUnauthorized: handleUnauthorized
    });
    setSaving(false);

    if (result.ok) {
      setRecord(result.data.eventModal);
      setNotice("Published.");
    } else {
      setError(splitBackendMessage(result.message));
    }
    // Saved already succeeded, so the modal exists even if publishing failed.
    if (wasNew) goToCreated(saved.id);
  }

  async function handleDuplicate() {
    if (!record) return;
    setSaving(true);
    setError([]);
    setNotice("");
    const result = await adminFetch<RecordResponse>(`/${encodeURIComponent(record.id)}/duplicate`, {
      token,
      method: "POST",
      onUnauthorized: handleUnauthorized
    });
    setSaving(false);
    if (result.ok) {
      router.push(`/xeventsy/${encodeURIComponent(result.data.eventModal.id)}`);
    } else {
      setError(splitBackendMessage(result.message));
    }
  }

  async function handleArchive() {
    if (!record) return;
    setSaving(true);
    setError([]);
    setNotice("");
    const result = await adminFetch<RecordResponse>(`/${encodeURIComponent(record.id)}/archive`, {
      token,
      method: "POST",
      onUnauthorized: handleUnauthorized
    });
    setSaving(false);
    setDialog(null);
    if (result.ok) {
      setRecord(result.data.eventModal);
      setNotice("Archived.");
    } else {
      setError(splitBackendMessage(result.message));
    }
  }

  if (!token) {
    return (
      <>
        <AdminNav />
        <div className="min-h-screen bg-cloud px-6 py-7 md:px-9">
          <AdminLoginCard
            email={session.email}
            error={session.error}
            isLoggingIn={session.isLoggingIn}
            onSubmit={(event) => void session.login(event)}
            password={session.password}
            setEmail={session.setEmail}
            setPassword={session.setPassword}
          />
        </div>
      </>
    );
  }

  async function handleDelete() {
    if (!record) return;
    setSaving(true);
    setError([]);
    setNotice("");
    const result = await adminFetch<unknown>(`/${encodeURIComponent(record.id)}`, {
      token,
      method: "DELETE",
      onUnauthorized: handleUnauthorized
    });
    if (result.ok) {
      router.push("/xeventsy");
      return;
    }
    setSaving(false);
    setDialog(null);
    setError(splitBackendMessage(result.message));
  }

  function fixItem(section: string) {
    setDialog(null);
    if (section === "name") {
      nameRef.current?.focus();
      return;
    }
    setOpenSection(section);
    window.requestAnimationFrame(() => {
      document.getElementById(`section-${section}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function confirmPublish() {
    setDialog(null);
    void handlePublish();
  }


  if (!token) {
    return (
      <>
        <AdminNav />
        <div className="min-h-screen bg-cloud px-6 py-7 md:px-9">
          <AdminLoginCard
            email={session.email}
            error={session.error}
            isLoggingIn={session.isLoggingIn}
            onSubmit={(event) => void session.login(event)}
            password={session.password}
            setEmail={session.setEmail}
            setPassword={session.setPassword}
          />
        </div>
      </>
    );
  }

  const hasVote = hasVoteBlock(draft.blocks);
  const tabs = visibleTabs({ saved: record !== null, hasVote });
  const currentTab = tabs.includes(tab) ? tab : "content";
  const status = record?.status ?? "new";
  const closed = record?.status === "resolved" || record?.status === "archived";
  const checklist = publishChecklist(draft, view);
  const allOk = checklist.every((item) => item.ok);
  const editorProps = {
    draft,
    onChange: patchDraft,
    updateBlocks,
    locked: record !== null && record.status !== "draft",
    token,
    onUnauthorized: handleUnauthorized,
    openSection,
    setOpenSection
  };

  return (
    <>
      <AdminNav />
      <div className="min-h-screen bg-cloud">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 px-6 py-3 backdrop-blur md:px-9">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              aria-label="Back to the event list"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-midnight transition hover:border-cyan"
              href="/xeventsy"
            >
              <ArrowLeft aria-hidden="true" size={16} />
            </Link>
            <input
              ref={nameRef}
              aria-label="Event name (only admins see it)"
              className="h-10 min-w-[200px] flex-1 rounded-xl border border-transparent bg-transparent px-3 font-display text-lg font-black text-midnight hover:border-line focus:border-cyan focus:bg-white focus:outline-none md:max-w-md"
              maxLength={120}
              onChange={(event) => patchDraft({ title: event.target.value })}
              placeholder="Name this event"
              type="text"
              value={draft.title}
            />
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${
                STATUS_CHIP[status] ?? STATUS_CHIP.draft
              }`}
            >
              {status === "new" ? "Not saved yet" : status}
            </span>
            {dirty ? (
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-500" />
                Unsaved changes
              </span>
            ) : record ? (
              <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500" />
                Saved
              </span>
            ) : null}

            <div className="ml-auto flex flex-wrap items-center gap-2">
              {record && hasVote ? (
                <Link className={BUTTON} href={resultsHref(record.id)}>
                  Results
                </Link>
              ) : null}
              {record ? (
                <div className="relative">
                  <button
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    aria-label="More actions"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-midnight transition hover:border-cyan"
                    onClick={() => setMenuOpen((open) => !open)}
                    type="button"
                  >
                    <MoreHorizontal aria-hidden="true" size={16} />
                  </button>
                  {menuOpen ? (
                    <>
                      <button
                        aria-label="Close menu"
                        className="fixed inset-0 z-10 cursor-default"
                        onClick={() => setMenuOpen(false)}
                        tabIndex={-1}
                        type="button"
                      />
                      <div
                        className="absolute right-0 top-12 z-20 w-48 rounded-xl border border-line bg-white p-1 shadow-card"
                        role="menu"
                      >
                        <button
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-bold text-midnight hover:bg-cloud disabled:opacity-50"
                          disabled={saving}
                          onClick={() => {
                            setMenuOpen(false);
                            void handleDuplicate();
                          }}
                          role="menuitem"
                          type="button"
                        >
                          <Copy aria-hidden="true" size={14} />
                          Duplicate
                        </button>
                        {record.status !== "archived" ? (
                          <button
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-bold text-midnight hover:bg-cloud"
                            onClick={() => {
                              setMenuOpen(false);
                              setDialog("archive");
                            }}
                            role="menuitem"
                            type="button"
                          >
                            <Archive aria-hidden="true" size={14} />
                            Archive
                          </button>
                        ) : null}
                        <button
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-bold text-red-700 hover:bg-red-50"
                          onClick={() => {
                            setMenuOpen(false);
                            setDialog("delete");
                          }}
                          role="menuitem"
                          type="button"
                        >
                          <Trash2 aria-hidden="true" size={14} />
                          Delete
                        </button>
                      </div>
                    </>
                  ) : null}
                </div>
              ) : null}
              <button
                className={BUTTON}
                disabled={saving || !loaded}
                onClick={() => void handleSave()}
                type="button"
              >
                <Save aria-hidden="true" size={14} />
                Save draft
              </button>
              <button
                className={PRIMARY_BUTTON}
                disabled={saving || !loaded || closed}
                onClick={() => setDialog("publish")}
                type="button"
              >
                <Send aria-hidden="true" size={14} />
                Publish
              </button>
            </div>
          </div>
        </header>

        <div className="px-6 py-6 md:px-9">
          {error.length > 0 ? (
            <ul className="mb-4 list-disc space-y-1 pl-5 text-sm font-bold text-red-700">
              {error.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : null}
          {notice ? <p className="mb-4 text-sm font-bold text-emerald-700">{notice}</p> : null}

          {!isNew && !loaded ? (
            <p className="text-sm font-semibold text-muted">Loading event modal…</p>
          ) : !loaded ? null : view === "custom" ? (
            <>
              {kind === "custom" ? (
                <p className="mb-4 rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold text-midnight">
                  This event uses custom blocks, so it opens in the block editor.
                </p>
              ) : resolveKind(draft.blocks, kind) === kind ? (
                <button
                  className="mb-4 text-sm font-bold text-cyanDeep underline-offset-2 hover:underline"
                  onClick={() => setBlockEditor(false)}
                  type="button"
                >
                  Back to the simple editor
                </button>
              ) : null}
              {needsBlocksV2(draft.blocks) ? (
                <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                  {BLOCKS_V2_NOTE}
                </p>
              ) : null}
              <div role="tablist" aria-label="Event modal sections" className="mb-6 flex flex-wrap gap-2">
                {EDITOR_TABS.filter((item) => tabs.includes(item.id)).map((item) => (
                  <button
                    aria-selected={currentTab === item.id}
                    className={`h-9 rounded-full px-4 text-xs font-bold transition ${
                      currentTab === item.id
                        ? "bg-midnight text-aqua"
                        : "border border-line bg-white text-midnight hover:border-cyan"
                    }`}
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    role="tab"
                    type="button"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {currentTab === "content" ? (
                <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
                  <div className="min-w-0 flex-1">
                    <BlocksTab
                      draft={draft}
                      onChange={patchDraft}
                      onUnauthorized={handleUnauthorized}
                      token={token}
                    />
                  </div>
                  <div className="w-full xl:sticky xl:top-24 xl:w-[360px] xl:shrink-0">
                    <PreviewPanel draft={draft} kind="custom" onUnauthorized={handleUnauthorized} token={token} />
                  </div>
                </div>
              ) : null}
              {currentTab === "schedule" ? <ScheduleTab draft={draft} onChange={patchDraft} /> : null}
              {currentTab === "audience" ? <AudienceFrequencyTab draft={draft} onChange={patchDraft} /> : null}
              {currentTab === "rules" ? <RulesTab draft={draft} onChange={patchDraft} /> : null}
              {currentTab === "results" && record ? (
                <ResultsTab
                  modalId={record.id}
                  onChanged={() => void refreshRecord()}
                  onUnauthorized={handleUnauthorized}
                  resolution={record.resolution}
                  status={record.status}
                  token={token}
                  voteBlocks={voteBlocksOf(record?.blocks ?? [])}
                />
              ) : null}
            </>
          ) : (
            <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
              <div className="min-w-0 flex-1 space-y-4">
                {view === "image" ? <ImageEditor {...editorProps} /> : null}
                {view === "promo" ? <PromoEditor {...editorProps} /> : null}
                {view === "match" ? <MatchEditor {...editorProps} /> : null}
                <button
                  className="text-xs font-bold text-muted underline-offset-2 hover:text-midnight hover:underline"
                  onClick={() => setBlockEditor(true)}
                  type="button"
                >
                  Open the block editor
                </button>
              </div>
              <div className="w-full xl:sticky xl:top-24 xl:w-[380px] xl:shrink-0">
                <PreviewPanel draft={draft} kind={view} onUnauthorized={handleUnauthorized} token={token} />
              </div>
            </div>
          )}
        </div>
      </div>

      <dialog
        ref={publishRef}
        aria-labelledby="publish-dialog-title"
        className={DIALOG}
        onClick={(event) => {
          if (event.target === publishRef.current) setDialog(null);
        }}
        onClose={() => setDialog((current) => (current === "publish" ? null : current))}
      >
        {dialog === "publish" ? (
          <div className="p-6">
            <h3 id="publish-dialog-title" className="font-display text-lg font-black text-midnight">
              Ready to publish?
            </h3>
            <ul className="mt-4 space-y-2">
              {checklist.map((item) => (
                <li key={item.label} className="flex items-center gap-2.5 text-sm font-semibold text-midnight">
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 flex-none items-center justify-center rounded-full text-[11px] font-black ${
                      item.ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {item.ok ? <Check size={12} /> : "!"}
                  </span>
                  <span className="flex-1">{item.label}</span>
                  {item.ok ? null : (
                    <button
                      className="text-xs font-bold text-cyanDeep underline-offset-2 hover:underline"
                      onClick={() => fixItem(item.section)}
                      type="button"
                    >
                      Fix
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-xl bg-cloud px-4 py-3 text-xs leading-5 text-muted">
              {publishSummary(draft)}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button className={BUTTON} onClick={() => setDialog(null)} type="button">
                Keep editing
              </button>
              <button className={PRIMARY_BUTTON} disabled={!allOk || saving} onClick={confirmPublish} type="button">
                Publish
              </button>
            </div>
          </div>
        ) : null}
      </dialog>

      <dialog
        ref={archiveRef}
        aria-labelledby="archive-dialog-title"
        className={DIALOG}
        onCancel={(event) => {
          if (saving) event.preventDefault();
        }}
        onClick={(event) => {
          if (event.target === archiveRef.current && !saving) setDialog(null);
        }}
        onClose={() => setDialog((current) => (current === "archive" ? null : current))}
      >
        {dialog === "archive" ? (
          <div className="p-6">
            <h3 id="archive-dialog-title" className="text-lg font-black text-midnight">
              Archive this event?
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted">
              It stops showing in the app and moves to the archived list.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button className={BUTTON} disabled={saving} onClick={() => setDialog(null)} type="button">
                Cancel
              </button>
              <button
                className="inline-flex h-10 items-center rounded-xl bg-red-700 px-4 text-xs font-bold text-white disabled:opacity-50"
                disabled={saving}
                onClick={() => void handleArchive()}
                type="button"
              >
                Yes, archive it
              </button>
            </div>
          </div>
        ) : null}
      </dialog>

      <dialog
        ref={deleteRef}
        aria-labelledby="delete-dialog-title"
        className={DIALOG}
        onCancel={(event) => {
          if (saving) event.preventDefault();
        }}
        onClick={(event) => {
          if (event.target === deleteRef.current && !saving) setDialog(null);
        }}
        onClose={() => setDialog((current) => (current === "delete" ? null : current))}
      >
        {dialog === "delete" ? (
          <div className="p-6">
            <h3 id="delete-dialog-title" className="text-lg font-black text-red-700">
              Delete event?
            </h3>
            <p className="mt-3 text-sm font-semibold text-midnight">{draft.title.trim() || "Untitled event"}</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Deletes it for good, with its stats, votes and winners. This cannot be undone.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button className={BUTTON} disabled={saving} onClick={() => setDialog(null)} type="button">
                Cancel
              </button>
              <button
                className="inline-flex h-10 items-center rounded-xl bg-red-700 px-4 text-xs font-bold text-white disabled:opacity-50"
                disabled={saving}
                onClick={() => void handleDelete()}
                type="button"
              >
                Yes, delete it
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
