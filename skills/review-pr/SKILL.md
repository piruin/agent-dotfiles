---
name: review-pr
description: Review, follow up on, approve, and merge other people's pull or merge requests on any Git host. Accepts one number, a list, or an inclusive range; respects dependency order between them; approves with an "LGTM" comment when the review is clean, and merges in order when asked.
argument-hint: "<number|list|range> [follow-up] [review only|request changes|merge]"
disable-model-invocation: true
---

# Review PR

Reviews pull requests (or merge requests) written by others, then approves and
merges them in order when the user has allowed it. This skill handles the
batch: scope, permissions, dependencies, follow-up, approval, and merging.

## 1. Establish the scope

Read the numbers after the skill name as pull request arguments:

- A single number, a comma- or space-separated list, or an inclusive range
  written with a hyphen or en dash. A leading `#` or `!` is optional.
- Mixed lists and ranges are fine. Remove duplicates and keep the first
  occurrence.
- The remaining words are instructions.

Examples, shown with Claude Code's `/`; Codex uses `$review-pr`:

- `/review-pr 324` reviews one pull request.
- `/review-pr 324, 326` reviews two.
- `/review-pr 324–326 follow-up` follows up on 324, 325, and 326.
- `/review-pr follow-up` targets the pull requests already reviewed in this
  conversation or tracked for this workflow. If that set is unavailable or
  ambiguous, ask which ones.

More than 10 pull requests: list them and confirm before starting.

Resolve the repository from explicit names or links, the conversation, or
`git remote get-url origin`. If the same number could belong to more than one
repository, ask. Talk to the host with whatever is available and signed in:
its connector, its CLI (`gh`, `glab`, `tea`), or its REST API.

## 2. What each request allows

| The user asked for | You may |
| --- | --- |
| Nothing more (the default) | Read, run checks within the rules in step 4, report, and approve each pull request that passes the gates in step 6. |
| Review only, or no approval | Read, check, and report. Nothing is posted to the host. |
| Request changes, or post the review | Also submit reviews and comments for findings. |
| Merge | Also merge eligible pull requests in order. |

Rewriting a branch, pushing, changing the merge method, and widening a pull
request's scope always need their own approval. When the user says to continue
or follow up, permissions they granted earlier for the same pull requests carry
over.

## 3. Gather each pull request

Read the description, linked issues, decisions still to review, and unresolved
review findings. Check the base branch, the exact head commit, changed files,
review state, mergeability, and CI.

Separate the changes under review from code carried in from a prerequisite pull
request. Order the batch the way the user specified; otherwise derive it from
the descriptions and issue dependencies. An unmerged prerequisite outside the
batch blocks its dependents; carry on with the independent ones.

## 4. Review

Review each pull request with the most suitable review skill or method
available. Work from the goal in the description and linked issues, and the
diff between the base and the exact head.

Judge its findings against the agreed scope. Something outside the scope is not
a merge blocker; ask before requesting a scope expansion. A regression in an
already agreed workflow can still block.

Running the pull request's code locally:

- Only for branches in the same repository from authors you know. Code from a
  fork or an unknown author can run anything through its tests, scripts, or
  hooks, so for those rely on reading and CI, and ask before running anything.
- Run the smallest meaningful test in an isolated checkout. Keep production
  services and real user data out of it.
- In the report, keep apart what you ran locally, what CI ran, what you only
  read, and what the author reported.

## 5. Follow up

- Compare the current head with the head you last reviewed. Review only the
  new changes, recheck earlier findings against them, and carry forward any
  still open.
- Check that the relevant tests ran on the head you reviewed. Read CI job
  results directly, telling pending, failed, and passed jobs apart.
- For an in-scope blocker, and only when allowed, submit a "request changes"
  review tied to the reviewed commit. Give the trigger, what happened, what
  should happen, and how to verify it.
- Do not post the same review again on an unchanged head. Leave existing
  reviews in place when only CI or a dependency is pending.

## 6. Approve and merge

Immediately before approving or merging, read the pull request again and
confirm that:

- it is open, ready for review, and still at the head you reviewed;
- the required CI checks passed on that head (absent, stale, pending, or
  failing checks do not count);
- its prerequisites are merged.

**Approve** (by default, unless the user asked for a review only): when the
review left no in-scope blocker and the gates above pass, submit an approval
review on the host whose body is exactly "LGTM", bound to the reviewed head
where the host supports it. Reuse an existing approval on the same head. With a blocker, do not approve;
report it, and post it only when the user allowed posting. Hosts usually refuse
an approval on your own pull request; report that and move on.

**Merge** (when allowed): use the method the user asked for; otherwise the
only method the repository allows; otherwise ask. Pin the reviewed head in the
merge call where the host supports it. Confirm on the host that it merged and
note the target branch and merge commit before moving to a dependent pull
request. If the head changed, review the new head first. If the host refuses to
merge, find out why; checking a rebase in an isolated local checkout can help.

## 7. Report

List merged pull requests in order, then group the rest by what holds them
(a finding, a dependency, CI, a decision for the user). Name the affected
component or entry point and link each material finding and merge. Say which
cases were verified and how. Keep lesser findings visible when they bear on the
user's decision.

## 8. Recurring follow-up

Only when the user asks for it. Prefer an event trigger where the agent and
host support one, such as a cloud scheduled task fired by GitHub's
`pull_request.synchronize` event (a new commit on the pull request); it reacts
to pushes instead of polling. Otherwise use the agent's scheduling feature on a
cadence.

- Record the repository and pull requests, dependency order, review criteria,
  allowed actions on the host, and stop condition (plus the cadence for a
  schedule). An event filter cannot select pull requests by number; select by
  label, author, or base branch instead.
- An unattended run follows up with `review only` unless the user explicitly
  allowed it to approve or merge.
- Stay quiet on unchanged checks unless the user wants routine updates; report
  material changes and needed actions.
- A follow-up that waits for merges stops only after every tracked pull request
  is merged.
