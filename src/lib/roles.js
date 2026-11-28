// Shared (client + server) role and colour helpers. No server-only imports here.

export const ROLES = {
  LEAD: "lead",
  DEVELOPER: "developer",
};

export const ROLE_LABELS = {
  lead: "Lead",
  developer: "Software Developer",
};

/*
  Accounts created before roles existed have no `role` field. They were all
  single owners of their own projects, so they are treated as leads.
*/
export function resolveRole(user) {
  return user?.role === ROLES.DEVELOPER ? ROLES.DEVELOPER : ROLES.LEAD;
}

export function roleLabel(role) {
  return ROLE_LABELS[role] || ROLE_LABELS.developer;
}

// ---------- colours ----------

export const COLOR_PALETTE = [
  "#ef4444", // red
  "#f97316", // orange
  "#f59e0b", // amber
  "#84cc16", // lime
  "#10b981", // emerald
  "#14b8a6", // teal
  "#06b6d4", // cyan
  "#3b82f6", // blue
  "#6366f1", // indigo
  "#8b5cf6", // violet
  "#d946ef", // fuchsia
  "#ec4899", // pink
];

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function isValidColor(value) {
  return typeof value === "string" && HEX_COLOR.test(value);
}

// Stable fallback colour for users who never picked one.
export function fallbackColor(seed) {
  const str = String(seed || "");
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return COLOR_PALETTE[hash % COLOR_PALETTE.length];
}

export function resolveColor(user) {
  return isValidColor(user?.color)
    ? user.color
    : fallbackColor(user?._id || user?.id || user?.email);
}

// Black or white text, whichever reads better on the given background.
export function readableTextColor(hex) {
  if (!isValidColor(hex)) return "#ffffff";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#0a0a0a" : "#ffffff";
}
