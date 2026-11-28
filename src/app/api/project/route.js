import { connectDB } from "@/lib/db";
import Project from "@/models/project";
import { getCurrentUser } from "@/lib/auth";
import { findProjectsForUser } from "@/lib/access";
import { serializeProject } from "@/lib/serializers";
import { ROLES, resolveRole } from "@/lib/roles";
import { sanitizeNodes } from "@/lib/tree";
import { PROJECT_KEY_PATTERN, sanitizeTechStack } from "@/lib/validation";
import { ok, fail, unauthorized, forbidden } from "@/lib/http";

// GET ALL PROJECTS THE USER LEADS OR IS A MEMBER OF
export async function GET(request) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const docs = await findProjectsForUser(user);
    const projects = await Promise.all(
      docs.map((doc) => serializeProject(doc, user))
    );

    return ok({ projects });
  } catch (error) {
    console.error("Get projects error:", error);
    return fail("Failed to fetch projects", 500);
  }
}

// CREATE PROJECT (leads only)
export async function POST(request) {
  try {
    await connectDB();

    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    if (resolveRole(user) !== ROLES.LEAD) {
      return forbidden("Only team leads can create projects");
    }

    const body = await request.json();

    const name = body.name?.trim();
    const key = body.key?.trim().toUpperCase();
    const description = body.description?.trim() || "";

    if (!name || !key) {
      return fail("Project name and key are required");
    }

    if (!PROJECT_KEY_PATTERN.test(key)) {
      return fail(
        "Project key can only contain letters, numbers, hyphens and underscores"
      );
    }

    const existingProject = await Project.findOne({ ownerId: user._id, key });

    if (existingProject) {
      return fail("You already have a project with this key", 409);
    }

    const project = await Project.create({
      name,
      key,
      description,
      techStack: sanitizeTechStack(body.techStack),
      treeNodes: sanitizeNodes(body.treeNodes),
      ownerId: user._id,
    });

    return ok(
      {
        message: "Project created successfully",
        project: await serializeProject(project, user),
      },
      201
    );
  } catch (error) {
    console.error("Create project error:", error);
    return fail("Failed to create project", 500);
  }
}
