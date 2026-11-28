import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getIssuePermissions } from "@/lib/permissions";
import { getIssueWithAccess, issueView } from "@/lib/issues";
import { ok, fail, unauthorized, forbidden, notFound } from "@/lib/http";

/*
  Review workflow actions.   POST { action, note?, solution?, lessonLearned? }

  start             assignee / lead   open        -> in-progress
  submit            assignee / lead   open | in-progress -> in-review
                    (needs a written solution; may carry solution/lessonLearned)
  withdraw          assignee          in-review   -> in-progress
  approve           lead              in-review   -> closed
  request-changes   lead              in-review   -> in-progress  (note required)
  reopen            lead              closed      -> in-progress
*/

export async function POST(request, { params }) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const { id } = await params;

    const found = await getIssueWithAccess(id, user);
    if (!found) return notFound("Issue not found");

    const { issue, isLead } = found;
    const body = await request.json();
    const action = body.action;

    const perms = getIssuePermissions({
      isLead,
      userId: user._id,
      issue,
    });

    switch (action) {
      case "start": {
        if (!perms.canStart) return forbidden("You can't start this issue");
        issue.status = "in-progress";
        break;
      }

      case "submit": {
        if (!perms.canSubmit) {
          return forbidden("You can't submit this issue for review");
        }

        if (body.solution !== undefined) {
          issue.solution = String(body.solution).trim();
        }
        if (body.lessonLearned !== undefined) {
          issue.lessonLearned = String(body.lessonLearned).trim();
        }

        if (!issue.solution) {
          return fail(
            "Describe your solution approach before submitting for review"
          );
        }

        issue.status = "in-review";
        issue.submittedAt = new Date();
        issue.reviewNote = "";
        break;
      }

      case "withdraw": {
        if (!perms.canWithdraw) {
          return forbidden("You can't withdraw this submission");
        }
        issue.status = "in-progress";
        issue.submittedAt = null;
        break;
      }

      case "approve": {
        if (!perms.canReview) {
          return forbidden("Only the team lead can approve submitted issues");
        }
        issue.status = "closed";
        issue.completedAt = new Date();
        issue.completedBy = user._id;
        issue.reviewNote = "";
        break;
      }

      case "request-changes": {
        if (!perms.canReview) {
          return forbidden("Only the team lead can review submitted issues");
        }

        const note = String(body.note ?? "").trim();
        if (!note) return fail("Add a note explaining what needs to change");

        issue.status = "in-progress";
        issue.reviewNote = note;
        issue.submittedAt = null;
        break;
      }

      case "reopen": {
        if (!perms.canReopen) {
          return forbidden("Only the team lead can reopen a closed issue");
        }
        issue.status = "in-progress";
        issue.completedAt = null;
        issue.completedBy = null;
        break;
      }

      default:
        return fail("Unknown action");
    }

    await issue.save();

    return ok({
      message: "Issue updated",
      issue: await issueView(issue._id),
    });
  } catch (error) {
    console.error("Issue review error:", error);
    return fail("Failed to update issue", 500);
  }
}
