"use client";

import { useEffect, useState } from "react";
import { Loader2, UserPlus, X } from "lucide-react";
import Avatar from "@/components/Avatar";
import { roleLabel } from "@/lib/roles";

/*
  Everyone on the project can see the team. Only the lead can add developers
  (by the email they registered with) or remove them.
*/
export default function TeamModal({ isOpen, project, onClose, onProjectUpdated }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (isOpen) {
      setEmail("");
      setError("");
      setMessage("");
    }
  }, [isOpen]);

  if (!isOpen || !project) return null;

  const isLead = project.isLead;

  async function addMember(e) {
    e.preventDefault();
    if (!email.trim()) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch(`/api/project/${project._id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Failed to add member");

      onProjectUpdated(data.project);
      setMessage(data.message);
      setEmail("");
    } catch (err) {
      setError(err.message || "Failed to add member");
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(member) {
    if (
      !confirm(
        `Remove ${member.name} from this project? Their unfinished issues will become unassigned.`
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch(
        `/api/project/${project._id}/members?userId=${member._id}`,
        { method: "DELETE" }
      );
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Failed to remove member");

      onProjectUpdated(data.project);
      setMessage(`${member.name} removed`);
    } catch (err) {
      setError(err.message || "Failed to remove member");
    } finally {
      setBusy(false);
    }
  }

  const people = [
    ...(project.owner ? [{ ...project.owner, isOwner: true }] : []),
    ...project.members,
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-zinc-100">Team</h3>
            <p className="text-xs text-zinc-500">{project.name}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <ul className="mt-4 space-y-1.5">
          {people.map((person) => (
            <li
              key={person._id}
              className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-2.5"
            >
              <Avatar user={person} size={32} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-200">
                  {person.name}
                </p>
                <p className="truncate text-xs text-zinc-500">
                  {person.isOwner ? "Lead" : roleLabel(person.role)}
                  {isLead && person.email ? ` · ${person.email}` : ""}
                </p>
              </div>

              {isLead && !person.isOwner && (
                <button
                  type="button"
                  onClick={() => removeMember(person)}
                  disabled={busy}
                  className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                >
                  Remove
                </button>
              )}
            </li>
          ))}

          {project.members.length === 0 && (
            <li className="rounded-xl border border-dashed border-zinc-800 px-3 py-4 text-center text-xs text-zinc-500">
              {isLead
                ? "No developers yet. Add one below to start assigning issues."
                : "No other developers on this project yet."}
            </li>
          )}
        </ul>

        {isLead && (
          <form onSubmit={addMember} className="mt-5">
            <label className="block text-xs font-semibold text-zinc-400">
              Add a developer by email
            </label>
            <div className="mt-1 flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dev@example.com"
                className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UserPlus size={14} />
                )}
                Add
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-zinc-500">
              They need an account registered as a Software Developer first.
            </p>
          </form>
        )}

        {error && (
          <p className="mt-3 rounded-lg border border-red-500/20 bg-red-500/10 p-2.5 text-xs text-red-400">
            {error}
          </p>
        )}
        {message && !error && (
          <p className="mt-3 text-xs text-emerald-400">{message}</p>
        )}
      </div>
    </div>
  );
}
