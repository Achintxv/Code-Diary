import mongoose from "mongoose";
import Project from "@/models/project";

const idOf = (value) => (value ? String(value._id ?? value) : "");

export const isObjectId = (value) => mongoose.isValidObjectId(value);

/*
  Loads a project (hydrated, so callers can edit + save it) together with the
  user's relationship to it. Returns null when the project does not exist OR the
  user is neither its lead nor a member, so outsiders can't probe for ids.
*/
export async function getProjectAccess(projectId, user) {
  if (!isObjectId(projectId)) return null;

  const project = await Project.findById(projectId);
  if (!project) return null;

  const userId = idOf(user._id);
  const isLead = idOf(project.ownerId) === userId;
  const isMember = (project.memberIds || []).some((m) => idOf(m) === userId);

  if (!isLead && !isMember) return null;

  return { project, isLead, isMember };
}

// True when the given user id is the project's lead or one of its members.
export function isOnProjectTeam(project, userId) {
  const id = idOf(userId);
  return (
    idOf(project.ownerId) === id ||
    (project.memberIds || []).some((m) => idOf(m) === id)
  );
}

// Every project the user leads or belongs to.
export async function findProjectsForUser(user) {
  return Project.find({
    $or: [{ ownerId: user._id }, { memberIds: user._id }],
  }).sort({ createdAt: -1 });
}
