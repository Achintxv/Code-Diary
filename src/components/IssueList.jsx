import { Loader2, Trash2, FileCode } from "lucide-react";
import StatusBadge from "./StatusBadge";
import AssigneeChip from "./AssigneeChip";

const FILTERS = [
  { id: "ALL", label: "All" },
  { id: "OPEN", label: "Open" },
  { id: "IN-PROGRESS", label: "In Progress" },
  { id: "IN-REVIEW", label: "In Review" },
  { id: "CLOSED", label: "Closed" },
];

export default function IssueList({
  issues,
  loading,
  filter,
  setFilter,
  mineOnly,
  setMineOnly,
  canDelete,
  onSelectIssue,
  onDeleteIssue,
}) {
  return (
    <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 backdrop-blur-sm">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <h3 className="text-base font-semibold text-zinc-200">Issues</h3>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMineOnly(!mineOnly)}
            aria-pressed={mineOnly}
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              mineOnly
                ? "border-blue-500/40 bg-blue-500/10 text-blue-300"
                : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Assigned to me
          </button>

          <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                  filter === f.id
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-zinc-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          <span className="text-xs">Loading issues...</span>
        </div>
      ) : issues.length === 0 ? (
        <div className="py-12 text-center text-zinc-500">
          <p className="text-sm">No issues found.</p>
        </div>
      ) : (
        <div className="divide-y divide-zinc-800/60">
          {issues.map((issue) => (
            <div
              key={issue._id}
              onClick={() => onSelectIssue(issue)}
              className="group flex cursor-pointer items-center justify-between gap-4 rounded-lg px-3 py-3.5 transition hover:bg-zinc-800/30"
            >
              <div className="flex min-w-0 items-center gap-3">
                <StatusBadge status={issue.status} />
                <div className="min-w-0">
                  <span className="block truncate text-sm font-medium text-zinc-200 group-hover:text-white">
                    {issue.title}
                  </span>
                  {issue.filePath && (
                    <span className="mt-0.5 flex items-center gap-1 truncate font-mono text-[11px] text-zinc-500">
                      <FileCode size={11} className="shrink-0" />
                      {issue.filePath}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3 text-xs text-zinc-500">
                <AssigneeChip assignee={issue.assignee} />

                {issue.priority && (
                  <span className="hidden rounded border border-zinc-700/40 bg-zinc-800/50 px-2 py-0.5 capitalize text-zinc-400 sm:inline">
                    {String(issue.priority).toLowerCase()}
                  </span>
                )}

                {canDelete && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteIssue(issue._id);
                    }}
                    className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-red-500/10 hover:text-red-400"
                    title="Delete Issue"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
