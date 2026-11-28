"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  FileCode,
  Folder,
  FolderOpen,
  Maximize,
  Minus,
  Plus,
  X,
} from "lucide-react";
import { layoutTree } from "@/lib/tree";
import { isIssueActive } from "@/lib/permissions";
import StatusBadge from "@/components/StatusBadge";
import AssigneeChip from "@/components/AssigneeChip";

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2.5;
const POPUP_WIDTH = 340;
const POPUP_MAX_HEIGHT = 340;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// Big trees start with deeper folders folded away so the diagram stays readable.
// Folders that contain issues are never folded by default.
function initialCollapsed(root, nodeCount) {
  const collapsed = new Set();
  if (nodeCount <= 60) return collapsed;

  const walk = (node, depth) => {
    if (
      depth >= 2 &&
      node.children.length > 0 &&
      !node.subtreeIssues.some(isIssueActive)
    ) {
      collapsed.add(node.path);
      return;
    }
    node.children.forEach((c) => walk(c, depth + 1));
  };
  walk(root, 0);

  return collapsed;
}

const PRIORITY_DOT = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-amber-400",
  low: "bg-zinc-500",
};

export default function TreeDiagram({ tree, onOpenIssue, emptyMessage }) {
  const { root, nodeCount } = tree;
  const isEmpty = nodeCount === 0 && root.children.length === 0;

  const [collapsed, setCollapsed] = useState(() =>
    initialCollapsed(root, nodeCount)
  );
  const [view, setView] = useState({ x: 32, y: 32, k: 1 });
  const [hover, setHover] = useState(null); // { path, rect }
  const [pinned, setPinned] = useState(null); // { path, rect }

  const viewportRef = useRef(null);
  const dragRef = useRef(null);
  const leaveTimer = useRef(null);
  const didFit = useRef(false);

  const layout = useMemo(() => layoutTree(root, collapsed), [root, collapsed]);

  const itemByPath = useMemo(() => {
    const map = new Map();
    layout.items.forEach((item) => map.set(item.node.path, item));
    return map;
  }, [layout]);

  const closePopups = useCallback(() => {
    clearTimeout(leaveTimer.current);
    setHover(null);
    setPinned(null);
  }, []);

  // ---------- view helpers ----------

  const fit = useCallback(() => {
    const el = viewportRef.current;
    if (!el || !layout.width) return;

    const pad = 40;
    const k = clamp(
      Math.min(
        (el.clientWidth - pad * 2) / layout.width,
        (el.clientHeight - pad * 2) / layout.height
      ),
      0.3,
      1
    );

    setView({
      k,
      x: pad,
      y: Math.max(pad, (el.clientHeight - layout.height * k) / 2),
    });
  }, [layout.width, layout.height]);

  useEffect(() => {
    if (!didFit.current && !isEmpty && layout.width) {
      didFit.current = true;
      fit();
    }
  }, [fit, isEmpty, layout.width]);

  const zoomBy = useCallback((factor) => {
    const el = viewportRef.current;
    if (!el) return;
    const px = el.clientWidth / 2;
    const py = el.clientHeight / 2;

    setView((v) => {
      const k = clamp(v.k * factor, MIN_ZOOM, MAX_ZOOM);
      const r = k / v.k;
      return { k, x: px - (px - v.x) * r, y: py - (py - v.y) * r };
    });
    closePopups();
  }, [closePopups]);

  // Wheel zoom needs a non-passive listener to stop the page scrolling.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const onWheel = (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      setView((v) => {
        const k = clamp(v.k * Math.exp(-e.deltaY * 0.0015), MIN_ZOOM, MAX_ZOOM);
        const r = k / v.k;
        return { k, x: px - (px - v.x) * r, y: py - (py - v.y) * r };
      });
      setHover(null);
      setPinned(null);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") closePopups();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closePopups]);

  useEffect(() => () => clearTimeout(leaveTimer.current), []);

  // ---------- drag to pan ----------

  const onPointerDown = (e) => {
    if (e.button !== 0 || e.target.closest("[data-node]")) return;

    dragRef.current = { sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y };
    e.currentTarget.setPointerCapture(e.pointerId);
    closePopups();
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    setView((v) => ({
      ...v,
      x: d.ox + (e.clientX - d.sx),
      y: d.oy + (e.clientY - d.sy),
    }));
  };

  const onPointerUp = (e) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  // ---------- collapse / expand ----------

  const toggleCollapse = (path) => {
    closePopups();
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const expandAll = () => {
    closePopups();
    setCollapsed(new Set());
  };

  const collapseAll = () => {
    closePopups();
    const next = new Set();
    const walk = (node, depth) => {
      if (depth >= 1 && node.children.length > 0) next.add(node.path);
      node.children.forEach((c) => walk(c, depth + 1));
    };
    walk(root, 0);
    setCollapsed(next);
  };

  // ---------- popups ----------

  const showHover = (path, el) => {
    clearTimeout(leaveTimer.current);
    setHover({ path, rect: el.getBoundingClientRect() });
  };

  const scheduleHide = () => {
    clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => setHover(null), 200);
  };

  const togglePin = (path, el) => {
    clearTimeout(leaveTimer.current);
    setHover(null);
    setPinned((prev) =>
      prev?.path === path ? null : { path, rect: el.getBoundingClientRect() }
    );
  };

  const popup = pinned || hover;
  const popupItem = popup ? itemByPath.get(popup.path) : null;

  return (
    <div className="relative h-full min-h-[420px] overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-950">
      {/* Pan / zoom surface */}
      <div
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(113,113,122,0.22) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      >
        <div
          className="absolute left-0 top-0"
          style={{
            width: layout.width,
            height: layout.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
            transformOrigin: "0 0",
          }}
        >
          <svg
            className="pointer-events-none absolute left-0 top-0 overflow-visible"
            width={layout.width}
            height={layout.height}
          >
            {layout.edges.map((edge) => {
              const target = itemByPath.get(edge.toPath);
              const hot = Boolean(
                target && target.node.subtreeIssues.some(isIssueActive)
              );
              const dx = Math.max(24, (edge.x2 - edge.x1) / 2);

              return (
                <path
                  key={edge.id}
                  d={`M ${edge.x1} ${edge.y1} C ${edge.x1 + dx} ${edge.y1}, ${edge.x2 - dx} ${edge.y2}, ${edge.x2} ${edge.y2}`}
                  fill="none"
                  stroke={hot ? "rgba(248,113,113,0.55)" : "rgba(82,82,91,0.8)"}
                  strokeWidth={hot ? 1.75 : 1.25}
                />
              );
            })}
          </svg>

          {!isEmpty && layout.items.map((item) => (
            <TreeNodeCard
              key={item.node.path || "__root__"}
              item={item}
              isPinned={pinned?.path === item.node.path}
              onHover={showHover}
              onHoverEnd={scheduleHide}
              onPin={togglePin}
              onToggle={toggleCollapse}
            />
          ))}
        </div>
      </div>

      {isEmpty && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 text-center">
          <div>
            <FolderOpen size={36} className="mx-auto text-zinc-700" />
            <p className="mt-3 max-w-sm text-sm text-zinc-500">{emptyMessage}</p>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="absolute right-3 top-3 flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/90 p-1 shadow-lg backdrop-blur">
        <ControlButton title="Zoom out" onClick={() => zoomBy(1 / 1.25)}>
          <Minus size={15} />
        </ControlButton>
        <span className="w-10 text-center text-[11px] tabular-nums text-zinc-400">
          {Math.round(view.k * 100)}%
        </span>
        <ControlButton title="Zoom in" onClick={() => zoomBy(1.25)}>
          <Plus size={15} />
        </ControlButton>
        <ControlButton title="Fit to screen" onClick={fit}>
          <Maximize size={15} />
        </ControlButton>
        <span className="mx-1 h-4 w-px bg-zinc-800" />
        <button
          type="button"
          onClick={expandAll}
          className="rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
        >
          Expand all
        </button>
        <button
          type="button"
          onClick={collapseAll}
          className="rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
        >
          Collapse
        </button>
      </div>

      {/* Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-[11px] text-zinc-400 backdrop-blur">
        <span className="flex items-center gap-1.5">
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
            2
          </span>
          unresolved issues
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Check size={10} strokeWidth={3} />
          </span>
          all resolved
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-5 rounded border border-dashed border-zinc-500" />
          file not in the saved tree
        </span>
      </div>

      {popupItem && (
        <IssuePopup
          item={popupItem}
          anchor={popup.rect}
          pinned={Boolean(pinned)}
          onEnter={() => clearTimeout(leaveTimer.current)}
          onLeave={scheduleHide}
          onClose={closePopups}
          onOpenIssue={(issue) => {
            closePopups();
            onOpenIssue?.(issue);
          }}
        />
      )}
    </div>
  );
}

function ControlButton({ title, onClick, children }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
    >
      {children}
    </button>
  );
}

// ---------- node ----------

function TreeNodeCard({ item, isPinned, onHover, onHoverEnd, onPin, onToggle }) {
  const { node, x, y, w, h, collapsed, hiddenCount } = item;

  // A folded folder speaks for everything inside it.
  const shown = collapsed ? node.subtreeIssues : node.issues;
  const active = shown.filter(isIssueActive);
  const hasIssues = shown.length > 0;
  const urgent = active.some(
    (i) => i.priority === "critical" || i.priority === "high"
  );

  const isFolder = node.type === "folder";
  const canToggle = isFolder && node.children.length > 0 && !node.isRoot;
  const Icon = node.isRoot
    ? FolderOpen
    : isFolder
      ? collapsed
        ? Folder
        : FolderOpen
      : FileCode;

  let tone = "border-zinc-800 bg-zinc-900 text-zinc-300";
  if (node.isRoot) tone = "border-blue-500/40 bg-blue-500/10 text-blue-200";
  else if (active.length > 0)
    tone = "border-red-500/40 bg-zinc-900 text-zinc-100";

  const iconTone = node.isRoot
    ? "text-blue-300"
    : isFolder
      ? "text-amber-400/90"
      : "text-sky-400/90";

  return (
    <div
      data-node
      className="absolute"
      style={{ left: x, top: y, width: w, height: h }}
    >
      <div
        role={hasIssues ? "button" : undefined}
        tabIndex={hasIssues ? 0 : undefined}
        onMouseEnter={(e) => hasIssues && onHover(node.path, e.currentTarget)}
        onMouseLeave={() => hasIssues && onHoverEnd()}
        onClick={(e) => hasIssues && onPin(node.path, e.currentTarget)}
        onKeyDown={(e) => {
          if (hasIssues && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onPin(node.path, e.currentTarget);
          }
        }}
        className={`relative flex h-full items-center gap-2 rounded-xl border px-3 text-[13px] shadow-sm transition ${tone} ${
          node.virtual ? "border-dashed" : ""
        } ${hasIssues ? "cursor-pointer hover:border-zinc-500" : ""} ${
          isPinned ? "ring-2 ring-blue-500/60" : ""
        }`}
        title={node.path || node.name}
      >
        <Icon size={16} className={`shrink-0 ${iconTone}`} />
        <span className={`min-w-0 flex-1 truncate ${isFolder ? "font-semibold" : "font-mono text-[12px]"}`}>
          {node.name}
        </span>

        {canToggle && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(node.path);
            }}
            className="flex shrink-0 items-center gap-0.5 rounded-md px-1 py-0.5 text-[10px] text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
            title={collapsed ? `Expand (${hiddenCount} hidden)` : "Collapse"}
            aria-label={collapsed ? "Expand folder" : "Collapse folder"}
          >
            {collapsed ? (
              <>
                <span className="tabular-nums">+{hiddenCount}</span>
                <ChevronRight size={12} />
              </>
            ) : (
              <ChevronDown size={12} />
            )}
          </button>
        )}

        {hasIssues && (
          <span
            className={`absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white shadow ring-2 ring-zinc-950 ${
              active.length === 0
                ? "bg-emerald-500"
                : urgent
                  ? "bg-red-500"
                  : "bg-amber-500"
            }`}
          >
            {active.length === 0 ? (
              <Check size={11} strokeWidth={3} />
            ) : (
              active.length
            )}
          </span>
        )}
      </div>
    </div>
  );
}

// ---------- popup ----------

function IssuePopup({ item, anchor, pinned, onEnter, onLeave, onClose, onOpenIssue }) {
  const { node, collapsed } = item;
  const issues = collapsed ? node.subtreeIssues : node.issues;

  const active = issues.filter(isIssueActive);
  const resolved = issues.filter((i) => !isIssueActive(i));

  const vw = typeof window === "undefined" ? 1200 : window.innerWidth;
  const vh = typeof window === "undefined" ? 800 : window.innerHeight;

  let left = anchor.right + 12;
  if (left + POPUP_WIDTH > vw - 8) left = Math.max(8, anchor.left - POPUP_WIDTH - 12);
  const top = clamp(anchor.top - 8, 8, Math.max(8, vh - POPUP_MAX_HEIGHT - 8));

  const row = (issue, dim) => (
    <li key={issue._id}>
      <button
        type="button"
        onClick={() => onOpenIssue(issue)}
        className={`w-full rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5 text-left transition hover:border-zinc-600 ${
          dim ? "opacity-60" : ""
        }`}
      >
        <div className="flex items-start gap-2">
          <span
            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
              PRIORITY_DOT[issue.priority] || PRIORITY_DOT.medium
            }`}
            title={`${issue.priority} priority`}
          />
          <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-zinc-100">
            {issue.title}
          </span>
        </div>

        {collapsed && issue.filePath && (
          <p className="mt-1 truncate pl-4 font-mono text-[10px] text-zinc-500">
            {issue.filePath}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-4">
          <StatusBadge status={issue.status} />
          <AssigneeChip assignee={issue.assignee} compact />
        </div>
      </button>
    </li>
  );

  return (
    <div
      className="fixed z-50 flex flex-col rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl"
      style={{ left, top, width: POPUP_WIDTH, maxHeight: POPUP_MAX_HEIGHT }}
      onMouseEnter={onEnter}
      onMouseLeave={() => !pinned && onLeave()}
      role="dialog"
      aria-label={`Issues in ${node.name}`}
    >
      <div className="flex items-start justify-between gap-2 border-b border-zinc-800 px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate font-mono text-xs font-semibold text-zinc-100">
            {node.path || node.name}
          </p>
          <p className="text-[11px] text-zinc-500">
            {active.length} unresolved
            {resolved.length > 0 && ` · ${resolved.length} resolved`}
            {collapsed && " · includes files inside"}
          </p>
        </div>
        {pinned && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
            aria-label="Close"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <ul className="space-y-2 overflow-y-auto p-3">
        {active.map((i) => row(i, false))}
        {resolved.map((i) => row(i, true))}
      </ul>

      {!pinned && (
        <p className="border-t border-zinc-800 px-3 py-1.5 text-[10px] text-zinc-600">
          Click the file to keep this open
        </p>
      )}
    </div>
  );
}
