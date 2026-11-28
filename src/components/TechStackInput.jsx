"use client";

import { useState } from "react";
import { X } from "lucide-react";

const SUGGESTIONS = [
  "Next.js", "React", "Node.js", "Express", "MongoDB", "PostgreSQL", "MySQL",
  "TypeScript", "JavaScript", "Python", "Django", "Flask", "FastAPI", "Tailwind CSS",
  "Redux", "GraphQL", "Docker", "Firebase", "Prisma", "Java", "Spring Boot",
  "Vue", "Angular", "Svelte", "Go", "Rust", "Redis", "AWS",
];

// Chip-style input: type and press Enter or comma to add a technology.
export default function TechStackInput({ value, onChange, max = 30 }) {
  const [draft, setDraft] = useState("");

  const has = (tech) =>
    value.some((t) => t.toLowerCase() === tech.trim().toLowerCase());

  function add(raw) {
    const tech = raw.trim().slice(0, 40);
    if (!tech || has(tech) || value.length >= max) return;
    onChange([...value, tech]);
  }

  function commit() {
    add(draft);
    setDraft("");
  }

  const suggestions = SUGGESTIONS.filter((s) => !has(s)).slice(0, 10);

  return (
    <div>
      <div className="flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1.5 focus-within:border-blue-500">
        {value.map((tech) => (
          <span
            key={tech}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-xs text-zinc-200"
          >
            {tech}
            <button
              type="button"
              onClick={() => onChange(value.filter((t) => t !== tech))}
              className="text-zinc-500 hover:text-red-400"
              aria-label={`Remove ${tech}`}
            >
              <X size={12} />
            </button>
          </span>
        ))}

        <input
          value={draft}
          onChange={(e) => {
            const v = e.target.value;
            if (v.includes(",")) {
              v.split(",").forEach(add);
              setDraft("");
            } else {
              setDraft(v);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Backspace" && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={commit}
          placeholder={value.length ? "Add another…" : "e.g. Next.js, MongoDB"}
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-0.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none"
        />
      </div>

      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="rounded-md border border-dashed border-zinc-800 px-2 py-0.5 text-[11px] text-zinc-500 transition hover:border-zinc-600 hover:text-zinc-200"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
