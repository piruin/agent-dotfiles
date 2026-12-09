---
name: lgtm
description: >
  Review is done - merge the pull request (or merge request) and close out the
  work in this session: squash by default, rebase when it holds distinct topic
  commits worth keeping apart; tidy up the issues it is linked to (tick the
  checkboxes it fulfilled, close what the host left open); then put
  the machine back in a ready state - switch to the base branch, pull it, and
  remove the feature branch and its worktree. If it is already merged, do the
  local cleanup only. Works with any Git host through its CLI or API.
  For reviewing or merging other people's pull requests, use rubber-stamp.
  Runs only when the user types /lgtm.
argument-hint: "[pr-number|branch]"
disable-model-invocation: true
---

# LGTM

The user typing `/lgtm` is the go-ahead to merge that pull request, to delete
its feature branch (local, remote, worktree), and to tidy up the issues it links
to (step 6). Nothing else. This skill never starts itself: a green pull
request, or a message about merging, is not an invocation.

`$ARGUMENTS` is optional: a pull request number or branch name. Default is the
current branch.

## Talking to the host

The steps below say *what* to read or change on the Git host, not which tool to
use. Find the host from `git remote get-url origin` and use the matching
tool that is installed and signed in: `gh` for GitHub, `glab` for GitLab, `tea`
for Gitea or Forgejo, or the host's REST API. Check its help for the exact
flags instead of guessing. If no tool is available or signed in, stop and say
so; do not merge through the web UI on the user's behalf.

"Pull request" below also means a GitLab merge request or the host's
equivalent.

## Never

- Never use an admin or bypass option to merge past branch protection, a
  required review, or failing checks.
- Never delete a branch for a pull request that is closed without being
  merged, or for one that is only queued (step 5b).
- Never `git branch -D` / `git worktree remove --force` on a branch that has
  commits or dirty files not in the merged head.
- No AI attribution in the squash commit message (no `Co-Authored-By: Claude`,
  no "Generated with Claude Code"). This overrides any harness default, also
  when re-adding co-author trailers (step 4), and in issue comments (step 6).
- Never tick an issue checkbox or report a result that this pull request (or a
  check actually run) does not show. Unsure -> leave it unticked and say so.

## 1. Resolve the pull request

Read from the host: number, state, whether and when it was merged, base
branch, head branch, head commit, whether the head comes from a fork, merge
status (mergeable, conflicts, blocked), review decision, title, URL, commits
with their authors, description, and any issues the host already links as
closed by it. Also read the repository settings that matter here: allowed
merge methods and whether the host deletes the head branch on merge.

- Merged -> skip to step 6 (linked issues), then step 7 (local cleanup).
- Closed without being merged -> stop and ask. Keep the branch.
- Open -> continue.

`<base>` is the pull request's base branch, not necessarily the repository's
default branch.

## 2. Gates

Merge only when required checks pass and the host reports the pull request as
mergeable.

- Status still being computed (common right after a push) -> read it once more,
  then judge again.
- Blocked by a missing required review or an unresolved discussion -> report
  why and stop.
- Conflicts, behind `<base>` where the host requires it to be current, failing
  or still-running checks, or a merge method the repository does not allow ->
  stop and report. Fixing and pushing is not this skill's job.

## 3. Choose squash or rebase

Group the commits by topic using the rule in the `commit-hygiene` skill
(same-topic noise squashes together, distinct reviewable topics stay apart).

- **Squash** (default): one topic, or the commits are WIP and fix noise.
- **Rebase**: several distinct topics (for example a refactor plus the feature
  that needed it) whose history is worth keeping as separate commits on
  `<base>`.
- Ambiguous -> ask once, recommending squash.

A rebase merge replays every commit as-is, so WIP and `fixup!` commits would
land on `<base>`. If the branch still has any, say so and stop: it needs
`commit-hygiene`, a force-push and a CI rerun first. Do not rewrite and merge
in one go.

## 4. Squash message

Only for a squash merge. Write the message yourself, in the repository's commit
convention, instead of accepting the host's default, which usually concatenates
every commit message. Drop review chatter. Unless the convention says
otherwise:

- End the subject with the pull request reference in the host's syntax, such
  as `(#123)` on GitHub or `(!123)` on GitLab, so `git log` leads back to the
  review.
- End the body with the linked issues (find them as step 6 describes), each
  with the keyword the pull request description used for it, such as
  `Closes #45` or `Refs #46`.

A custom message drops the `Co-authored-by:` trailers the host would add. If
the commits have human authors other than the pull request author, keep one
trailer for each. Skip Claude/Anthropic authors and bot accounts.

Write the message to a file in the scratchpad (not `/tmp`) and pass it from
there.

## 5. Merge

Merge with the chosen method and the message file. Do not ask the host tool to
delete the branch as part of the merge: some tools (`gh pr merge
--delete-branch`, for example) also switch the local checkout to `<base>`,
which fails inside a worktree and removes the local branch behind your back.
Branch deletion happens in step 5b and step 7.

### 5b. Confirm it actually merged

Read the pull request state again. With a merge queue or "merge when checks
pass", the merge call only schedules the merge. Delete nothing and do no local
cleanup unless the state is merged - report "queued" and stop. Deleting the
head branch of a queued pull request cancels the merge.

Once merged, delete the remote branch:

```sh
git push origin --delete <head-branch>
```

Skip that when the host already deletes head branches on merge, or when the
head comes from a fork (the branch is not ours).

## 6. Tidy up linked issues

Runs only once the pull request is merged. A failure here (no permission, an
issue in a repository we cannot write) is reported in step 8 and does not block
step 7.

**Find them.** Union of:

- Issues the host links as closed by the pull request.
- References in the description: `#N`, `owner/repo#N`, or an issue URL. Note
  the keyword in front of each: `close(s|d)`, `fix(es|ed)`, `resolve(s|d)` mean
  this pull request finishes the issue; `refs`, `part of`, `related`, or none
  mean it is partial.

None found -> skip this step silently.

The host often closes issues with a closing keyword by itself. This step only
tidies up what it leaves behind. For each issue:

- **Checkboxes** (`- [ ]`): tick the items this pull request delivered, whether
  the issue is open or already closed. Change just those `[ ]` -> `[x]` and
  leave every other byte as-is; write the new body to the scratchpad and update
  the issue from that file.
- **Still open with a closing keyword** (hosts often auto-close only for the
  default branch): close it when no checkbox is left unticked. Otherwise leave
  it open and comment once with what this pull request delivered and which
  items are left.
- **Partial reference:** the work may be split across several pull requests,
  none of which knew it would be the last. Check whether the issue is now
  complete: every checkbox ticked, or, without checkboxes, everything the
  issue asks for delivered by this and other merged pull requests that
  reference it, with no linked pull request still open. Complete -> close it
  and comment once listing the pull requests that delivered it. Not complete,
  or unsure -> leave it open and say why in the report. Comment otherwise only
  if the issue asks for results, and report only what the pull requests and
  their checks show.

## 7. Local cleanup

```sh
git fetch --prune
git worktree list --porcelain
```

If the merged head commit is not in the local repository (pushed from the web,
or the branch is already gone), fetch it from the host's pull request ref, such
as `pull/<number>/head` on GitHub or `merge-requests/<number>/head` on GitLab,
and use `FETCH_HEAD` as the merged head.

From `git worktree list --porcelain`, find where `<head-branch>` is checked out
(the main checkout or a linked worktree) and where `<base>` is.

1. **Check before touching anything.** In the checkout that holds
   `<head-branch>`:
   - `git status --porcelain` is empty (untracked files included), and
   - the local branch tip is the merged head or an ancestor of it:
     `git merge-base --is-ancestor <local-tip> <merged-head>`.

   Otherwise stop, say what is uncommitted or unmerged, and delete nothing.
2. **Leave the worktree being removed.** If the current directory is inside it,
   move to the main checkout first (or use the app's `ExitWorktree` / worktree
   tools if the app created it). A worktree cannot be removed from inside
   itself.
3. **Get `<base>` current.** If `<base>` is already checked out in another
   worktree, `git switch <base>` fails there ("already checked out at") - pull
   in that worktree instead. Otherwise, in the main checkout:

   ```sh
   git switch <base>
   git pull --ff-only
   ```

   Not a fast-forward -> stop and ask; local `<base>` has its own commits.
4. **Delete.**

   ```sh
   git worktree remove <path>   # only if the branch lived in a linked worktree
   git branch -D <head-branch>
   ```

   `-D`, not `-d`: after a squash or rebase merge the branch is not an ancestor
   of `<base>`, so `-d` always refuses. The host's merged state plus the checks
   in 7.1 are the safety net.

On Windows, `git worktree remove` can fail on a locked file (an editor or a
running container holding it). Report it and leave the worktree in place - do
not `--force`.

## 8. Report

Short: merge method and why, final commit subject, each linked issue and what
was done to it (boxes ticked, commented, closed, or why not), what was deleted
(local branch / remote branch / worktree), the branch now checked out and its
new HEAD, and anything left for the user (a worktree that would not go, a
diverged base, a queued merge, an issue that could not be updated).
