// Project structure tree helpers (client + server, no framework imports).
//
// Storage model
// -------------
// A project's tree is stored as a flat list of `{ path, type }` entries, where
// `path` is the full slash-separated path ("src/app/page.js") and `type` is
// "folder" or "file". Parent/child relationships are implied by the path, so
// renaming a folder is a prefix rewrite and there are no ids to keep in sync.
//
// Issues point at a file with a free-text `filePath`. `buildTree` matches those
// to tree nodes, and adds dashed "virtual" nodes for files that are not in the
// stored tree so an issue never silently disappears from the diagram.

export const MAX_NODES = 3000;
export const MAX_PATH_LENGTH = 300;

// ---------- paths ----------

export function normalizePath(input) {
  const cleaned = String(input ?? "")
    .replace(/\\/g, "/")
    .trim()
    .replace(/^(\.?\/)+/, "")
    .replace(/\/{2,}/g, "/")
    .replace(/\/+$/, "");

  if (!cleaned) return "";

  const segments = cleaned.split("/").filter((s) => s && s !== ".");
  if (segments.some((s) => s === "..")) return "";

  return segments.join("/");
}

export function dirname(path) {
  const i = path.lastIndexOf("/");
  return i === -1 ? "" : path.slice(0, i);
}

export function basename(path) {
  const i = path.lastIndexOf("/");
  return i === -1 ? path : path.slice(i + 1);
}

function ancestorsOf(path) {
  const out = [];
  let p = dirname(path);
  while (p) {
    out.push(p);
    p = dirname(p);
  }
  return out; // nearest first
}

// ---------- stored node lists ----------

// Normalises, validates and de-duplicates a node list (used by the API too).
export function sanitizeNodes(nodes, { max = MAX_NODES } = {}) {
  if (!Array.isArray(nodes)) return [];

  const byKey = new Map();

  for (const raw of nodes) {
    if (!raw || typeof raw !== "object") continue;

    const path = normalizePath(raw.path);
    if (!path || path.length > MAX_PATH_LENGTH) continue;

    const type = raw.type === "folder" ? "folder" : "file";
    const key = path.toLowerCase();
    const existing = byKey.get(key);

    if (!existing) {
      byKey.set(key, { path, type });
    } else if (type === "folder") {
      existing.type = "folder";
    }

    if (byKey.size >= max) break;
  }

  return [...byKey.values()];
}

// Same list, but with every implied parent folder made explicit and sorted.
export function expandNodes(nodes) {
  const map = new Map();

  for (const n of sanitizeNodes(nodes)) {
    map.set(n.path.toLowerCase(), { ...n });
  }

  for (const n of [...map.values()]) {
    for (const parent of ancestorsOf(n.path)) {
      const key = parent.toLowerCase();
      const existing = map.get(key);
      if (!existing) map.set(key, { path: parent, type: "folder" });
      else existing.type = "folder";
    }
  }

  return [...map.values()].sort((a, b) => a.path.localeCompare(b.path));
}

// ---------- editing operations (return a new list, or an error) ----------

export function addNode(nodes, parentPath, name, type) {
  const full = normalizePath(parentPath ? `${parentPath}/${name}` : name);

  if (!full) return { error: "Enter a valid name" };
  if (full.length > MAX_PATH_LENGTH) return { error: "Path is too long" };

  const current = expandNodes(nodes);

  if (current.some((n) => n.path.toLowerCase() === full.toLowerCase())) {
    return { error: "That already exists" };
  }
  if (current.length >= MAX_NODES) {
    return { error: `Trees are limited to ${MAX_NODES} entries` };
  }

  return {
    nodes: expandNodes([
      ...current,
      { path: full, type: type === "folder" ? "folder" : "file" },
    ]),
  };
}

export function renameNode(nodes, path, newName) {
  const name = String(newName ?? "").trim();

  if (!name || name === "." || name === ".." || name.includes("/") || name.includes("\\")) {
    return { error: "Enter a name without slashes" };
  }

  const parent = dirname(path);
  const newPath = parent ? `${parent}/${name}` : name;
  const current = expandNodes(nodes);

  const clash = current.some(
    (n) =>
      n.path.toLowerCase() === newPath.toLowerCase() &&
      n.path.toLowerCase() !== path.toLowerCase()
  );
  if (clash) return { error: "That name is already used here" };

  return {
    nodes: current.map((n) => {
      if (n.path === path) return { ...n, path: newPath };
      if (n.path.startsWith(`${path}/`)) {
        return { ...n, path: newPath + n.path.slice(path.length) };
      }
      return n;
    }),
  };
}

export function removeNode(nodes, path) {
  return expandNodes(nodes).filter(
    (n) => n.path !== path && !n.path.startsWith(`${path}/`)
  );
}

// ---------- text import ----------

/*
  Accepts either:
    1. a list of paths, one per line      (src/app/page.js)
    2. an indented outline                (2 or 4 spaces / tabs per level)
    3. `tree` command output              (├── └── │)
  A trailing "/" marks a folder; so does having children.
*/
export function parseTreeText(text) {
  const lines = String(text ?? "")
    .replace(/\t/g, "    ")
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/, ""))
    .filter((l) => l.trim());

  if (lines.length === 0) return [];

  const looksIndented = lines.some((l) => /^\s/.test(l) || /[│├└┬|`]/.test(l));

  return sanitizeNodes(looksIndented ? parseIndented(lines) : parsePathList(lines));
}

function parsePathList(lines) {
  const entries = [];
  const parents = new Set();

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "." || trimmed === "./") continue;

    const path = normalizePath(trimmed);
    if (!path) continue;

    entries.push({ path, folder: trimmed.endsWith("/") });
    ancestorsOf(path).forEach((a) => parents.add(a));
  }

  return entries.map((e) => ({
    path: e.path,
    type: e.folder || parents.has(e.path) ? "folder" : "file",
  }));
}

function parseIndented(lines) {
  const entries = [];

  for (const raw of lines) {
    const prefix = raw.match(/^[\s│├└┬|`]*(?:[─-]{2,}\s*)?/)?.[0] ?? "";
    let name = raw.slice(prefix.length).trim();

    if (!name || name === "." || name === "./") continue;

    const folder = name.endsWith("/");
    name = name.replace(/\/+$/, "");
    if (!name || name === "..") continue;

    entries.push({ col: prefix.length, name, folder });
  }

  const stack = [];
  const out = [];
  const withChildren = new Set();

  for (const e of entries) {
    while (stack.length && stack[stack.length - 1].col >= e.col) stack.pop();

    const parent = stack.length ? stack[stack.length - 1].path : "";
    const path = normalizePath(parent ? `${parent}/${e.name}` : e.name);
    if (!path) continue;

    if (parent) withChildren.add(parent);
    out.push({ path, folder: e.folder });
    stack.push({ col: e.col, path });
  }

  return out.map((o) => ({
    path: o.path,
    type: o.folder || withChildren.has(o.path) ? "folder" : "file",
  }));
}

// ---------- building the display tree ----------

function sortChildren(children) {
  children.sort((a, b) => {
    if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

/*
  Returns { root, nodeCount }.
  Each node: { path, name, type, virtual, children, issues, subtreeIssues }
    issues         -> issues attached directly to this node
    subtreeIssues  -> this node's issues plus every descendant's
*/
export function buildTree({ nodes = [], issues = [], rootName = "project" } = {}) {
  const map = new Map(); // lower-case path -> node

  const make = (path, type, virtual = false) => ({
    path,
    name: basename(path),
    type,
    virtual,
    children: [],
    issues: [],
    subtreeIssues: [],
  });

  const ensureFolders = (path, virtual) => {
    for (const parent of ancestorsOf(path).reverse()) {
      const key = parent.toLowerCase();
      const existing = map.get(key);
      if (!existing) map.set(key, make(parent, "folder", virtual));
      else if (existing.type === "file") existing.type = "folder";
    }
  };

  for (const n of sanitizeNodes(nodes)) {
    const key = n.path.toLowerCase();
    if (!map.has(key)) map.set(key, make(n.path, n.type));
    else if (n.type === "folder") map.get(key).type = "folder";
  }
  for (const n of [...map.values()]) ensureFolders(n.path, false);

  // Match issues to nodes.
  const storedFiles = [...map.values()].filter((n) => n.type === "file");

  for (const issue of issues) {
    const path = normalizePath(issue?.filePath);
    if (!path) continue;

    const key = path.toLowerCase();
    let target = map.get(key);

    if (!target) {
      // "page.js" or "app/page.js" -> the one stored file ending with it.
      const suffixMatches = storedFiles.filter((f) =>
        f.path.toLowerCase().endsWith(`/${key}`)
      );
      if (suffixMatches.length === 1) target = suffixMatches[0];
    }

    if (!target) {
      target = make(path, "file", true);
      map.set(key, target);
      ensureFolders(path, true);
    }

    target.issues.push(issue);
  }

  const root = {
    path: "",
    name: rootName,
    type: "folder",
    virtual: false,
    isRoot: true,
    children: [],
    issues: [],
    subtreeIssues: [],
  };

  for (const node of map.values()) {
    const parent = map.get(dirname(node.path).toLowerCase()) || root;
    parent.children.push(node);
  }

  const finish = (node) => {
    sortChildren(node.children);
    node.subtreeIssues = [...node.issues];
    for (const child of node.children) {
      finish(child);
      node.subtreeIssues.push(...child.subtreeIssues);
    }
  };
  finish(root);

  return { root, nodeCount: map.size };
}

export function countDescendants(node) {
  let n = 0;
  for (const c of node.children) n += 1 + countDescendants(c);
  return n;
}

// ---------- layout (left-to-right tidy tree) ----------

const DEFAULT_LAYOUT = {
  nodeHeight: 42,
  gapX: 56,
  gapY: 14,
  minWidth: 130,
  maxWidth: 300,
  charWidth: 7.4,
  chrome: 78, // icon + badge/chevron room
};

export function layoutTree(root, collapsed = new Set(), options = {}) {
  const o = { ...DEFAULT_LAYOUT, ...options };
  const records = [];

  let nextRow = 0;

  const walk = (node, depth) => {
    const isCollapsed = node.children.length > 0 && collapsed.has(node.path);
    const kids = isCollapsed ? [] : node.children;

    const record = { node, depth, collapsed: isCollapsed, kids: [] };

    if (kids.length === 0) {
      record.y = nextRow * (o.nodeHeight + o.gapY);
      nextRow += 1;
    } else {
      record.kids = kids.map((k) => walk(k, depth + 1));
      record.y =
        (record.kids[0].y + record.kids[record.kids.length - 1].y) / 2;
    }

    records.push(record);
    return record;
  };

  const rootRecord = walk(root, 0);

  // One column width per depth, based on its longest label.
  const widths = [];
  for (const r of records) {
    const w = Math.min(
      o.maxWidth,
      Math.max(o.minWidth, r.node.name.length * o.charWidth + o.chrome)
    );
    widths[r.depth] = Math.max(widths[r.depth] || 0, w);
  }

  const xs = [];
  let cursor = 0;
  widths.forEach((w, depth) => {
    xs[depth] = cursor;
    cursor += w + o.gapX;
  });

  const items = records.map((r) => ({
    node: r.node,
    depth: r.depth,
    collapsed: r.collapsed,
    hiddenCount: r.collapsed ? countDescendants(r.node) : 0,
    x: xs[r.depth],
    y: r.y,
    w: widths[r.depth],
    h: o.nodeHeight,
  }));

  const byRecord = new Map(records.map((r, i) => [r, items[i]]));
  const edges = [];

  for (const r of records) {
    const from = byRecord.get(r);
    for (const kid of r.kids) {
      const to = byRecord.get(kid);
      edges.push({
        id: `${from.node.path}->${to.node.path}`,
        toPath: to.node.path,
        x1: from.x + from.w,
        y1: from.y + o.nodeHeight / 2,
        x2: to.x,
        y2: to.y + o.nodeHeight / 2,
      });
    }
  }

  const width = widths.length ? cursor - o.gapX : 0;
  const height = nextRow ? nextRow * (o.nodeHeight + o.gapY) - o.gapY : 0;

  return { items, edges, width, height, rootRecord };
}
