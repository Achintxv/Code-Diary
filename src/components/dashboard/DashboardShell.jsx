"use client";

import { useEffect, useState } from "react";
import {
  FolderKanban,
  Loader2,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import ProjectView from "@/components/dashboard/ProjectView";
import ProjectModal from "@/components/ProjectModal";
import TeamModal from "@/components/TeamModal";
import ProfileMenu from "@/components/ProfileMenu";
import TechBadges from "@/components/TechBadges";
import { ROLES } from "@/lib/roles";

const SIDEBAR_KEY = "codediary:sidebar-open";

export default function DashboardShell({ user: initialUser }) {
  const router = useRouter();

  const [user, setUser] = useState(initialUser);
  const [projects, setProjects] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);

  const [sidebarOpen, setSidebarOpen] = useState(true);

  // { mode: "create" } | { mode: "edit", project }
  const [projectModal, setProjectModal] = useState(null);
  const [teamOpen, setTeamOpen] = useState(false);

  const isLead = user.role === ROLES.LEAD;
  const selectedProject = projects.find((p) => p._id === selectedId) || null;

  // ----- load projects -----
  useEffect(() => {
    async function loadProjects() {
      try {
        const response = await fetch("/api/project");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to fetch projects");
        }

        setProjects(data.projects || []);
        setSelectedId(data.projects?.[0]?._id ?? null);
      } catch (error) {
        console.error("Failed to load projects:", error);
      } finally {
        setLoading(false);
      }
    }

    loadProjects();
  }, []);

  // ----- remember the sidebar state -----
  useEffect(() => {
    try {
      if (localStorage.getItem(SIDEBAR_KEY) === "false") setSidebarOpen(false);
    } catch {
      // storage unavailable - keep the default
    }
  }, []);

  function toggleSidebar() {
    setSidebarOpen((open) => {
      try {
        localStorage.setItem(SIDEBAR_KEY, String(!open));
      } catch {
        // ignore
      }
      return !open;
    });
  }

  // Ctrl/Cmd + B toggles the sidebar (not while typing).
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "b") return;
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
      e.preventDefault();
      toggleSidebar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ----- project list updates -----
  function upsertProject(project, { select = false } = {}) {
    setProjects((prev) =>
      prev.some((p) => p._id === project._id)
        ? prev.map((p) => (p._id === project._id ? project : p))
        : [...prev, project]
    );
    if (select) setSelectedId(project._id);
  }

  function handleProjectDeleted(projectId) {
    const remaining = projects.filter((p) => p._id !== projectId);
    setProjects(remaining);
    if (selectedId === projectId) setSelectedId(remaining[0]?._id ?? null);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });

    router.push("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="flex h-screen w-screen items-center justify-center bg-zinc-950 text-zinc-100">
        <div className="flex items-center gap-3 text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin" />
          <p>Loading workspace...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex h-screen w-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {/* HEADER - FIXED TOP */}
      <header className="relative z-40 flex h-16 shrink-0 items-center justify-between border-b border-zinc-800/80 bg-zinc-900/50 px-4 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={toggleSidebar}
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
            title={`${sidebarOpen ? "Hide" : "Show"} sidebar (Ctrl+B)`}
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            aria-expanded={sidebarOpen}
          >
            {sidebarOpen ? <PanelLeftClose size={19} /> : <PanelLeftOpen size={19} />}
          </button>

          <div>
            <h1 className="text-lg font-bold tracking-tight text-zinc-100">
              Code Diary
            </h1>
            <p className="text-xs text-zinc-400">Project Management</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <ProfileMenu
            user={user}
            onColorChange={(color) => setUser((u) => ({ ...u, color }))}
          />

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-red-700 px-3 py-2 text-sm text-zinc-200 transition hover:bg-red-600 hover:text-white"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* VIEWPORT CONTAINER */}
      <div className="flex flex-1 overflow-hidden">
        {/* SIDEBAR - collapsible */}
        <aside
          className={`shrink-0 overflow-hidden border-r bg-zinc-900/30 transition-[width] duration-200 ease-out ${
            sidebarOpen ? "w-72 border-zinc-800/80" : "w-0 border-transparent"
          }`}
          aria-hidden={!sidebarOpen}
          inert={!sidebarOpen}
        >
          <div className="h-full w-72 overflow-y-auto p-5">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  Workspace
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-zinc-200">
                  Projects
                </h2>
              </div>

              {isLead && (
                <button
                  onClick={() => setProjectModal({ mode: "create" })}
                  className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white"
                  title="Create project"
                  aria-label="Create project"
                >
                  <Plus size={18} />
                </button>
              )}
            </div>

            {/* PROJECT LIST */}
            <div className="space-y-1.5">
              {projects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-800 p-5 text-center">
                  <FolderKanban size={28} className="mx-auto text-zinc-600" />
                  <p className="mt-3 text-xs text-zinc-400">No projects yet</p>

                  {isLead ? (
                    <button
                      onClick={() => setProjectModal({ mode: "create" })}
                      className="mt-3 text-xs font-medium text-blue-400 hover:text-blue-300 hover:underline"
                    >
                      Create your first project
                    </button>
                  ) : (
                    <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
                      Ask your team lead to add you using{" "}
                      <span className="break-all text-zinc-300">{user.email}</span>
                    </p>
                  )}
                </div>
              ) : (
                projects.map((project) => {
                  const isSelected = selectedId === project._id;

                  return (
                    <div key={project._id} className="group relative">
                      <button
                        onClick={() => setSelectedId(project._id)}
                        className={`w-full rounded-xl p-3 text-left transition ${
                          project.isLead ? "pr-10" : ""
                        } ${
                          isSelected
                            ? "border border-blue-500/30 bg-blue-600/10 text-blue-400"
                            : "border border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              isSelected
                                ? "bg-blue-600/20 text-blue-400"
                                : "bg-zinc-800/80 text-zinc-400"
                            }`}
                          >
                            <FolderKanban size={17} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {project.name}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {project.key}
                              {!project.isLead && " · member"}
                            </p>
                          </div>
                        </div>

                        <TechBadges
                          techStack={project.techStack}
                          limit={3}
                          className="mt-2.5"
                        />
                      </button>

                      {project.isLead && (
                        <button
                          onClick={() =>
                            setProjectModal({ mode: "edit", project })
                          }
                          className="absolute right-2 top-3 rounded-lg p-1.5 text-zinc-500 opacity-0 transition hover:bg-zinc-800 hover:text-zinc-100 focus:opacity-100 group-hover:opacity-100"
                          title="Edit project"
                          aria-label={`Edit ${project.name}`}
                        >
                          <Pencil size={14} />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* CONTENT AREA - ONLY THIS AREA SCROLLS */}
        <section className="flex-1 overflow-y-auto bg-zinc-950 p-4 sm:p-8">
          {!selectedProject ? (
            <div className="flex h-full items-center justify-center">
              <div className="text-center">
                <FolderKanban size={44} className="mx-auto text-zinc-700" />
                <h2 className="mt-4 text-lg font-semibold text-zinc-300">
                  {projects.length === 0 && !isLead
                    ? "Waiting to be added to a project"
                    : "Select a project"}
                </h2>
                <p className="mt-1 max-w-sm text-sm text-zinc-500">
                  {projects.length === 0 && !isLead
                    ? "Your team lead can add you to a project with your email address."
                    : "Choose a project from the sidebar to view its issues and analytics."}
                </p>
              </div>
            </div>
          ) : (
            <ProjectView
              key={selectedProject._id}
              project={selectedProject}
              currentUser={user}
              onEditProject={(project) =>
                setProjectModal({ mode: "edit", project })
              }
              onOpenTeam={() => setTeamOpen(true)}
              onProjectUpdated={(project) => upsertProject(project)}
            />
          )}
        </section>
      </div>

      {projectModal && (
        <ProjectModal
          key={projectModal.project?._id ?? "new"}
          isOpen
          mode={projectModal.mode}
          project={projectModal.project}
          onClose={() => setProjectModal(null)}
          onSaved={(project) => upsertProject(project, { select: true })}
          onDeleted={handleProjectDeleted}
        />
      )}

      <TeamModal
        isOpen={teamOpen}
        project={selectedProject}
        onClose={() => setTeamOpen(false)}
        onProjectUpdated={(project) => upsertProject(project)}
      />
    </main>
  );
}
