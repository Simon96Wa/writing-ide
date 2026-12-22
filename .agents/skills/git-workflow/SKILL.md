---
name: git-workflow
description: "Apply WritingIDE's Git workflow when creating or switching branches, classifying bug fixes and features, naming branches and commits, preparing pull requests, or coordinating agent implementations in Git. Use for terminal commands, Git conventions, and safe integration into main."
---

# Git workflow

## Project rules

- Treat `main` as the integrated development branch, not the live production version. Start normal implementation on a short-lived branch from current `origin/main`; reuse an existing task branch rather than creating duplicate branches.
- Use one branch for one issue or a coherent, explicitly selected group of closely related issues. Keep unrelated work separate. Do not introduce permanent `develop` or release branches by default.
- Keep one active working directory for sequential work. Use separate Git worktrees only when working on multiple branches simultaneously.
- Integrate changes through a pull request targeting `main`, with the required `checks` CI job successful and squash merge. Do not commit implementation on, push directly to, or force-push `main`. Do not bypass repository protection.
- Do not create a commit, publish a branch, open a pull request, merge, tag a release, or deploy unless that action is authorized by the user or the applicable agent workflow. An authorized implementation task may use a local feature branch; it is not authorization to publish or merge it.
- Read `AGENTS.md` and the selected issue before implementing. Follow the [local issue workflow](../to-issues/issue-workflow.md) for issue selection and status transitions; a Git merge does not automatically move an issue to `issues/done/`.

## Change classification

Use the same type vocabulary for branches, commits and squash pull-request titles. Choose the type by the primary intent of the change, not by the files touched.

| Type | Intent |
| --- | --- |
| `feat` | Add or extend user-visible functionality. |
| `fix` | Correct unintended or incorrect existing behavior. |
| `refactor` | Restructure existing code without changing its intended behavior. |
| `perf` | Improve measured or identifiable performance without adding functionality. |
| `test` | Add or improve tests without changing production behavior. |
| `docs` | Change documentation or explanatory material. |
| `ci` | Change CI workflows or automated quality gates. |
| `chore` | Maintain tooling, dependencies, configuration or development infrastructure not covered by another type. |

Use `fix`, not `bug` or `bugfix`, and `feat`, not `feature`, as the naming prefixes. Include necessary regression tests and related documentation in the same fix or feature; do not classify a bug fix as `test` just because tests also change.

## Branch naming

Use `<type>/<issue-number>-<short-slug>` for numbered local issues and `<type>/<short-slug>` when no issue exists. Keep an existing numeric ticket prefix intact, including leading zeroes. Use lowercase English words in kebab-case; avoid spaces, underscores, personal names, dates, and generic names such as `new-branch` or `changes`.

Examples (illustrative):

- `feat/303-list-saved-annotations`
- `fix/090-restore-suggestion-preview`
- `refactor/241-simplify-chat-runtime`
- `ci/node-version-alignment`
- `docs/git-workflow-skill`

Keep the local Markdown issue naming convention `issues/<number>-<slug>.md` unchanged. The issue's HITL/AFK designation governs implementation eligibility; it is independent of the Git change type. Never invent an issue number when none exists.

## Terminal workflow

Commands work in the VS Code terminal (PowerShell or Bash). Use the repository root and replace example branch names and file paths with the actual task's values.

### Start a task

Inspect the current branch and working state first:

```sh
git status --short --branch
git branch --show-current
git remote -v
```

Preserve existing uncommitted changes. If the branch or ownership of changes is unclear, stop and clarify; do not discard, automatically stash, or carry unrelated changes into a task. If the intended task branch exists, switch to it only when safe instead of recreating it.

From a clean local checkout, start a new branch:

```sh
git switch main
git fetch origin
git log --oneline origin/main..main
```

The last command should return no unexpected local commits. If it does, inspect and stop before creating a new task branch. Otherwise:

```sh
git pull --ff-only origin main
git switch -c feat/303-list-saved-annotations
git status --short --branch
```

Do not use a destructive reset to synchronize a divergent branch. If a task branch is already assigned, stay on it.

### Work with branches

```sh
git branch
git branch -a
git switch main
git switch feat/303-list-saved-annotations
git log -5 --oneline
git diff
git diff --staged
```

Switch branches only after preserving all relevant work. Remember that branch switching changes files in the same directory; it does not create another worktree. Leave worktree creation optional for parallel work.

### Review and commit

Stage only the files belonging to the task. Review the diff before and after staging:

```sh
git diff --check
git status --short
git add path/to/changed-file
git diff --cached --check
git diff --cached
git commit -m "fix(pdf): preserve saved annotations" -m "Refs: local issue 303"
```

Replace the placeholder file path with actual intended files. Never commit credentials, private user data, local environment files or generated dependencies/build artifacts. Do not stage unrelated changes.

For application changes, run the checks required by the task and repository workflow. WritingIDE's CI installs dependencies and runs lint, tests and build with Node.js 24. From the repository root, the corresponding local application checks are:

```sh
npm --prefix app run lint
npm --prefix app test
npm --prefix app run build
```

Run `npm ci` in `app/` when dependencies need installation. Include any additional required checks (Ralph also requires typecheck). For documentation-only changes, use proportionate checks locally; the configured CI still runs on the PR. Report failures and do not claim readiness when required checks fail.

## Commit and pull-request naming

Use Conventional Commits-style subjects:

```text
<type>(<optional-scope>): <short imperative description>
<type>: <short imperative description>
```

- Write in English, with a specific imperative verb and no trailing period. Keep subjects concise (aim for at most 72 characters). Use a meaningful stable scope such as `pdf`, `editor`, `chat`, `git` or `deployment`; omit it if the change is cross-cutting.
- Make each commit coherent and explain why in the body when the decision is not obvious. Avoid generic subjects such as `update`, `fix stuff`, and `final changes`.
- Reference a local issue in the commit body or PR description as `Refs: local issue 303`. Use a real GitHub issue reference such as `#123` only if that corresponding GitHub issue exists; avoid automatic closing keywords unless explicitly intended.

Examples:

```text
feat(editor): add keyboard navigation to suggestions
fix(pdf): preserve annotation text after saving
refactor(chat): remove redundant runtime adapter
test(pdf): cover consecutive annotation saves
ci: align Node.js version with production
docs(git): define branch and commit workflow
chore(deps): update TypeScript dependencies
```

Ralph exception: the current `.codex/agents/ralph.toml` explicitly requires the local commit subject `ralph: <issue filename without .md>` and forbids pushing, merging and deploying. Preserve this existing contract until Ralph's instructions are explicitly updated. Start Ralph on the intended topic branch, not on `main`. Use the normal typed subject for the final squash PR title; do not silently rewrite Ralph's existing commits or alter its issue-state workflow. Ensure Ralph's working directory contains no unrelated changes before invoking it, because its completion workflow stages all changes.

### Publish and integrate

Only when authorized and the coherent work package is ready, confirm the active branch and publish it:

```sh
git branch --show-current
git push -u origin feat/303-list-saved-annotations
```

Use the actual task branch, never `main`. A push publishes the branch; it does not merge it. Create a PR into `main` only when authorized. Include a typed title, the local issue reference(s), a short summary, and verification results. Wait for the required GitHub Actions `checks` status. Use squash merge after explicit approval and successful required checks. Keep release creation and Hetzner activation separate: merging does not deploy.

After a confirmed merge, return to a clean `main`:

```sh
git switch main
git pull --ff-only origin main
git fetch --prune origin
```

Delete a completed branch only after verifying that its PR was merged and no work remains to preserve. `git branch -d <branch>` may refuse after a squash merge because the original commits are not ancestors of main. Do not force-delete automatically; report the situation or obtain explicit approval to remove that verified branch.

## Safety and handoff

Do not force-push, rewrite published history, reset hard, clean untracked files, or delete worktrees/branches without explicit authorization. Do not attempt to work around failed branch protection or CI. If blocked by conflicts, a dirty checkout or permissions, report the exact issue instead of silently changing strategy.

At the end of an agent task, report the active branch, issue reference, verified checks, commit SHA if created, and whether a remote branch or PR was published. State any unresolved failures and whether user approval is needed. Leave release and deployment untouched unless specifically requested.
