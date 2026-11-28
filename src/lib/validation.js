// Small input sanitisers shared by the API routes.

export const MAX_TECH_ITEMS = 30;

export function sanitizeTechStack(value) {
  if (!Array.isArray(value)) return [];

  const seen = new Set();
  const out = [];

  for (const item of value) {
    const tech = String(item ?? "").trim().slice(0, 40);
    const key = tech.toLowerCase();

    if (!tech || seen.has(key)) continue;

    seen.add(key);
    out.push(tech);

    if (out.length >= MAX_TECH_ITEMS) break;
  }

  return out;
}

export const PROJECT_KEY_PATTERN = /^[A-Z0-9_-]+$/;
