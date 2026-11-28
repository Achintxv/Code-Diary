"use client";

import { useMemo, useState } from "react";
import {
  FileCode,
  FilePlus,
  Folder,
  FolderPlus,
  Pencil,
  Trash2,
  Upload,
  Sparkles,
} from "lucide-react";
import {
  addNode,
  buildTree,
  expandNodes,
  parseTreeText,
  removeNode,
  renameNode,
} from "@/lib/tree";

const inputClass =
  "w-full rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100 placeholder-zinc-600 focus:border-blue-500 focus:outline-none";

/*
  Outline editor for the project's structure. Fully controlled: it receives the
  draft `nodes` list and reports every change through `onChange`.
*/
export default function TreeEditor({ nodes, onChange, missingPaths = [] }) {
  const [adding, setAdding] = useState(null); // { parent, type }
  const [renaming, setRenaming] = useState(null); // path
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [notice, setNotice] = useState("");

  const { root } = useMemo(() => buildTree({ nodes }), [nodes]);

  const reset = () => {
    setAdding(null);
    setRenaming(null);
    setValue("");
    setError("");
  };

  const startAdd = (parent, type) => {
    reset();
    setNotice("");
    setAdding({ parent, type });
  };

  const startRename = (node) => {
    reset();
    setNotice("");
    setRenaming(node.path);
    setValue(node.name);
  };

  const submit = (e) => {
    e.preventDefault();

    const result = adding
      ? addNode(nodes, adding.parent, value, adding.type)
      : renameNode(nodes, renaming, value);

    if (result.error) {
      setError(result.error);
      return;
    }

    onChange(result.nodes);
    reset();
  };

  const handleRemove = (node) => {
    const count = node.children.length
      ? ` and everything inside it (${countAll(node)} items)`
      : "";
    if (!confirm(`Remove "${node.name}"${count} from the tree?`)) return;
    onChange(removeNode(nodes, node.path));
    reset();
  };

  const runImport = (mode) => {
    const parsed = parseTreeText(importText);

    if (parsed.length === 0) {
      setNotice("Nothing recognised - paste file paths, an indented outline or `tree` output.");
      return;
    }

    if (mode === "replace" && nodes.length > 0) {
      if (!confirm("Replace the whole tree with the pasted structure?")) return;
    }

    const next = expandNodes(mode === "replace" ? parsed : [...nodes, ...parsed]);
    onChange(next);
    setNotice(`${mode === "replace" ? "Loaded" : "Merged"} ${next.length} entries.`);
    setImportText("");
    setShowImport(false);
  };

  const addMissing = () => {
    onChange(
      expandNodes([
        ...nodes,
        ...missingPaths.map((path) => ({ path, type: "file" })),
      ])
    );
    setNotice(`Added ${missingPaths.length} file(s) from issues.`);
  };

  // ----- rows -----

  const renderInlineForm = (depth, placeholder) => (
    <form
      onSubmit={submit}
      className="py-1 pr-1"
      style={{ paddingLeft: 8 + depth * 14 }}
    >
      <input
        autoFocus
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError("");
        }}
        onKeyDown={(e) => e.key === "Escape" && reset()}
        onBlur={() => {
          if (!value.trim()) reset();
        }}
        placeholder={placeholder}
        className={inputClass}
      />
      {error && <p className="mt-1 text-[11px] text-red-400">{error}</p>}
    </form>
  );

  const renderNode = (node, depth) => {
    const isFolder = node.type === "folder";
    const isRenaming = renaming === node.path;

    return (
      <li key={node.path}>
        {isRenaming ? (
          renderInlineForm(depth, "New name")
        ) : (
          <div
            className="group flex items-center gap-1.5 rounded-md py-1 pr-1 hover:bg-zinc-800/60"
            style={{ paddingLeft: 8 + depth * 14 }}
          >
            {isFolder ? (
              <Folder size={14} className="shrink-0 text-amber-400/90" />
            ) : (
              <FileCode size={14} className="shrink-0 text-sky-400/90" />
            )}
            <span
              className={`min-w-0 flex-1 truncate text-xs ${
                isFolder ? "font-semibold text-zinc-200" : "font-mono text-zinc-300"
              }`}
              title={node.path}
            >
              {node.name}
            </span>

            <span className="flex shrink-0 items-center opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
              {isFolder && (
                <>
                  <IconButton title="Add file here" onClick={() => startAdd(node.path, "file")}>
                    <FilePlus size={13} />
                  </IconButton>
                  <IconButton title="Add folder here" onClick={() => startAdd(node.path, "folder")}>
                    <FolderPlus size={13} />
                  </IconButton>
                </>
              )}
              <IconButton title="Rename" onClick={() => startRename(node)}>
                <Pencil size={13} />
              </IconButton>
              <IconButton title="Remove" danger onClick={() => handleRemove(node)}>
                <Trash2 size={13} />
              </IconButton>
            </span>
          </div>
        )}

        {adding?.parent === node.path &&
          renderInlineForm(
            depth + 1,
            adding.type === "folder" ? "folder name" : "file name (e.g. page.js)"
          )}

        {node.children.length > 0 && (
          <ul>{node.children.map((c) => renderNode(c, depth + 1))}</ul>
        )}
      </li>
    );
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2.5">
        <p className="text-xs font-semibold text-zinc-200">Structure</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => startAdd("", "file")}
            className="flex items-center gap-1 rounded-md border border-zinc-800 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
          >
            <FilePlus size={12} /> File
          </button>
          <button
            type="button"
            onClick={() => startAdd("", "folder")}
            className="flex items-center gap-1 rounded-md border border-zinc-800 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
          >
            <FolderPlus size={12} /> Folder
          </button>
          <button
            type="button"
            onClick={() => setShowImport((v) => !v)}
            className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] ${
              showImport
                ? "border-blue-500/40 bg-blue-500/10 text-blue-300"
                : "border-zinc-800 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <Upload size={12} /> Paste
          </button>
        </div>
      </div>

      {showImport && (
        <div className="space-y-2 border-b border-zinc-800 p-3">
          <p className="text-[11px] leading-relaxed text-zinc-500">
            Paste file paths (one per line), an indented outline, or the output
            of the <code className="text-zinc-300">tree</code> command. A
            trailing <code className="text-zinc-300">/</code> marks a folder.
          </p>
          <textarea
            rows={7}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={"src/app/page.js\nsrc/components/Navbar.jsx\nsrc/lib/db.js"}
            className={`${inputClass} font-mono`}
            spellCheck={false}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => runImport("replace")}
              className="rounded-md border border-zinc-800 px-2.5 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            >
              Replace tree
            </button>
            <button
              type="button"
              onClick={() => runImport("merge")}
              className="rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-500"
            >
              Add to tree
            </button>
          </div>
        </div>
      )}

      {notice && (
        <p className="border-b border-zinc-800 bg-zinc-900/60 px-3 py-2 text-[11px] text-zinc-400">
          {notice}
        </p>
      )}

      {missingPaths.length > 0 && (
        <div className="flex items-start gap-2 border-b border-amber-500/20 bg-amber-500/5 px-3 py-2">
          <Sparkles size={13} className="mt-0.5 shrink-0 text-amber-400" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] leading-snug text-amber-200/90">
              {missingPaths.length} file{missingPaths.length > 1 ? "s" : ""}{" "}
              named in issues {missingPaths.length > 1 ? "aren't" : "isn't"} in
              the tree yet.
            </p>
            <button
              type="button"
              onClick={addMissing}
              className="mt-1 text-[11px] font-medium text-amber-300 hover:underline"
            >
              Add {missingPaths.length > 1 ? "them" : "it"} to the tree
            </button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto py-1">
        {adding?.parent === "" && renderInlineForm(0, adding.type === "folder" ? "folder name" : "file name (e.g. package.json)")}

        {root.children.length === 0 && !adding ? (
          <p className="px-4 py-8 text-center text-xs leading-relaxed text-zinc-500">
            Nothing here yet. Add files and folders, or use{" "}
            <span className="text-zinc-300">Paste</span> to load your project
            structure in one go.
          </p>
        ) : (
          <ul>{root.children.map((n) => renderNode(n, 0))}</ul>
        )}
      </div>

      {nodes.length > 0 && (
        <div className="border-t border-zinc-800 px-3 py-2">
          <button
            type="button"
            onClick={() => {
              if (confirm("Remove every file and folder from the tree?")) {
                onChange([]);
                reset();
              }
            }}
            className="text-[11px] text-zinc-500 hover:text-red-400"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}

function IconButton({ title, onClick, danger = false, children }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`rounded p-1 text-zinc-500 ${
        danger ? "hover:bg-red-500/10 hover:text-red-400" : "hover:bg-zinc-700 hover:text-zinc-100"
      }`}
    >
      {children}
    </button>
  );
}

function countAll(node) {
  let n = 0;
  for (const c of node.children) n += 1 + countAll(c);
  return n;
}
