---
name: commit-hygiene
description: Use before pushing any git branch, or when the user asks to "clean up commits", "squash commits", "tidy history before push", or "prepare commits for review". Consolidates same-topic commits while keeping distinct reviewable topics separate. This is about commit *structure/count*, not message formatting. Always check this skill before running `git push` on a feature branch with more than one commit, even if the user didn't explicitly mention hygiene or squashing.
---

# Commit Hygiene (Pre-Push)

Scope note: this skill only covers consolidating/structuring commits before push. It does not cover commit message format, tags, scopes, trailers, or attribution — those follow whatever convention the specific repo uses.

## Why

Pushed history is what reviewers actually read. A branch with "wip", "fix typo", "address comments" commits hides the real shape of the change. The rule isn't "always squash to one commit" — it's "squash same-topic noise, keep distinct topics separate" so each commit is independently reviewable.

## Workflow

1. **Inspect history before pushing**: `git log --oneline <base>..HEAD` (base is usually `main`).
2. **Group commits by topic.** A "topic" = one reviewable unit of change (one file/area, one concern). If two commits touch the same topic — e.g. a feature commit followed by a typo fix on that same feature — they belong together.
3. **Consolidate same-topic commits** with interactive rebase (`git rebase -i <base>`), using `squash` or `fixup`. Keep commits that represent genuinely distinct topics separate — don't force everything into one commit just to minimize count.
4. Re-check `git log --oneline <base>..HEAD` after rebase: each commit should read as a clean, independent, reviewable unit before push. (Leave subject wording/format as-is unless the user separately asks for message cleanup.)

## Notes

- Never force-push to `main`/`master`. After rebasing a branch already pushed upstream, use `git push --force-with-lease` first (it fails safely if the remote moved since your last fetch). Only fall back to plain `--force` after asking the user's permission.
- Never use `git rebase -i` non-interactively or bypass it with scripted commands that skip user review of the resulting plan — show the resulting `git log` to the user, don't just push silently.
- If the branch has only one commit per topic already, there's nothing to consolidate — say so rather than inventing busywork.
