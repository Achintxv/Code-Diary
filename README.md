# 📔 Code Diary

**A team bug & issue tracker for software projects.** Log the problems you hit while building, record how you solved them and what you learned, and see exactly which files are hurting on an interactive project-structure diagram.

Built with **Next.js 16 (App Router)**, **React 19**, **MongoDB / Mongoose** and **Tailwind CSS 4**.

---

## ✨ Features

- 👥 **Role-based teams** - a *Lead* runs the project; *Software Developers* work on what is assigned to them
- 📝 **Issues with three sections** - problem description, solution approach, lesson learned
- ✅ **Review workflow** - developers submit fixes, the lead approves (closes) or sends them back with a note
- 🌳 **Project structure diagram** (GitDiagram-style) - pan, zoom, collapse folders; files with issues get a notification badge and a popup listing them
- 🎨 **Personal colours** - every user picks a colour, shown on the issues assigned to them
- 🧰 **Tech stack per project** - editable chips, shown in the sidebar and project header
- ✏️ **Edit projects in place** - pencil icon next to each project name
- 📁 **Hideable sidebar** - button in the header or `Ctrl/Cmd + B`; remembered between visits
- 📊 **Live status metrics** - Open, In Progress, In Review, Closed and a distribution bar

---

## 🔐 Roles & permissions

Choose a role when you register. The navbar shows **Lead** or **Software Developer** under your name.

| Action | Lead | Developer |
|---|:-:|:-:|
| Create projects | ✅ | ❌ |
| Edit project name, key, description, **tech stack** | ✅ | ❌ |
| Delete a project | ✅ | ❌ |
| Add / remove team members (by email) | ✅ | ❌ |
| Edit the project structure tree | ✅ | ❌ |
| Create, delete and **assign** issues | ✅ | ❌ |
| Edit issue **title & description** | ✅ | ❌ (read-only) |
| Edit **solution approach** & **lesson learned** | ✅ | ✅ on issues assigned to them, until submitted |
| Submit an issue for review | - | ✅ (assignee) |
| Approve / request changes / reopen | ✅ | ❌ |
| View all issues, the team and the diagram | ✅ | ✅ |
| Pick their own colour | ✅ | ✅ |

Every rule is enforced **on the server** (`src/lib/permissions.js` + the API routes), not just hidden in the UI.

### Issue workflow

```
open ──start──▶ in-progress ──submit──▶ in-review ──approve──▶ closed
                    ▲                        │
                    └── request changes ─────┘  (lead, note required)
                    ▲                        │
                    └──── withdraw ──────────┘  (assignee)
```

- A developer's first save on an open issue moves it to **In Progress** automatically.
- **Submit for review** requires a written solution approach.
- The lead can also set any status directly from the edit form, and **Reopen** a closed issue.
- Removing a developer from a project unassigns their unfinished issues (closed ones keep their credit).

---

## 🌳 Project structure diagram

Open a project and switch to the **Structure** tab.

- **Hover** a file with a badge to see its issues; **click** it to pin the popup; click an issue in the popup to open it.
- Badge colours: 🔴 unresolved high/critical, 🟠 unresolved, 🟢 everything in that file is resolved.
- **Collapsed folders** show the combined badge of everything inside them.
- Drag to pan, scroll to zoom, *Fit* re-centres, *Expand all / Collapse* fold the tree.
- Dashed boxes are files that issues point at but that are **not in the saved tree yet**; the editor offers to add them.

### Building the tree (lead)

Click **Edit structure**, then either add files/folders by hand (hover a row for the actions) or hit **Paste** and drop in any of:

```text
src/app/page.js            # one path per line (trailing / = folder)
src/lib/db.js
```
```text
src                        # indented outline
  app
    page.js
```
```text
├── src                    # output of the `tree` command
│   └── app
│       └── page.js
└── package.json
```

Press **Save structure** when done.

### Linking issues to files

Each issue has a **File** field (e.g. `src/app/page.js`; the field autocompletes from the tree). Matching is case-insensitive and tolerant: `page.js` or `app/page.js` match `src/app/page.js` as long as only one file in the tree ends that way. Otherwise the issue appears on a dashed node at the exact path you typed.

---

## 🛠 Tech Stack

Next.js 16 · React 19 · MongoDB + Mongoose 9 · Tailwind CSS 4 · JWT (httpOnly cookie) + bcrypt · lucide-react

---

## 🚀 Getting Started

```bash
npm install
cp .env.example .env.local     # then fill in the values
npm run dev
```

| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret for signing login tokens |

### First run

1. Register an account as **Team Lead** and create a project (name, key, tech stack).
2. Have each teammate register as **Software Developer**.
3. In the project, open **Team** and add them by their registration email.
4. Create issues, assign them, and fill in the **Structure** tab.

### Upgrading from the single-user version

No migration needed. Existing accounts have no role, so they are treated as **Lead**; existing projects and issues keep working (new fields default to empty). Existing issues simply have no file, assignee or solution yet.

---

## 🗂 Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── auth/            register · login · logout · me (GET, PATCH colour)
│   │   ├── project/         list/create · [id] get/update/delete · [id]/members
│   │   └── issue/           list/create · [id] get/update/delete · [id]/review
│   ├── dashboard/  login/  register/
├── components/
│   ├── dashboard/           DashboardShell (sidebar toggle) · ProjectView
│   ├── tree/                ProjectTree · TreeDiagram · TreeEditor
│   ├── IssueModal · IssueList · ProjectModal · TeamModal
│   └── ProfileMenu · Avatar · AssigneeChip · TechStackInput · TechBadges
├── lib/
│   ├── permissions.js       who may do what to an issue (shared by API + UI)
│   ├── roles.js             role labels, colour palette helpers
│   ├── tree.js              path parsing, issue matching, layout, edit ops
│   ├── access.js            project membership checks
│   ├── serializers.js · issues.js · validation.js · http.js · auth.js · db.js
└── models/                  user · project · issue
```

---

## 🔌 API overview

| Method & route | Who | Notes |
|---|---|---|
| `POST /api/auth/register` | anyone | body: `name, email, password, role` |
| `PATCH /api/auth/me` | signed in | `{ color: "#3b82f6" }` |
| `GET /api/project` | signed in | projects you lead or belong to |
| `POST /api/project` | lead | `name, key, description, techStack` |
| `PATCH /api/project/:id` | project lead | also `treeNodes` |
| `POST /api/project/:id/members` | project lead | `{ email }` |
| `DELETE /api/project/:id/members?userId=` | project lead | |
| `GET /api/issue?projectId=` | team | |
| `POST /api/issue` | project lead | `title, description, priority, filePath, assigneeId` |
| `PATCH /api/issue/:id` | lead: all fields · assignee: `solution`, `lessonLearned` | |
| `POST /api/issue/:id/review` | see workflow | `action`: `start`, `submit`, `withdraw`, `approve`, `request-changes`, `reopen` |

---

## 📌 Good to know

- Anyone can register as a Lead, so run this for a team you trust (or add an invite step before exposing it publicly).
- Only accounts registered as *Software Developer* can be added as members.
- Roles are per account; project membership is per project, so a developer can belong to many projects.

---

## 🔥 Future Improvements

- 🔍 **Global search & sorting:** filter issues by priority, title search or date
- 💬 **Activity & comment threads:** audit log and discussion per issue
- 🔔 **Real-time updates:** WebSockets / SSE so the team sees changes instantly
- ✉️ **Invite links** instead of adding members by email
- 🧩 **Auto-import structure** from a GitHub repository

---

## 👨‍💻 Author

### Achint Verma

**Full-Stack Developer • Software Engineer**


---

## ⭐ Support

If you liked this project:

⭐ Star the Repository  
🍴 Fork the Project  
🧠 Share Feedback  
🚀 Connect With Me

---

## 📜 License

This project is licensed under the **MIT License**.

---

## 💫 Final Note

### *"Building robust software architectures paired with living, responsive user interfaces."*

Made with ❤️ by **Achint Verma**