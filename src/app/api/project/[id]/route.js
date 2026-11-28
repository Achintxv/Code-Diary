import { connectDB } from "@/lib/db";
import Issue from "@/models/issue";
import { getCurrentUser } from "@/lib/auth";
import { getProjectAccess } from "@/lib/access";
import { serializeProject } from "@/lib/serializers";
import { sanitizeNodes } from "@/lib/tree";
import { PROJECT_KEY_PATTERN, sanitizeTechStack } from "@/lib/validation";
import { ok, fail, unauthorized, forbidden, notFound } from "@/lib/http";

// GET ONE PROJECT (lead or member)
export async function GET(request, { params }) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const { id } = await params;

    const access = await getProjectAccess(id, user);
    if (!access) return notFound("Project not found");

    return ok({ project: await serializeProject(access.project, user) });
  } catch (error) {
    console.error("Get project error:", error);
    return fail("Failed to fetch project", 500);
  }
}

// UPDATE PROJECT - name, key, description, tech stack and structure tree.
// Lead only.
export async function PATCH(request, { params }) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const { id } = await params;

    const access = await getProjectAccess(id, user);
    if (!access) return notFound("Project not found");

    if (!access.isLead) {
      return forbidden("Only the team lead can change project details");
    }

    const { project } = access;
    const body = await request.json();

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) return fail("Project name cannot be empty");
      project.name = name;
    }

    if (body.description !== undefined) {
      project.description = String(body.description).trim();
    }

    if (body.key !== undefined) {
      const key = String(body.key).trim().toUpperCase();
      if (!key || !PROJECT_KEY_PATTERN.test(key)) {
        return fail(
          "Project key can only contain letters, numbers, hyphens and underscores"
        );
      }
      project.key = key;
    }

    if (body.techStack !== undefined) {
      project.techStack = sanitizeTechStack(body.techStack);
    }

    if (body.treeNodes !== undefined) {
      project.treeNodes = sanitizeNodes(body.treeNodes);
    }

    try {
      await project.save();
    } catch (error) {
      if (error?.code === 11000) {
        return fail("You already have a project with this key", 409);
      }
      throw error;
    }

    return ok({
      message: "Project updated successfully",
      project: await serializeProject(project, user),
    });
  } catch (error) {
    console.error("Update project error:", error);
    return fail("Failed to update project", 500);
  }
}

// DELETE PROJECT (lead only)
export async function DELETE(request, { params }) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const { id } = await params;

    const access = await getProjectAccess(id, user);
    if (!access) return notFound("Project not found");

    if (!access.isLead) {
      return forbidden("Only the team lead can delete a project");
    }

    await access.project.deleteOne();
    await Issue.deleteMany({ projectId: access.project._id });

    return ok({ message: "Project and its issues deleted successfully" });
  } catch (error) {
    console.error("Delete project error:", error);
    return fail("Failed to delete project", 500);
  }
}
