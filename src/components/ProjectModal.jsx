"use client";

import { useState } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import TechStackInput from "@/components/TechStackInput";

const field =
  "mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:border-blue-500 focus:outline-none";

function autoKey(name) {
  return name
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 5);
}

const EMPTY = { name: "", key: "", description: "", techStack: [] };

function initialForm(mode, project) {
  if (mode === "edit" && project) {
    return {
      name: project.name || "",
      key: project.key || "",
      description: project.description || "",
      techStack: project.techStack || [],
    };
  }
  return EMPTY;
}

/*
  Create or edit a project. Editing (name, key, description, tech stack and
  deleting) is only reachable by the team lead; the API enforces it too.
*/
export default function ProjectModal({
  isOpen,
  mode, // "create" | "edit"
  project,
  onClose,
  onSaved,
  onDeleted,
}) {
  // Mounted fresh each time it opens (see DashboardShell).
  const [form, setForm] = useState(() => initialForm(mode, project));
  const [keyTouched, setKeyTouched] = useState(mode === "edit");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const isEdit = mode === "edit";

  function handleNameChange(e) {
    const name = e.target.value;
    setForm((prev) => ({
      ...prev,
      name,
      key: keyTouched ? prev.key : autoKey(name),
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch(
        isEdit ? `/api/project/${project._id}` : "/api/project",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to save project");
      }

      onSaved(data.project);
      onClose();
    } catch (err) {
      setError(err.message || "An error occurred");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (
      !confirm(
        `Delete "${project.name}" and all of its issues? This cannot be undone.`
      )
    ) {
      return;
    }

    setDeleting(true);
    setError("");

    try {
      const res = await fetch(`/api/project/${project._id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Failed to delete project");

      onDeleted(project._id);
      onClose();
    } catch (err) {
      setError(err.message || "Failed to delete project");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <h3 className="text-lg font-bold text-zinc-100">
            {isEdit ? "Edit Project" : "Create New Project"}
          </h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-zinc-400">
              Project Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Website Redesign"
              value={form.name}
              onChange={handleNameChange}
              className={field}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400">
              Key (Prefix)
            </label>
            <input
              type="text"
              required
              maxLength={10}
              placeholder="e.g. WEB"
              value={form.key}
              onChange={(e) => {
                setKeyTouched(true);
                setForm({ ...form, key: e.target.value.toUpperCase() });
              }}
              className={field}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400">
              Tech Stack
            </label>
            <div className="mt-1">
              <TechStackInput
                value={form.techStack}
                onChange={(techStack) => setForm({ ...form, techStack })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Brief overview of the project"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={field}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {isEdit ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || submitting}
                className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50"
              >
                {deleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 size={14} />
                )}
                Delete project
              </button>
            ) : (
              <span />
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || deleting}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-blue-500 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isEdit ? "Save Changes" : "Create Project"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
