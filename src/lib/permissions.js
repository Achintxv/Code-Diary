// Shared (client + server) permission rules for issues.
// The API enforces these; the UI uses the same function to decide what to show.

export const ISSUE_STATUSES = ["open", "in-progress", "in-review", "closed"];
export const ISSUE_PRIORITIES = ["low", "medium", "high", "critical"];

const idOf = (value) => (value ? String(value._id ?? value) : "");

/*
  Workflow
  --------
  open ──start──▶ in-progress ──submit──▶ in-review ──approve──▶ closed
                      ▲                       │
                      └──── request changes ──┘   (lead, with a note)
                      ▲                       │
                      └──────── withdraw ─────┘   (assignee)

  Leads may also set any status directly from the edit form.
*/
export function getIssuePermissions({ isLead, userId, issue }) {
  const status = issue?.status || "open";
  const assigneeId = idOf(issue?.assigneeId);
  const isAssignee = Boolean(userId) && assigneeId === String(userId);
  const working = status === "open" || status === "in-progress";

  if (isLead) {
    return {
      isAssignee,
      // title, description, priority, status, file, assignee
      canEditCore: true,
      canEditWriteup: true,
      canDelete: true,
      canStart: status === "open",
      canSubmit: working,
      canWithdraw: false,
      canReview: status === "in-review",
      canReopen: status === "closed",
    };
  }

  return {
    isAssignee,
    canEditCore: false,
    // Members write the solution + lesson on issues assigned to them, until
    // they submit it for review.
    canEditWriteup: isAssignee && working,
    canDelete: false,
    canStart: isAssignee && status === "open",
    canSubmit: isAssignee && working,
    canWithdraw: isAssignee && status === "in-review",
    canReview: false,
    canReopen: false,
  };
}

export function isIssueActive(issue) {
  return issue?.status !== "closed";
}
