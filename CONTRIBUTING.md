# HostelHub – Team Work Plan & Git Guide

We are a team of 4. Each person **uploads and owns one part of the project** and only changes their own files.
That way we never overwrite each other's work and everyone's commits show up on GitHub. Each member also has a
detailed personal guide (PDF) with every step.

---

## 1. Who owns what – and the upload order

The repo is built **in 4 uploads, in this order**, so every person adds their own part under their own name.
Wait until the previous upload is merged before starting yours – each part needs the one before it.

| Upload | Member | Part | Files |
|---|---|---|---|
| **1** | Member 1 | Database, data layer & project setup | `supabase/`, `tests/`, `src/lib/`, `src/services/`, `src/hooks/`, `src/utils/`, `package.json`, `package-lock.json`, `vite.config.js`, `.env.example`, `.gitignore`, `README.md`, `CONTRIBUTING.md` |
| **2** | Member 2 | Website, login & design | `index.html`, `public/`, `vercel.json`, `src/index.css`, `src/main.jsx`, `src/App.jsx` (first version), `src/contexts/`, `src/components/ui/`, `src/components/landing/`, `src/components/Logo.jsx`, `FullPageLoader.jsx`, `SetupNotice.jsx`, `ProtectedRoute.jsx`, `src/pages/Landing.jsx`, `src/pages/NotFound.jsx`, `src/pages/auth/`, `src/layouts/AuthLayout.jsx` |
| **3** | Member 3 | Student module + dashboard frame | `src/pages/student/`, `src/pages/shared/Announcements.jsx`, `Notifications.jsx`, `Profile.jsx`, `src/layouts/DashboardLayout.jsx`, `src/layouts/navigation.js`, `src/components/NotificationBell.jsx`, `src/components/rooms/RoomCard.jsx`, `src/components/complaints/`, adds the student routes to `src/App.jsx` |
| **4** | Member 4 | Warden & admin module | `src/pages/warden/`, `src/pages/admin/`, the other `src/pages/shared/` pages (ManageApplications, ManageRooms, Residents, ManageComplaints, ComplaintDetail, MaintenanceStaff, Visitors), `src/components/charts/`, `src/components/HostelFilter.jsx`, `src/components/rooms/RoomForm.jsx`, adds the warden & admin routes to `src/App.jsx` |

What works after each upload: **1** → `npm run test:db` (85 tests) · **2** → home page and login run with `npm run dev` ·
**3** → students can log in and use every student page · **4** → the complete app.

### 🤝 Shared files – tell the group before changing
`package.json`, `package-lock.json`, `README.md`, `vite.config.js`, `CONTRIBUTING.md`, and `src/App.jsx` after all uploads are done.

> Need a change in someone else's file? Message that person – don't edit it yourself.
> Need a database change? Ask **Member 1** – only Member 1 changes Supabase.

---

## 2. After all 4 uploads: first improvement task for each person

| Member | Task 1 | Task 2 |
|---|---|---|
| 1 – Database | Add a test: a warden cannot vacate a room in another hostel | Add a new migration: index complaints by date (and fix the two old-style SRNs in SQL Editor) |
| 2 – Website & Login | Add a show / hide password (eye) button on Login and Register | Put the team's names in the footer |
| 3 – Student | Room Explorer: add a "Sort by most free beds" option | Student overview: show how many fees are **overdue** |
| 4 – Warden & Admin | Applications page: add an "Export CSV" button | Warden overview: show how many visitors are inside right now |

---

## 3. How the 4 uploads happen

**Upload 1 – Member 1** creates an empty GitHub repo, puts the Part 1 files in a new folder, commits them in
4 commits and pushes to `main`, then invites the team and protects `main` (details in Member 1's guide).

**Uploads 2, 3, 4 – each member, when it's their turn:**

```bash
git checkout main
git pull
git checkout -b memberN/add-your-part
```

Unzip your part, copy everything inside it into the `hostelhub` folder (choose **Replace** if Windows asks – only
`src/App.jsx` gets replaced), test with `npm run dev`, then commit in the small steps listed in your guide,
`git push -u origin memberN/add-your-part` and open a pull request. When Member 1 merges it, tell the next person
it's their turn.

---

## 4. One-time setup – every member

**Step 1.** Install **Git** (git-scm.com) and **Node.js LTS** (nodejs.org).

**Step 2.** Tell Git who you are – **use the same e-mail as your GitHub account**, otherwise your commits will
NOT count as your contributions:

```bash
git config --global user.name "Your Name"
git config --global user.email "the-email-on-your-github-account@example.com"
```

**Step 3.** Accept the invitation e-mail from GitHub (or open github.com/notifications).

**Step 4.** Download the project and run it:

```bash
git clone https://github.com/YOUR-USERNAME/hostelhub.git
cd hostelhub
copy .env.example .env        # Mac/Linux: cp .env.example .env
npm install
npm run dev                   # open http://localhost:5173
```

Demo logins: ask Member 1 for the password (it is never written in the repo).

---

## 5. Every time you work on something (the loop)

```bash
# 1. Start from the newest version of main
git checkout main
git pull

# 2. Make a branch for this task   (pattern: your-name/what-you-are-doing)
git checkout -b ravi/show-password-button

# 3. Change ONLY your own files, test with  npm run dev
#    (Member 1 also runs:  npm run test:db)

# 4. See what you changed, then save it as a commit
git status
git add src/pages/auth/Login.jsx src/pages/auth/Register.jsx
git commit -m "Login: add show/hide password button"

# 5. Get your teammates' latest work before sending yours
git pull origin main

# 6. Send your branch to GitHub
git push -u origin ravi/show-password-button
```

**Step 7.** Open GitHub → click **Compare & pull request** → write what you changed → **Create pull request** →
add **Member 1** as reviewer.

**Step 8.** Member 1 checks it → **Merge pull request** → **Delete branch**.
✅ Your commits are now on `main` and count on your GitHub profile.

**Step 9.** Next task → go back to step 1.

### Commit message style
Start with your area, then say what you did, in a few words:

| Member | Examples |
|---|---|
| 1 | `DB: add test for warden vacating another hostel` · `DB: index complaints by date` |
| 2 | `Login: add show/hide password button` · `Landing: add team names to footer` |
| 3 | `Student: sort rooms by free beds` · `Student: show overdue fee count` |
| 4 | `Admin: export applications as CSV` · `Warden: show visitors inside now` |

Small, frequent commits are better than one huge commit at the end.

---

## 6. Rules

- ❌ Never commit `.env`, `node_modules/` or `dist/` (the `.gitignore` already blocks them).
- ❌ Never put passwords or the Supabase **service_role / secret** key in any file.
- ❌ Don't push directly to `main` – always branch → pull request.
- ✅ Only edit files in your own area (section 1).
- ✅ Run `npm run dev` and check your pages work before pushing.
- ✅ Database changes: Member 1 adds a **new** file in `supabase/migrations/` (never edits old ones once
  they are applied) and runs it in Supabase.

---

## 7. Common problems

| Problem | Fix |
|---|---|
| `Permission denied` / `403` when pushing | You haven't accepted the GitHub invite yet. |
| `rejected … fetch first` | Someone pushed before you: run `git pull origin main`, then push again. |
| `CONFLICT (content)` after pulling | Open the file, look for `<<<<<<<` and `>>>>>>>`, keep the right lines, delete the markers, then `git add <file>` and `git commit`. Ask the file's owner if unsure. |
| My commits don't show on my GitHub profile | Your `user.email` doesn't match your GitHub e-mail (fix with section 4, step 2), **or** your pull request isn't merged into `main` yet. |
| I worked on `main` by mistake | Before committing: `git checkout -b your-name/task` – your changes move to the new branch. |
| `npm run dev` shows "Connect Supabase" | You skipped `copy .env.example .env`. |
