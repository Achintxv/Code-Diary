import { resolveColor } from "@/lib/roles";

// Shows who an issue is assigned to, in that person's own colour.
export default function AssigneeChip({ assignee, compact = false }) {
  if (!assignee) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-zinc-700 px-2 py-0.5 text-[11px] text-zinc-500">
        Unassigned
      </span>
    );
  }

  const color = resolveColor(assignee);

  return (
    <span
      className="inline-flex max-w-[10rem] items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium text-zinc-200"
      style={{ borderColor: `${color}80`, background: `${color}22` }}
      title={`Assigned to ${assignee.name}`}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ background: color }}
      />
      {!compact && <span className="truncate">{assignee.name}</span>}
      {compact && <span className="truncate">{assignee.name.split(" ")[0]}</span>}
    </span>
  );
}
