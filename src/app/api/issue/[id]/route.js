import { connectDB } from "@/lib/db";
import Issue from "@/models/issue";
import { getCurrentUser } from "@/lib/auth";
import { getIssuePermissions } from "@/lib/permissions";
import {
  CORE_FIELD_KEYS,
  applyStatusSideEffects,
  getIssueWithAccess,
  issueView,
  parseCoreFields,
} from "@/lib/issues";
import { ok, fail, unauthorized, forbidden, notFound } from "@/lib/http";

// =====================================================
// GET SINGLE ISSUE
// =====================================================

export async function GET(request, { params }) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const { id } = await params;

    const found = await getIssueWithAccess(id, user);
    if (!found) return notFound("Issue not found");

    return ok({ issue: await issueView(found.issue._id) });
  } catch (error) {
    console.error("Get issue error:", error);
    return fail("Failed to fetch issue", 500);
  }
}

// =====================================================
// UPDATE ISSUE
//
// Lead:    any field (title, description, priority, status, file, assignee,
//          solution, lessonLearned).
// Member:  only `solution` and `lessonLearned`, and only on issues assigned
//          to them that haven't been submitted for review yet.
// =====================================================

export async function PATCH(request, { params }) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const { id } = await params;

    const found = await getIssueWithAccess(id, user);
    if (!found) return notFound("Issue not found");

    const { issue, project, isLead } = found;
    const body = await request.json();

    const perms = getIssuePermissions({
      isLead,
      userId: user._id,
      issue,
    });

    const touchesCore = CORE_FIELD_KEYS.some((key) => body[key] !== undefined);
    const touchesWriteup =
      body.solution !== undefined || body.lessonLearned !== undefined;

    if (touchesCore && !perms.canEditCore) {
      return forbidden(
        "Only the team lead can change the title, description, status, priority, file or assignee"
      );
    }

    if (touchesWriteup && !perms.canEditWriteup) {
      return forbidden(
        issue.assigneeId && !perms.isAssignee
          ? "Only the assigned developer can edit the solution"
          : "This issue can't be edited right now"
      );
    }

    if (touchesCore) {
      const { data, error } = parseCoreFields(body, project);
      if (error) return fail(error);

      const { status, ...rest } = data;
      Object.assign(issue, rest);

      if (status !== undefined) {
        applyStatusSideEffects(issue, status, user._id);
      }
    }

    if (body.solution !== undefined) {
      issue.solution = String(body.solution).trim();
    }

    if (body.lessonLearned !== undefined) {
      issue.lessonLearned = String(body.lessonLearned).trim();
    }

    // A member writing up their solution means they've started working.
    if (!isLead && touchesWriteup && issue.status === "open") {
      issue.status = "in-progress";
    }

    await issue.save();

    return ok({
      message: "Issue updated successfully",
      issue: await issueView(issue._id),
    });
  } catch (error) {
    console.error("Update issue error:", error);
    return fail("Failed to update issue", 500);
  }
}

// =====================================================
// DELETE ISSUE (team lead only)
// =====================================================

export async function DELETE(request, { params }) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const { id } = await params;

    const found = await getIssueWithAccess(id, user);
    if (!found) return notFound("Issue not found");

    if (!found.isLead) {
      return forbidden("Only the team lead can delete issues");
    }

    await Issue.findByIdAndDelete(found.issue._id);

    return ok({ message: "Issue deleted successfully" });
  } catch (error) {
    console.error("Delete issue error:", error);
    return fail("Failed to delete issue", 500);
  }
}
