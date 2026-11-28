"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  ListTodo,
  Network,
  Pencil,
  Plus,
  Users,
} from "lucide-react";
import { matchesStatus } from "@/utils/status";
import { roleLabel } from "@/lib/roles";
import IssueModal from "../IssueModal";
import IssueList from "../IssueList";
import Avatar from "../Avatar";
import TechBadges from "../TechBadges";
import ProjectTree from "../tree/ProjectTree";

const TABS = [
  { id: "issues", label: "Issues", icon: ListTodo },
  { id: "structure", label: "Structure", icon: Network },
];

export default function ProjectView({
  project,
  currentUser,
  onEditProject,
  onOpenTeam,
  onProjectUpdated,
}) {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [mineOnly, setMineOnly] = useState(false);
  const [tab, setTab] = useState("issues");

  // Modal state: { mode: "create" } | { mode: "edit", issue }
  const [modal, setModal] = useState(null);

  const isLead = Boolean(project.isLead);

  const fetchIssues = useCallback(async () => {
    if (!project?._id) return;
    setLoading(true);

    try {
      const res = await fetch(
        `/api/issue?projectId=${encodeURIComponent(project._id)}`
      );
      const data = await res.json();

      setIssues(res.ok ? data.issues || [] : []);
    } catch (err) {
      console.error("Failed to fetch issues:", err);
      setIssues([]);
    } finally {
      setLoading(false);
    }
  }, [project?._id]);

  useEffect(() => {
    fetchIssues();
  }, [fetchIssues]);

  // ----- mutations -----

  const handleSave = async (payload, issue) => {
    const res = await fetch(issue ? `/api/issue/${issue._id}` : "/api/issue", {
      method: issue ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        issue ? payload : { ...payload, projectId: project._id }
      ),
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.message || "Failed to save issue");

    await fetchIssues();
  };

  const handleAction = async (issue, action, payload = {}) => {
    const res = await fetch(`/api/issue/${issue._id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload }),
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.message || "Action failed");

    await fetchIssues();
  };

  const handleDeleteIssue = async (issueId) => {
    if (!confirm("Are you sure you want to delete this issue?")) return;

    try {
      const res = await fetch(`/api/issue/${issueId}`, { method: "DELETE" });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Failed to delete issue");

      await fetchIssues();
    } catch (err) {
      console.error("Delete issue error:", err);
      alert(err.message || "Failed to delete issue");
    }
  };

  // ----- derived -----

  const filePaths = useMemo(
    () =>
      (project.treeNodes || [])
        .filter((n) => n.type === "file")
        .map((n) => n.path)
        .sort(),
    [project.treeNodes]
  );

  const open = issues.filter((i) => matchesStatus(i.status, "OPEN"));
  const inProgress = issues.filter((i) => matchesStatus(i.status, "IN-PROGRESS"));
  const inReview = issues.filter((i) => matchesStatus(i.status, "IN-REVIEW"));
  const closed = issues.filter((i) => matchesStatus(i.status, "CLOSED"));

  const total = issues.length;
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);

  const visibleIssues = issues.filter((issue) => {
    if (mineOnly && issue.assigneeId !== currentUser.id) return false;
    if (filter === "ALL") return true;
    return matchesStatus(issue.status, filter);
  });

  const awaitingMyReview = isLead ? inReview.length : 0;

  const stats = [
    { label: "Total Issues", value: total, icon: ListTodo, tone: "text-zinc-400", iconTone: "text-zinc-500" },
    { label: "Open", value: open.length, icon: AlertCircle, tone: "text-amber-400", iconTone: "text-amber-400/80" },
    { label: "In Progress", value: inProgress.length, icon: Clock, tone: "text-blue-400", iconTone: "text-blue-400/80" },
    { label: "In Review", value: inReview.length, icon: Eye, tone: "text-violet-300", iconTone: "text-violet-300/80" },
    { label: "Closed", value: closed.length, icon: CheckCircle2, tone: "text-emerald-400", iconTone: "text-emerald-400/80" },
  ];

  const team = [project.owner, ...project.members].filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-zinc-700/50 bg-zinc-800/80 px-2 py-0.5 font-mono text-xs font-medium text-zinc-300">
              {project.key}
            </span>
            <span className="text-xs text-zinc-500">
              {isLead ? "You lead this project" : `Led by ${project.owner?.name || "—"}`}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-2">
            <h2 className="truncate text-2xl font-bold tracking-tight text-zinc-100">
              {project.name}
            </h2>
            {isLead && (
              <button
                onClick={() => onEditProject(project)}
                className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
                title="Edit project"
                aria-label="Edit project"
              >
                <Pencil size={15} />
              </button>
            )}
          </div>

          <p className="mt-1 max-w-xl text-sm text-zinc-400">
            {project.description || "No description provided for this project."}
          </p>

          <TechBadges techStack={project.techStack} className="mt-3" />
          {isLead && project.techStack.length === 0 && (
            <button
              onClick={() => onEditProject(project)}
              className="mt-3 text-xs text-zinc-500 hover:text-blue-400"
            >
              + Add the tech stack
            </button>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-3 sm:items-end">
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenTeam}
              className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800"
              title={team.map((m) => `${m.name} (${roleLabel(m.role)})`).join("\n")}
            >
              <div className="flex -space-x-2">
                {team.slice(0, 4).map((m) => (
                  <Avatar
                    key={m._id}
                    user={m}
                    size={22}
                    className="ring-2 ring-zinc-900"
                  />
                ))}
              </div>
              <Users size={14} className="text-zinc-500" />
              Team ({team.length})
            </button>

            {isLead && (
              <button
                onClick={() => setModal({ mode: "create" })}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-medium text-white shadow-lg hover:bg-blue-500"
              >
                <Plus size={16} /> Create Issue
              </button>
            )}
          </div>
        </div>
      </div>

      {/* REVIEW REMINDER */}
      {awaitingMyReview > 0 && (
        <button
          onClick={() => {
            setTab("issues");
            setFilter("IN-REVIEW");
          }}
          className="flex w-full items-center gap-3 rounded-2xl border border-violet-500/25 bg-violet-500/5 px-5 py-3 text-left transition hover:bg-violet-500/10"
        >
          <Eye size={18} className="shrink-0 text-violet-300" />
          <span className="text-sm text-violet-200">
            {awaitingMyReview} issue{awaitingMyReview > 1 ? "s are" : " is"}{" "}
            waiting for your review
          </span>
          <span className="ml-auto text-xs text-violet-300/80">Review →</span>
        </button>
      )}

      {/* METRICS CARDS */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {stats.map(({ label, value, icon: Icon, tone, iconTone }) => (
          <div
            key={label}
            className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5 backdrop-blur-sm"
          >
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium uppercase tracking-wider ${tone}`}>
                {label}
              </span>
              <Icon size={18} className={iconTone} />
            </div>
            <p className="mt-3 text-3xl font-bold text-zinc-100">{value}</p>
          </div>
        ))}
      </div>

      {/* DISTRIBUTION BAR */}
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 backdrop-blur-sm">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-200">Status Distribution</h3>
          <span className="text-xs text-zinc-500">{pct(closed.length)}% Completed</span>
        </div>

        <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-800/60 p-0.5">
          <div style={{ width: `${pct(open.length)}%` }} className="bg-amber-500 transition-all duration-500" />
          <div style={{ width: `${pct(inProgress.length)}%` }} className="bg-blue-500 transition-all duration-500" />
          <div style={{ width: `${pct(inReview.length)}%` }} className="bg-violet-500 transition-all duration-500" />
          <div style={{ width: `${pct(closed.length)}%` }} className="bg-emerald-500 transition-all duration-500" />
        </div>
      </div>

      {/* TABS */}
      <div className="flex gap-1 border-b border-zinc-800">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              tab === id
                ? "border-blue-500 text-zinc-100"
                : "border-transparent text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {tab === "issues" ? (
        <IssueList
          issues={visibleIssues}
          loading={loading}
          filter={filter}
          setFilter={setFilter}
          mineOnly={mineOnly}
          setMineOnly={setMineOnly}
          canDelete={isLead}
          onSelectIssue={(issue) => setModal({ mode: "edit", issue })}
          onDeleteIssue={handleDeleteIssue}
        />
      ) : (
        <ProjectTree
          project={project}
          issues={issues}
          isLead={isLead}
          onProjectUpdated={onProjectUpdated}
          onOpenIssue={(issue) => setModal({ mode: "edit", issue })}
        />
      )}

      {modal && (
        <IssueModal
          key={modal.issue?._id ?? "new"}
          isOpen
          mode={modal.mode}
          issue={modal.issue}
          project={project}
          currentUser={currentUser}
          filePaths={filePaths}
          onClose={() => setModal(null)}
          onSave={handleSave}
          onAction={handleAction}
        />
      )}
    </div>
  );
}
