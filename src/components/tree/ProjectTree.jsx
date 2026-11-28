"use client";

import { useMemo, useState } from "react";
import { Loader2, Network, Pencil, Save, X } from "lucide-react";
import { buildTree, expandNodes } from "@/lib/tree";
import TreeDiagram from "./TreeDiagram";
import TreeEditor from "./TreeEditor";

/*
  The "Structure" tab: an interactive diagram of the project's files, with a
  notification badge on every file that has issues. The lead can edit the tree;
  members get a read-only view.
*/
export default function ProjectTree({
  project,
  issues,
  isLead,
  onProjectUpdated,
  onOpenIssue,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const savedNodes = project.treeNodes || [];
  const nodes = editing ? draft : savedNodes;

  const tree = useMemo(
    () => buildTree({ nodes, issues, rootName: project.name }),
    [nodes, issues, project.name]
  );

  // Files that issues point at but the saved tree doesn't contain.
  const missingPaths = useMemo(() => {
    const out = [];
    const walk = (node) => {
      if (node.virtual && node.type === "file") out.push(node.path);
      node.children.forEach(walk);
    };
    walk(tree.root);
    return out;
  }, [tree]);

  const dirty = useMemo(
    () =>
      editing &&
      JSON.stringify(expandNodes(draft)) !==
        JSON.stringify(expandNodes(savedNodes)),
    [editing, draft, savedNodes]
  );

  const startEditing = () => {
    setDraft(expandNodes(savedNodes));
    setError("");
    setEditing(true);
  };

  const cancelEditing = () => {
    if (dirty && !confirm("Discard your unsaved structure changes?")) return;
    setEditing(false);
    setError("");
  };

  const save = async () => {
    setSaving(true);
    setError("");

    try {
      const res = await fetch(`/api/project/${project._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ treeNodes: draft }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Failed to save structure");

      onProjectUpdated(data.project);
      setEditing(false);
    } catch (err) {
      setError(err.message || "Failed to save structure");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-200">
            <Network size={17} className="text-zinc-500" />
            Project structure
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500">
            Hover a file with a badge to see its issues, click it to pin the
            list. Drag to pan, scroll to zoom.
          </p>
        </div>

        {isLead &&
          (editing ? (
            <div className="flex items-center gap-2">
              {error && <span className="text-xs text-red-400">{error}</span>}
              <button
                type="button"
                onClick={cancelEditing}
                disabled={saving}
                className="flex items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              >
                <X size={14} /> Cancel
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving || !dirty}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
              >
                {saving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Save size={14} />
                )}
                Save structure
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={startEditing}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800 hover:text-white"
            >
              <Pencil size={14} /> Edit structure
            </button>
          ))}
      </div>

      <div className="flex h-[calc(100vh-17rem)] min-h-[460px] gap-3">
        <div className="min-w-0 flex-1">
          {/* keyed so the view re-fits when switching project */}
          <TreeDiagram
            key={project._id}
            tree={tree}
            onOpenIssue={onOpenIssue}
            emptyMessage={
              isLead
                ? "No structure yet. Click Edit structure to add files, or paste your folder tree to build the diagram in one go."
                : "The team lead hasn't added the project structure yet."
            }
          />
        </div>

        {editing && (
          <aside className="w-80 shrink-0 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/60">
            <TreeEditor
              nodes={draft}
              onChange={setDraft}
              missingPaths={missingPaths}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
