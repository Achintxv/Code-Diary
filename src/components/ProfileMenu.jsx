"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import Avatar from "@/components/Avatar";
import { COLOR_PALETTE, isValidColor, roleLabel } from "@/lib/roles";

/*
  Navbar identity block: name, role label ("Lead" / "Software Developer"), and
  a colour picker. The chosen colour is what other people see on issues that are
  assigned to you.
*/
export default function ProfileMenu({ user, onColorChange }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e) => {
      if (!wrapperRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function pick(color) {
    if (!isValidColor(color) || color === user.color) return;

    const previous = user.color;
    setSaving(true);
    setError("");
    onColorChange(color); // optimistic

    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ color }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Could not save colour");
    } catch (err) {
      onColorChange(previous);
      setError(err.message || "Could not save colour");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-zinc-800/70"
        title="Choose your colour"
      >
        <div className="text-right">
          <p className="text-sm font-medium leading-tight text-zinc-200">
            {user.name || "User"}
          </p>
          <p className="text-xs leading-tight text-zinc-500">
            {roleLabel(user.role)}
          </p>
        </div>
        <Avatar user={user} size={34} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose your colour"
          className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-zinc-200">Your colour</p>
            {saving && <Loader2 size={13} className="animate-spin text-zinc-500" />}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            Shown on issues assigned to you, so the team can see who&apos;s on
            what.
          </p>

          <div className="mt-3 grid grid-cols-6 gap-2">
            {COLOR_PALETTE.map((color) => {
              const selected = color === user.color;
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => pick(color)}
                  aria-label={`Use ${color}`}
                  aria-pressed={selected}
                  className={`flex h-7 w-7 items-center justify-center rounded-full ring-offset-2 ring-offset-zinc-900 transition hover:scale-110 ${
                    selected ? "ring-2 ring-white" : ""
                  }`}
                  style={{ background: color }}
                >
                  {selected && <Check size={14} className="text-white drop-shadow" strokeWidth={3} />}
                </button>
              );
            })}
          </div>

          <label className="mt-4 flex items-center justify-between gap-3 text-[11px] text-zinc-400">
            Custom
            <input
              type="color"
              value={isValidColor(user.color) ? user.color : "#3b82f6"}
              onChange={(e) => pick(e.target.value)}
              className="h-7 w-14 cursor-pointer rounded border border-zinc-700 bg-transparent"
            />
          </label>

          {error && <p className="mt-2 text-[11px] text-red-400">{error}</p>}
        </div>
      )}
    </div>
  );
}
