"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  MessageSquareWarning,
  RotateCcw,
  Send,
  Undo2,
  X,
  Play,
} from "lucide-react";
import AssigneeChip from "@/components/AssigneeChip";
import StatusBadge from "@/components/StatusBadge";
import { getIssuePermissions } from "@/lib/permissions";

const field =
  "mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:border-blue-500 focus:outline-none disabled:opacity-60";

function toForm(issue) {
  return {
    title: issue.title || "",
    description: issue.description || "",
    solution: issue.solution || "",
    lessonLearned: issue.lessonLearned || "",
    priority: (issue.priority || "medium").toLowerCase(),
    status: (issue.status || "open").toLowerCase(),
    filePath: issue.filePath || "",
    assigneeId: issue.assigneeId || "",
  };
}

const EMPTY = {
  title: "",
  description: "",
  solution: "",
  lessonLearned: "",
  priority: "medium",
  status: "open",
  filePath: "",
  assigneeId: "",
};

function ReadOnly({ children, empty }) {
  const hasContent = Boolean(children && String(children).trim());

  return (
    <div
      className={`mt-1 min-h-[2.5rem] whitespace-pre-wrap rounded-lg border border-zinc-800/70 bg-zinc-950/40 px-3 py-2 text-sm ${
        hasContent ? "text-zinc-300" : "italic text-zinc-600"
      }`}
    >
      {hasContent ? children : empty}
    </div>
  );
}

function Section({ number, title, hint, children }) {
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[11px] font-bold text-zinc-300">
          {number}
        </span>
        <label className="text-xs font-semibold text-zinc-300">{title}</label>
        {hint && <span className="text-[11px] text-zinc-600">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

/*
  Create / edit / review an issue.

  Lead:    edits everything, assigns, reviews submissions.
  Member:  title + problem description are read-only. On an issue assigned to
           them they write the solution approach and lesson learned, then
           submit for review.
*/
export default function IssueModal({
  isOpen,
  onClose,
  mode, // "create" | "edit"
  issue,
  project,
  currentUser,
  filePaths = [],
  onSave, // (payload, issue|null) => Promise
  onAction, // (issue, action, payload) => Promise
}) {
  const isCreate = mode === "create";

  // Mounted fresh each time it opens (see ProjectView), so state can start
  // from the issue directly - no empty first paint.
  const [form, setForm] = useState(() =>
    issue && !isCreate ? toForm(issue) : EMPTY
  );
  const [reviewNote, setReviewNote] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const isLead = Boolean(project?.isLead);

  const perms = useMemo(
    () =>
      isCreate
        ? null
        : getIssuePermissions({ isLead, userId: currentUser?.id, issue }),
    [isCreate, isLead, currentUser?.id, issue]
  );

  const team = useMemo(
    () => (project ? [project.owner, ...project.members].filter(Boolean) : []),
    [project]
  );

  if (!isOpen) return null;

  const canEditCore = isCreate ? isLead : perms.canEditCore;
  const canEditWriteup = !isCreate && perms.canEditWriteup;
  const canSave = canEditCore || canEditWriteup;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function run(name, fn) {
    setBusy(name);
    setError("");
    try {
      await fn();
      onClose();
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setBusy("");
    }
  }

  function buildPayload() {
    if (isLead) {
      const payload = {
        title: form.title,
        description: form.description,
        priority: form.priority,
        filePath: form.filePath,
        assigneeId: form.assigneeId || null,
      };
      if (!isCreate) {
        payload.status = form.status;
        payload.solution = form.solution;
        payload.lessonLearned = form.lessonLearned;
      }
      return payload;
    }

    // Members may only send the write-up.
    return { solution: form.solution, lessonLearned: form.lessonLearned };
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSave) return;
    run("save", () => onSave(buildPayload(), isCreate ? null : issue));
  };

  const act = (name, action, payload) =>
    run(name, () => onAction(issue, action, payload));

  const assignee = team.find((m) => m._id === form.assigneeId) || null;
  const needsWriteupLock = !isCreate && !canEditWriteup && !isLead;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <h3 className="truncate text-lg font-bold text-zinc-100">
              {isCreate ? "Create New Issue" : "Issue"}
            </h3>
            {!isCreate && <StatusBadge status={issue.status} />}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {error && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">
                {error}
              </div>
            )}

            {!isCreate && issue.reviewNote && issue.status !== "closed" && (
              <div className="flex gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5">
                <MessageSquareWarning
                  size={18}
                  className="mt-0.5 shrink-0 text-amber-400"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-amber-300">
                    Changes requested by the lead
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-amber-100/80">
                    {issue.reviewNote}
                  </p>
                </div>
              </div>
            )}

            {/* TITLE */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400">
                Title
              </label>
              {canEditCore ? (
                <input
                  type="text"
                  required
                  placeholder="e.g. Navbar overlaps content on mobile"
                  value={form.title}
                  onChange={set("title")}
                  className={field}
                />
              ) : (
                <p className="mt-1 text-base font-semibold text-zinc-100">
                  {form.title}
                </p>
              )}
            </div>

            {/* META */}
            {canEditCore ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-400">
                    Assigned to
                  </label>
                  <select
                    value={form.assigneeId}
                    onChange={set("assigneeId")}
                    className={field}
                  >
                    <option value="">Unassigned</option>
                    {team.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name}
                        {m._id === project.owner?._id ? " (Lead)" : ""}
                      </option>
                    ))}
                  </select>
                  {assignee && (
                    <div className="mt-1.5">
                      <AssigneeChip assignee={assignee} />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400">
                    File
                  </label>
                  <input
                    type="text"
                    list="issue-file-paths"
                    placeholder="e.g. src/app/page.js"
                    value={form.filePath}
                    onChange={set("filePath")}
                    className={`${field} font-mono text-xs`}
                  />
                  <datalist id="issue-file-paths">
                    {filePaths.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                  <p className="mt-1 text-[11px] text-zinc-600">
                    Pins this issue on the structure diagram.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={set("priority")}
                    className={field}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>

                {!isCreate && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-400">
                      Status
                    </label>
                    <select
                      value={form.status}
                      onChange={set("status")}
                      className={field}
                    >
                      <option value="open">Open</option>
                      <option value="in-progress">In Progress</option>
                      <option value="in-review">In Review</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-500">
                <span className="flex items-center gap-2">
                  Assigned to <AssigneeChip assignee={issue.assignee} />
                </span>
                <span className="capitalize">
                  Priority:{" "}
                  <span className="text-zinc-300">{form.priority}</span>
                </span>
                {form.filePath && (
                  <span>
                    File:{" "}
                    <span className="font-mono text-zinc-300">
                      {form.filePath}
                    </span>
                  </span>
                )}
              </div>
            )}

            {/* 1. DESCRIPTION */}
            <Section number={1} title="Description of the problem">
              {canEditCore ? (
                <textarea
                  rows={4}
                  placeholder="What went wrong? Steps to reproduce, error messages, expected vs actual behaviour…"
                  value={form.description}
                  onChange={set("description")}
                  className={field}
                />
              ) : (
                <ReadOnly empty="No description provided.">
                  {form.description}
                </ReadOnly>
              )}
            </Section>

            {!isCreate && (
              <>
                {/* 2. SOLUTION */}
                <Section
                  number={2}
                  title="Solution approach"
                  hint="what you changed and how it worked"
                >
                  {canEditWriteup ? (
                    <textarea
                      rows={5}
                      placeholder="Describe the changes you made and why they fixed it…"
                      value={form.solution}
                      onChange={set("solution")}
                      className={field}
                    />
                  ) : (
                    <ReadOnly empty="No solution written yet.">
                      {form.solution}
                    </ReadOnly>
                  )}
                </Section>

                {/* 3. LESSON LEARNED */}
                <Section number={3} title="Lesson learned">
                  {canEditWriteup ? (
                    <textarea
                      rows={3}
                      placeholder="What would you do differently? What should the team remember?"
                      value={form.lessonLearned}
                      onChange={set("lessonLearned")}
                      className={field}
                    />
                  ) : (
                    <ReadOnly empty="Nothing recorded yet.">
                      {form.lessonLearned}
                    </ReadOnly>
                  )}
                </Section>

                {needsWriteupLock && (
                  <p className="text-[11px] leading-relaxed text-zinc-500">
                    {perms.isAssignee
                      ? issue.status === "in-review"
                        ? "Submitted for review. Withdraw it if you need to make more changes."
                        : "This issue is closed."
                      : "Only the developer this issue is assigned to can write the solution."}
                  </p>
                )}

                {/* LEAD REVIEW PANEL */}
                {perms.canReview && (
                  <div className="space-y-3 rounded-xl border border-violet-500/25 bg-violet-500/5 p-4">
                    <div>
                      <p className="text-xs font-semibold text-violet-300">
                        Submitted for review
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        Approve to close the issue, or send it back with a note
                        about what to change.
                      </p>
                    </div>
                    <textarea
                      rows={2}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Note for the developer (required to request changes)"
                      className={field}
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={Boolean(busy)}
                        onClick={() =>
                          act("request", "request-changes", { note: reviewNote })
                        }
                        className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 px-3 py-2 text-xs font-medium text-amber-300 hover:bg-amber-500/10 disabled:opacity-50"
                      >
                        {busy === "request" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Undo2 size={14} />
                        )}
                        Request changes
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(busy)}
                        onClick={() => act("approve", "approve")}
                        className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {busy === "approve" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 size={14} />
                        )}
                        Approve &amp; close
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* FOOTER */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 px-6 py-4">
            <div className="flex flex-wrap gap-2">
              {!isCreate && !isLead && perms.canStart && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => act("start", "start")}
                  className="flex items-center gap-1.5 rounded-lg border border-blue-500/40 px-3 py-2 text-xs font-medium text-blue-300 hover:bg-blue-500/10 disabled:opacity-50"
                >
                  {busy === "start" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play size={14} />
                  )}
                  Start working
                </button>
              )}

              {!isCreate && perms.canWithdraw && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => act("withdraw", "withdraw")}
                  className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
                >
                  {busy === "withdraw" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Undo2 size={14} />
                  )}
                  Withdraw submission
                </button>
              )}

              {!isCreate && perms.canReopen && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => act("reopen", "reopen")}
                  className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
                >
                  {busy === "reopen" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw size={14} />
                  )}
                  Reopen
                </button>
              )}
            </div>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              >
                {canSave ? "Cancel" : "Close"}
              </button>

              {!isCreate && !isLead && perms.canSubmit && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    act("submit", "submit", {
                      solution: form.solution,
                      lessonLearned: form.lessonLearned,
                    })
                  }
                  className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-50"
                >
                  {busy === "submit" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send size={14} />
                  )}
                  Submit for review
                </button>
              )}

              {canSave && (
                <button
                  type="submit"
                  disabled={Boolean(busy)}
                  className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  {busy === "save" && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {isCreate ? "Create Issue" : "Save Changes"}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
