import { connectDB } from "@/lib/db";
import Issue from "@/models/issue";
import { getCurrentUser } from "@/lib/auth";
import { getProjectAccess } from "@/lib/access";
import { ISSUE_USER_FIELDS, serializeIssue } from "@/lib/serializers";
import { issueView, parseCoreFields } from "@/lib/issues";
import { ok, fail, unauthorized, forbidden, notFound } from "@/lib/http";

// =====================================================
// GET ISSUES
// /api/issue?projectId=PROJECT_ID
// Everyone on the project team sees every issue.
// =====================================================

export async function GET(request) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const projectId = new URL(request.url).searchParams.get("projectId");

    if (!projectId) return fail("projectId is required");

    const access = await getProjectAccess(projectId, user);
    if (!access) return notFound("Project not found");

    const issues = await Issue.find({ projectId: access.project._id })
      .sort({ createdAt: -1 })
      .populate("assigneeId", ISSUE_USER_FIELDS)
      .lean();

    return ok({ issues: issues.map(serializeIssue) });
  } catch (error) {
    console.error("Get issues error:", error);
    return fail("Failed to fetch issues", 500);
  }
}

// =====================================================
// CREATE ISSUE (team lead only)
// =====================================================

export async function POST(request) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const body = await request.json();

    if (!body.projectId) return fail("projectId is required");
    if (!body.title?.trim()) return fail("Issue title is required");

    const access = await getProjectAccess(body.projectId, user);
    if (!access) return notFound("Project not found");

    if (!access.isLead) {
      return forbidden("Only the team lead can create issues");
    }

    const { data, error } = parseCoreFields(
      { ...body, status: "open" },
      access.project
    );
    if (error) return fail(error);

    const issue = await Issue.create({
      ...data,
      projectId: access.project._id,
      createdBy: user._id,
    });

    return ok(
      {
        message: "Issue created successfully",
        issue: await issueView(issue._id),
      },
      201
    );
  } catch (error) {
    console.error("Create issue error:", error);
    return fail("Failed to create issue", 500);
  }
}
