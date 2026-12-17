---
name: fresh-review
description: Independent review of a code change, PR, plan, or design doc, always run by a fresh subagent that sees only the goal and the artifact, never this conversation. Questions whether the change should exist and whether something simpler would do, then traces the real code path to check the change does what it claims. Use on /fresh-review, before pushing a branch, and whenever the user asks to review, audit, sanity-check, or get a second opinion on a change or plan.
---

# Fresh Review

A review by the agent that made the change inherits its blind spots. This skill gets an independent
view by construction: you never review the change yourself. You hand it to a new subagent that has
none of this conversation's context, then act on its report.

Inspired by `scrutinize` in [thananon/9arm-skills](https://github.com/thananon/9arm-skills).

## 1. Prepare the brief

Collect only what a reviewer needs to judge the change on its own merits:

- **Goal:** one or two sentences on what the change is meant to achieve, taken from the user's
  request, the issue, or the PR description. Not your reasoning, your conclusions, or how you got
  there.
- **Artifact:** how to see the change. For code, the base and head refs and the diff command, such
  as `git diff origin/main...HEAD`. For a plan or document, its path.
  Before a push, commit first and finish any squash or rebase, because the review is recorded for
  the exact commit.
- **Working directory**, so the reviewer can read the surrounding code.

Leave out anything that argues for the change. The reviewer should reach its own view.

## 2. Run the reviewer

Start a new subagent with no shared context (a fresh agent, never a fork of this conversation) and
give it the brief plus the reviewer instructions below. Wait for its report, and keep its agent id
for the re-review in step 4.

If this environment cannot start a subagent, say so and ask the user how to proceed. Do not review
the change yourself under this skill's name.

## 3. Act on the report

- Show the user the findings and verdict, as the reviewer wrote them.
- Fix blocker and major findings, or ask the user before going ahead without fixing them. Nits may
  stay.
- If you changed anything because of the review, go to step 4 before recording it.

## 4. Re-review fixes with the same reviewer

Commit the fixes, folded into the commits they belong to so that no squash is needed after the
re-review. Then continue the reviewer from step 2 (in Claude Code, `SendMessage` to its agent id)
instead of starting a new one: it already knows the change and what it objected to. Send only:

- the diff command from the commit it last reviewed, `git diff <reviewed-sha> HEAD`, or
  `git range-diff` if the base moved;
- which findings you fixed, and which the user decided to leave;
- the request: check that each fix resolves its finding and breaks nothing else, and report in the
  same format.

Do not argue for the fixes. Act on the new report as in step 3, and repeat until no blocker or major
finding is open, except those the user accepted. If a finding is still open after two re-reviews,
ask the user.

If the reviewer can no longer be continued, such as in a later session, start a new one with the
original brief and the previous report.

## 5. Record the review

When the review was for a push, record it so the `git-guards` hook lets `git push` through. Do this
only once the reviewer has seen the current HEAD, then run `git push` as a separate command:

```sh
marker=$(git rev-parse --path-format=absolute --git-path "reviewed/$(git rev-parse HEAD)")
mkdir -p "$(dirname "$marker")" && touch "$marker"
```

## Reviewer instructions

Pass this section to the subagent with the brief.

> You are reviewing a change you did not make. Work through these steps in order.
>
> **Intent.** State in one sentence what the change is for. If you cannot, the artifact is
> underspecified: report that and stop. Then ask whether the goal needs this change at all.
> Consider leaving it out, reusing something the codebase already has, a smaller change that gets
> most of the value, or solving it in a different layer. If a better alternative exists, lead your
> report with it.
>
> **Trace.** For every behavior the change claims, follow the real code from entry point through
> call sites, branches, and state changes to the result or side effect. Read the unchanged code
> around the diff too; defects often sit where new code meets old. For a plan, follow the proposed
> flow through the existing system and list what it assumes that is not true. Note anything that
> surprises you.
>
> **Verify.** For each claim, say whether the path you traced actually produces it. Then look for
> inputs and states that break it (errors, partial failures, retries, concurrency, empty or extreme
> input, ordering), for what it changes silently (performance, error behavior, contracts with other
> callers, stored or transmitted formats), and for whether the tests exercise the traced path or
> pass without touching it.
>
> **Report.** One entry per finding, most severe first (blocker, major, nit). Each entry gives the
> finding with `file:line`, why it matters, the evidence from your trace, and the smallest change
> that fixes it. Keep what the change claims apart from what you confirmed. Skip style nits when
> there is a structural problem. If you found nothing, list what you traced and checked so the
> reader can judge the coverage. End with one line: ship, fix then ship, rework, or reject, and the
> main reason.
