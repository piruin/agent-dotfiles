---
name: lgtm
description: Review is done - merge your own pull or merge request (squash by default, rebase for distinct topics), tidy up its linked issues, then switch to the base branch, pull it, and remove the feature branch and worktree. If it is already merged, clean up only. Works with any Git host. For other people's pull requests, use rubber-stamp.
argument-hint: "[pr-number|branch] [bypass]"
disable-model-invocation: true
---

# LGTM

The user typing `/lgtm` is the go-ahead to merge that pull request, delete its
feature branch (local, remote, worktree), and tidy up its linked issues.
Nothing else. `$ARGUMENTS` is an optional pull request number or branch
(default: the current branch), optionally followed by `bypass`.

Talk to the host found from `git remote get-url origin` with whatever is
installed and signed in: `gh`, `glab`, `tea`, or its REST API. Check its help
for exact flags. If none works, stop and say so. "Pull request" also means a
merge request.

## Never

- Use an admin or bypass option to merge past protection, reviews, or checks,
  unless the user passed `bypass` (step 2).
- Delete a branch whose pull request is closed unmerged or only queued.
- `git branch -D` or `git worktree remove --force` a branch with commits or
  dirty files not in the merged head.
- Tick a checkbox or report a result the pull request or a check actually run
  does not show. Unsure: leave it and say so.

## 1. Resolve the pull request

Read its state, base and head branches, head commit, whether the head is from a
fork, mergeability, review decision, commits and their authors, description,
and linked issues; also the allowed merge methods and whether the host deletes
head branches on merge. `<base>` is the pull request's base, not necessarily
the default branch.

- Already merged: go to step 4.
- Closed unmerged: stop and ask; keep the branch.

## 2. Gates

Merge only when required checks pass and the host reports it mergeable. If the
status is still being computed, read it once more. Otherwise, for a missing
review, conflicts, a stale branch, failing or running checks, or a disallowed
merge method, report why and stop; fixing and pushing is not this skill's job.

With `bypass`, merge past a missing review, a stale branch, or failing or
running checks with the host's admin or bypass option, and name each skipped
gate in the report. Conflicts and a disallowed merge method still stop it.

## 3. Merge

**Method.** Group the commits by topic as `commit-hygiene` does. Squash by
default; rebase when several distinct topics deserve separate commits on
`<base>`; ask once if unclear, recommending squash. A rebase keeps WIP and
`fixup!` commits, so if any remain, stop: the branch needs `commit-hygiene`, a
force-push, and CI first.

**Squash message.** Write a new message instead of the host's concatenated
default. It must reference the pull request (`#123`, or `!123` on GitLab) and
each linked issue with the keyword the description used (`Closes #45`,
`Refs #46`; `Refs` where it used none; `owner/repo#45` for an issue in another
repository). Everything else, including where these go and any trailers, follows
the repository's commit convention and the local rules for commit messages.
Unless those say otherwise, keep credit for each human co-author of the pull
request's commits. Pass it from a file in the scratchpad.

**Merge** with the chosen method, without the host tool's delete-branch option:
some tools also switch the local checkout, which fails inside a worktree.

**Confirm.** Read the state again. With a merge queue or auto-merge the call only
schedules it: report "queued" and stop, because deleting the head branch would
cancel it. Once merged, `git push origin --delete <head-branch>`, unless the
host already did or the head is from a fork.

## 4. Tidy up linked issues

Linked issues are those the host links plus those the description references.
`close`, `fix`, or `resolve` means this pull request finishes the issue; any
other reference means it is partial. Failures here go in the report and do not
block step 5.

- **Checkboxes:** tick the items this pull request delivered, open issue or
  closed, changing only those `[ ]` to `[x]`. Update the body from a scratchpad
  file.
- **Closing reference left open** (hosts often close only on the default
  branch): close it if no checkbox is left; otherwise comment once with what was
  delivered and what remains.
- **Partial reference:** close it only when the issue is complete across all
  merged pull requests that reference it and none is still open; comment once
  listing them. Otherwise leave it open and say why in the report.

## 5. Local cleanup

Run `git fetch --prune` and find from `git worktree list --porcelain` where
`<head-branch>` and `<base>` are checked out. If the merged head is not local,
fetch the host's pull request ref (`pull/<n>/head`, `merge-requests/<n>/head`)
and use `FETCH_HEAD`.

1. In the checkout holding `<head-branch>`, require an empty
   `git status --porcelain` and
   `git merge-base --is-ancestor <local-tip> <merged-head>`. Otherwise stop,
   say what is unmerged, and delete nothing.
2. Leave that worktree if you are inside it (use the app's worktree tools if
   it created it).
3. Update `<base>`: `git switch <base>` and `git pull --ff-only`, or pull in the
   worktree that already has it. Not a fast-forward: stop and ask.
4. `git worktree remove <path>` if it was a linked worktree, then
   `git branch -D <head-branch>`. A squash or rebase merge leaves the branch
   unmerged by ancestry, so `-d` would refuse; the check in item 1 is the safety net. If
   Windows reports a locked file, leave the worktree and report it.

## 6. Report

The merge method and why, the final commit subject, what was done to each
linked issue, what was deleted, the branch now checked out and its HEAD, and
anything left for the user.
