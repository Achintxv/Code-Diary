import { resolveColor, resolveRole } from "@/lib/roles";

const idOf = (value) => (value ? String(value._id ?? value) : null);

// What the client is allowed to know about a user.
export function publicUser(user, { includeEmail = false } = {}) {
  if (!user) return null;

  const out = {
    _id: idOf(user),
    name: user.name,
    role: resolveRole(user),
    color: resolveColor(user),
  };

  if (includeEmail) out.email = user.email;
  return out;
}

// The signed-in user's own profile.
export function selfUser(user) {
  return {
    id: idOf(user),
    name: user.name,
    email: user.email,
    role: resolveRole(user),
    color: resolveColor(user),
  };
}

const USER_FIELDS = "name email role color";

/*
  Turns a Project document into the shape the client uses. Populates the lead
  and members, and adds `isLead` for the requesting user. Emails are only sent
  to the lead (who needs them to manage the team).
*/
export async function serializeProject(projectDoc, user) {
  await projectDoc.populate([
    { path: "ownerId", select: USER_FIELDS },
    { path: "memberIds", select: USER_FIELDS },
  ]);

  const p = projectDoc.toObject();
  const isLead = idOf(p.ownerId) === idOf(user._id);

  return {
    _id: idOf(p),
    name: p.name,
    key: p.key,
    description: p.description || "",
    techStack: p.techStack || [],
    treeNodes: p.treeNodes || [],
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    isLead,
    owner: publicUser(p.ownerId, { includeEmail: isLead }),
    members: (p.memberIds || [])
      .filter(Boolean)
      .map((m) => publicUser(m, { includeEmail: isLead })),
  };
}

export const ISSUE_USER_FIELDS = "name color role";

// `issue` must be a lean object with `assigneeId` populated (or a plain id).
export function serializeIssue(issue) {
  const assignee =
    issue.assigneeId && typeof issue.assigneeId === "object" && issue.assigneeId.name
      ? publicUser(issue.assigneeId)
      : null;

  return {
    ...issue,
    _id: idOf(issue),
    projectId: idOf(issue.projectId),
    createdBy: idOf(issue.createdBy),
    completedBy: idOf(issue.completedBy),
    assigneeId: idOf(issue.assigneeId),
    assignee,
    description: issue.description || "",
    solution: issue.solution || "",
    lessonLearned: issue.lessonLearned || "",
    reviewNote: issue.reviewNote || "",
    filePath: issue.filePath || "",
  };
}
