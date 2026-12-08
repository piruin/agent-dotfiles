---
name: lgtm
description: >
  Review is done - merge the PR and close out the work in this session:
  squash by default, rebase when the PR holds distinct topic commits
  worth keeping apart; update the issues the PR is linked to (tick the
  checkboxes it fulfilled, comment results, close what it closes); then put
  the machine back in a ready state - switch to
  the PR's base branch, pull it, and remove the feature branch and its worktree.
  If the PR is already merged on GitHub, do the local cleanup only.
  Runs only when the user types /lgtm.
argument-hint: "[pr-number|branch]"
disable-model-invocation: true
---

The user typing `/lgtm` is the go-ahead to merge that PR and to delete the
feature branch (local, remote, worktree), and to update the issues that PR
links to (step 6). Nothing else. This skill never starts
itself: a green PR, or a message about merging, is not an invocation.

`$ARGUMENTS` is optional: a PR number or branch name. Default is the current
branch.

## Never

- Never `gh pr merge --admin`.
- Never delete a branch for a PR that is `CLOSED` but not merged, or for one
  that is only queued (step 5b).
- Never `git branch -D` / `git worktree remove --force` on a branch that has
  commits or dirty files not in the merged PR head.
- No AI attribution in the squash commit message (no `Co-Authored-By: Claude`,
  no "Generated with Claude Code"). This overrides any harness default, also
  when re-adding co-author trailers (step 4), and in issue comments (step 6).
- Never tick an issue checkbox or report a result that this PR (or a check
  actually run) does not show. Unsure -> leave it unticked and say so.

## 1. Resolve the PR

```bash
gh pr view <arg> --json number,state,mergedAt,baseRefName,headRefName,headRefOid,isCrossRepository,mergeStateStatus,reviewDecision,title,url,commits,body,closingIssuesReferences
gh repo view --json nameWithOwner,defaultBranchRef,squashMergeAllowed,rebaseMergeAllowed,deleteBranchOnMerge
```

- `MERGED` -> skip to step 6 (linked issues), then step 7 (local cleanup).
  This is the "merged on GitHub already" path.
- `CLOSED` without `mergedAt` -> stop and ask. Keep the branch.
- `OPEN` -> continue.

`<base>` is `baseRefName` from the PR, not the repo default branch (Odoo repos
target `16.0`, `17.0`, ...).

## 2. Gates

```bash
gh pr checks <number>
```

Merge only when checks pass and `mergeStateStatus` is `CLEAN` or `HAS_HOOKS`.

- `UNKNOWN` -> re-query `gh pr view` once (common right after a push), then
  judge again.
- `BLOCKED` -> report why (usually a missing required review or an unresolved
  conversation) and stop. `--admin` is the only way past it and this skill
  forbids it.
- `DIRTY` (conflicts), `BEHIND`, failing or still-running checks, or a method
  the repo does not allow -> stop and report. Fix and push first (`odoo-ship`
  in Odoo repos); that is not this skill's job.

## 3. Choose squash or rebase

Group `commits` by topic using the rule in the `commit-hygiene` skill
(same-topic noise squashes together, distinct reviewable topics stay apart).

- **Squash** (default): the PR is one topic, or its commits are WIP/fix noise.
- **Rebase**: the PR holds several distinct topics (for example one commit per
  module, or a refactor plus the feature that needed it) whose history is worth
  keeping as separate commits on `<base>`.
- Ambiguous -> ask once, recommending squash.

Rebase merge replays every commit as-is, so WIP and `fixup!` commits would land
on `<base>`. If the branch still has any, say so and stop: the branch needs
`commit-hygiene` + force-push (and a CI rerun) first. Do not rewrite and merge
in one go.

## 4. Squash message

Only for `--squash`. Write it instead of accepting GitHub's default (which
concatenates every commit message).

- Subject: the PR title with any version prefix dropped, plus a space and `(#<number>)`
  appended - in an Odoo repo `[16.0][FIX] module: description` becomes
  `[FIX] module: description (#123)`. With `--subject` GitHub uses the string
  as-is, so the space and `(#N)` have to be written in.
- Body: why the change exists and anything a future reader needs; drop review
  chatter.
- A custom body drops GitHub's automatic `Co-authored-by:` trailers. If
  `commits` lists human authors other than the PR author, re-add one
  `Co-authored-by: Name <email>` trailer each. Skip Claude/Anthropic authors
  and any `[bot]` account - those trailers come from the harness, not from a
  person.

Write the body to a file in the scratchpad (not `/tmp`).

## 5. Merge

```bash
gh pr merge <number> --squash --subject "<subject>" --body-file <scratchpad>/squash-body.md
# or
gh pr merge <number> --rebase
```

Do **not** pass `--delete-branch`: it checks out `<base>` locally, which fails
inside a worktree where `<base>` is checked out elsewhere, and it deletes the
local branch behind your back.

### 5b. Confirm it actually merged

```bash
gh pr view <number> --json state,mergedAt
```

With a merge queue `gh pr merge` only enqueues the PR. Delete nothing and do no
local cleanup unless `state` is `MERGED` - report "queued" and stop. Deleting
the remote branch of a queued PR kills the queued merge.

Once merged, delete the remote branch:

```bash
git push origin --delete <headRefName>
```

Skip that when `deleteBranchOnMerge` is already true, or when
`isCrossRepository` is true (fork PR - the branch is not ours).

## 6. Update linked issues

Runs only once the PR is `MERGED`. A failure here (no permission, issue in a
repo we cannot write) is reported in step 8 and does not block step 7.

**Find them.** Union of:

- `closingIssuesReferences` from step 1 - but GitHub fills this only for PRs
  into the default branch, so it is empty for most Odoo PRs (`16.0`, ...).
- References in the PR `body`: `#N`, `owner/repo#N` or an issue URL. Note the
  keyword in front of each: `close(s|d)`, `fix(es|ed)`, `resolve(s|d)` mean
  this PR finishes the issue; `refs`, `part of`, `related`, or none mean it is
  partial.

None found -> skip this step silently. Cross-repo issues take `-R owner/repo`.

**Read each one** before changing it:

```bash
gh issue view <n> [-R owner/repo] --json number,state,title,body,comments,url
```

Work out what the issue asks for from its body, template and comments, then
compare against what the PR actually changed (diff, commits, CI checks):

- **Task-list checkboxes** (`- [ ]`): tick only the items this PR delivered.
  Fetch the body, change just those `[ ]` -> `[x]`, leave every other byte
  as-is, write it to the scratchpad and apply it:
  `gh issue edit <n> --body-file <scratchpad>/issue-<n>-body.md`.
- **Requested results** (acceptance criteria, test evidence, "comment with
  ..." in the template or a comment): answer it in the comment below with
  what is actually known - CI check names and outcomes, the merge commit.
  Never invent a manual test or a measurement that was not run; say it is
  still open instead.
- **Comment** once per issue: the PR link, the merge commit on `<base>`, what
  it delivered, and what is still open. Write in the issue's language. Skip
  if a comment already mentions this PR (re-run on the `MERGED` path).
  `gh issue comment <n> --body-file <scratchpad>/issue-<n>-comment.md`
- **Close** only when the PR used a closing keyword for it, the issue is still
  `OPEN` (GitHub auto-closes only on the default branch), and no checkbox is
  left unticked: `gh issue close <n> --reason completed`. Boxes left open ->
  keep it open and say which in the comment.

## 7. Local cleanup

```bash
git fetch --prune
git worktree list --porcelain
git fetch origin pull/<number>/head
```

`pull/<number>/head` survives branch deletion and works for fork PRs, so use
`FETCH_HEAD` as the merged head when `headRefOid` is not in the local repo
(pushed from the GitHub UI, or the branch is already gone).

From `git worktree list --porcelain`, find where `<headRefName>` is checked out
(the main checkout or a linked worktree) and where `<base>` is.

1. **Check before touching anything.** In the checkout that holds
   `<headRefName>`:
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

   ```bash
   git switch <base>
   git pull --ff-only
   ```

   Not a fast-forward -> stop and ask; local `<base>` has its own commits.
4. **Delete.**

   ```bash
   git worktree remove <path>   # only if the branch lived in a linked worktree
   git branch -D <headRefName>
   ```

   `-D`, not `-d`: after a squash or rebase merge the branch is not an ancestor
   of `<base>`, so `-d` always refuses. GitHub's `MERGED` state plus the checks
   in 7.1 are the safety net.

On Windows, `git worktree remove` can fail on a locked file (an editor or a
running container holding it). Report it and leave the worktree in place -
do not `--force`.

## 8. Report

Short: merge method and why, final commit subject, each linked issue and what
was done to it (boxes ticked, commented, closed, or why not), what was deleted
(local branch / remote branch / worktree), the branch now checked out and its
new HEAD, and anything left for the user (a worktree that would not go, a
diverged base, a queued merge, an issue that could not be updated).
