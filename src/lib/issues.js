import { ISSUE_PRIORITIES, ISSUE_STATUSES } from "@/lib/permissions";
import { isOnProjectTeam, isObjectId, getProjectAccess } from "@/lib/access";
import Issue from "@/models/issue";
import { ISSUE_USER_FIELDS, serializeIssue } from "@/lib/serializers";
import { normalizePath, MAX_PATH_LENGTH } from "@/lib/tree";

/*
  Validates the lead-editable ("core") fields of an issue. Only fields present
  in `body` are returned, so it works for both create and partial update.
  Returns { data } or { error }.
*/
export function parseCoreFields(body, project) {
  const data = {};

  if (body.title !== undefined) {
    const title = String(body.title).trim();
    if (!title) return { error: "Issue title is required" };
    data.title = title;
  }

  if (body.description !== undefined) {
    data.description = String(body.description).trim();
  }

  if (body.priority !== undefined) {
    const priority = String(body.priority).toLowerCase();
    if (!ISSUE_PRIORITIES.includes(priority)) {
      return { error: "Invalid priority" };
    }
    data.priority = priority;
  }

  if (body.status !== undefined) {
    const status = String(body.status).toLowerCase();
    if (!ISSUE_STATUSES.includes(status)) {
      return { error: "Invalid status" };
    }
    data.status = status;
  }

  if (body.filePath !== undefined) {
    const raw = String(body.filePath ?? "").trim();
    const filePath = normalizePath(raw);

    if (raw && !filePath) return { error: "File path is not valid" };
    if (filePath.length > MAX_PATH_LENGTH) return { error: "File path is too long" };

    data.filePath = filePath;
  }

  if (body.assigneeId !== undefined) {
    const assigneeId = body.assigneeId || null;

    if (assigneeId) {
      if (!isObjectId(assigneeId) || !isOnProjectTeam(project, assigneeId)) {
        return { error: "Assignee must be the lead or a member of this project" };
      }
    }

    data.assigneeId = assigneeId;
  }

  return { data };
}

export const CORE_FIELD_KEYS = [
  "title",
  "description",
  "priority",
  "status",
  "filePath",
  "assigneeId",
];

// Applies a status change made directly by the lead, keeping the review /
// completion bookkeeping consistent.
export function applyStatusSideEffects(issue, nextStatus, leadId) {
  if (nextStatus === issue.status) return;

  issue.status = nextStatus;

  if (nextStatus === "closed") {
    issue.completedAt = new Date();
    issue.completedBy = leadId;
    issue.reviewNote = "";
  } else {
    issue.completedAt = null;
    issue.completedBy = null;
  }

  if (nextStatus === "in-review") {
    issue.submittedAt = new Date();
  } else if (nextStatus === "open") {
    issue.submittedAt = null;
  }
}

// ---------- loading ----------


/*
  Loads an issue plus the user's access to its project. Returns null if the
  issue doesn't exist or the user has no access to its project.
*/
export async function getIssueWithAccess(issueId, user) {
  if (!isObjectId(issueId)) return null;

  const issue = await Issue.findById(issueId);
  if (!issue) return null;

  const access = await getProjectAccess(issue.projectId, user);
  if (!access) return null;

  return { issue, ...access };
}

// Re-reads an issue with its assignee populated, in client shape.
export async function issueView(issueId) {
  const issue = await Issue.findById(issueId)
    .populate("assigneeId", ISSUE_USER_FIELDS)
    .lean();

  return issue ? serializeIssue(issue) : null;
}
