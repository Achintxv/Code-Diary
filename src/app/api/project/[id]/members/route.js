import { connectDB } from "@/lib/db";
import User from "@/models/user";
import Issue from "@/models/issue";
import { getCurrentUser } from "@/lib/auth";
import { getProjectAccess, isObjectId } from "@/lib/access";
import { serializeProject } from "@/lib/serializers";
import { ROLES, resolveRole } from "@/lib/roles";
import { ok, fail, unauthorized, forbidden, notFound } from "@/lib/http";

// ADD A TEAM MEMBER BY EMAIL (lead only)
// Body: { email }
export async function POST(request, { params }) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const { id } = await params;

    const access = await getProjectAccess(id, user);
    if (!access) return notFound("Project not found");

    if (!access.isLead) {
      return forbidden("Only the team lead can manage the team");
    }

    const body = await request.json();
    const email = body.email?.trim().toLowerCase();

    if (!email) return fail("Email is required");

    const member = await User.findOne({ email }).lean();

    if (!member) {
      return fail(
        "No account with that email. Ask them to register first, then add them.",
        404
      );
    }

    if (resolveRole(member) !== ROLES.DEVELOPER) {
      return fail("Only accounts registered as Software Developer can be added as members");
    }

    const { project } = access;
    const memberId = String(member._id);

    if (memberId === String(project.ownerId)) {
      return fail("That user already leads this project", 409);
    }

    if (project.memberIds.some((m) => String(m) === memberId)) {
      return fail("That developer is already on the team", 409);
    }

    project.memberIds.push(member._id);
    await project.save();

    return ok(
      {
        message: `${member.name} added to the team`,
        project: await serializeProject(project, user),
      },
      201
    );
  } catch (error) {
    console.error("Add member error:", error);
    return fail("Failed to add team member", 500);
  }
}

// REMOVE A TEAM MEMBER (lead only)
// /api/project/[id]/members?userId=USER_ID
// Their unfinished issues on this project become unassigned and open again.
export async function DELETE(request, { params }) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const { id } = await params;

    const access = await getProjectAccess(id, user);
    if (!access) return notFound("Project not found");

    if (!access.isLead) {
      return forbidden("Only the team lead can manage the team");
    }

    const userId = new URL(request.url).searchParams.get("userId");

    if (!isObjectId(userId)) return fail("userId is required");

    const { project } = access;

    if (!project.memberIds.some((m) => String(m) === userId)) {
      return notFound("That user is not a member of this project");
    }

    project.memberIds = project.memberIds.filter((m) => String(m) !== userId);
    await project.save();

    // Unfinished work goes back to the pool. Closed issues keep their
    // assignee so completed work stays credited.
    await Issue.updateMany(
      { projectId: project._id, assigneeId: userId, status: { $ne: "closed" } },
      { $set: { assigneeId: null, status: "open", submittedAt: null } }
    );

    return ok({
      message: "Member removed",
      project: await serializeProject(project, user),
    });
  } catch (error) {
    console.error("Remove member error:", error);
    return fail("Failed to remove team member", 500);
  }
}
