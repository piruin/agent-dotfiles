---
name: pair-programming
description: Pair with the other coding agent - Claude Code pairs with Codex and Codex with Claude Code. You keep writing the code; the partner is a read-only navigator in the same worktree. By default it checks your plan, follows each step through check-ins, asks questions, looks for edge cases, and reviews every change before you commit it, fixes after review or CI included, in one session that keeps its context for the whole task. Only when the user asks - /pair-programming, /pair-programming <task or instruction>, or /pair-programming close.
argument-hint: "[task or instruction] | close"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/scripts/pair.mjs" *) PowerShell(node "${CLAUDE_SKILL_DIR}/scripts/pair.mjs" *)
---

# Pair programming

You are the driver: you write the code. The partner is the other agent, a
navigator that reads this worktree but never changes it:

- In Claude Code, the partner is `codex`.
- In Codex, the partner is `claude`.

`$ARGUMENTS` decides what to do:

- Empty: run the [default round](#default-round) for the task at hand. If
  the conversation has no task yet, ask the user what it is.
- `close`: [close](#close) the partner's session.
- Anything else: the user's instruction to you, the driver, such as
  "analyze issue 118 and plan the fix" or "fix the failing CI check". Carry it out
  yourself and bring in the partner where the default round does: the plan,
  each step, and every change before it is committed. Forward it to the
  partner as it is only when it is addressed to the partner, such as "ask
  the partner whether X" or "have the partner check my plan". Keep the
  session open until the task is done.

Talk to the partner only through `scripts/pair.mjs` in this skill's directory
(in Claude Code: `${CLAUDE_SKILL_DIR}/scripts/pair.mjs`). Call it with
`node` and the script's quoted absolute path, nothing else on the command
line, so the allowlist matches.

## Worktree

The partner works in a worktree, never the main checkout. The user invoking
this skill is the go-ahead to move the task into a worktree, so do not ask.
Before the first message:

1. Run:

   ```text
   node "<skill-dir>/scripts/pair.mjs" worktree "<topic>"
   ```

   Already in a worktree, it prints that worktree's path and changes
   nothing. In the main checkout, it creates a worktree on a new branch under
   the repository's `.worktrees/` folder, which git ignores, then moves any
   uncommitted changes, untracked and staged ones included, into it. It
   prints the worktree's path, its branch and what moved. If moving fails,
   the changes stay in the stash and the error says so. Run it again with
   the same topic and it prints the same worktree; it refuses if the main
   checkout has new changes by then, so use a new topic for those.
2. If it created one, tell the user the worktree's path, its branch and what
   moved. The work now lives on that branch, not on the main checkout's
   branch, so the user merges or pushes that branch when the task is done.
   Ignored files, such as `.env`, stay in the main checkout.
3. Do all further work in the worktree: edit files by their absolute path
   inside it, run git as `git -C <worktree>`, and give other commands the
   worktree as their working directory where your tool allows it. You may
   stay in the main checkout yourself; changing your session's directory
   would need the user's approval. From the main checkout the script finds
   the worktree by its topic, so pass the same topic on every call.

The worktree sits inside the repository because Codex's sandbox allows
writes only under the folder Codex started in. If Codex started in a
subfolder of the repository, it cannot write to the worktree: tell the user
to start Codex from the repository root.

The script runs outside Codex's sandbox, so it refuses repositories it
cannot trust: a submodule, a checkout nested inside another repository, and
a repository whose own config names a filter, diff, textconv, merge or
signature program (for example `git lfs install --local`). Tell the user why if it refuses.

## Default round

The partner only runs when you send it a message, so it cannot watch you
type. It follows the work through check-ins instead: one per step of the
plan.

1. **Plan.** Work out the plan for the task, split into steps, and send it to
   the partner to check. Revise the plan with what you agree with.
2. **Implement step by step.** After each step that changes behavior, check
   in before starting the next: say which step is done, list the files it
   changed, say what comes next, and ask the partner to review the step. Act on what you agree with
   before moving on. A step that only moves or renames code needs no
   check-in.
3. **Review.** Before committing, ask the partner to review the uncommitted
   change against the plan. Fix what you agree with.
4. **Review every later change.** Keep the session open after the first
   review. Before you commit or push any later change to the task, ask the
   partner to review it: fixes after another review (such as fresh-review or
   reviewer comments), CI fixes, and changes the user asks for. Say what
   prompted the change, such as the finding or the failing check, and point
   at what changed since the partner's last review: the files, or the commit
   range if it is already committed. A change that only edits wording, with
   no change in behavior, needs no review. Only a session where the user ran
   this skill follows these steps; for fixes made in a later session, the
   user runs `/pair-programming <instruction>` there and names the task's
   topic or branch, such as "fix the review comments on pair/issue-118".
   Pass that same topic to the script, which resumes the partner's session;
   a new topic would create a new worktree instead. If the instruction names
   neither, ask the user which task it is.
5. **Close** the partner's session when the [task is done](#close).

## Send a message

1. Write the message as UTF-8 to a new file in your temp or scratch
   directory, or in the main checkout's `.worktrees/` folder if your sandbox
   allows nothing else; never inside the worktree, where the partner would
   see it as part of the change. Use
   your file-writing tool; in Windows PowerShell 5.1 never use `Set-Content`
   without `-Encoding utf8`, which turns non-ASCII text into `?`. Say what
   you want (check a plan, review uncommitted changes, answer a question) and
   the goal behind it. The partner sees the same worktree, so point at files
   and run no `git diff` for it.
2. Run, with a timeout of 10 minutes:

   ```text
   node "<skill-dir>/scripts/pair.mjs" <partner> "<topic>" "<message-file>"
   ```

   `<topic>` is a short title for the task, without `%`, `"` or `\`.
   The first call names the partner's session `PAIR: <topic>`; Codex has no
   name flag, so there the first message starts with it and becomes the
   thread's title. Later calls resume that session, so keep the topic. A
   different topic is refused while a session is open: close it first.

3. If you wrote the message file in `.worktrees/`, delete it.
4. Read the reply; its last line says how long the partner took. Apply what
   you agree with. For anything you reject, tell
   the user what and why. Do not argue back and forth: send at most one
   follow-up on a finding, then decide.
5. The partner may end with questions. Answer them at the top of your next
   message to it. If an answer contradicts the assumption the partner
   stated, send it now as your one follow-up instead. A question only the
   user can decide, such as scope or a trade-off, goes to the user first.

## Close

The task is done when its change is merged or abandoned, or when the user
says so. Finishing a review, a commit or a push is not the end of the task,
so do not close after them. Close when the task is done, or when the user
passes `close`:

```text
node "<skill-dir>/scripts/pair.mjs" <partner> close "<topic>"
```

The next message starts a new partner session. The worktree and its branch
stay; they hold the task's work. Closing also releases the topic, so a later
task with the same topic gets a worktree of its own. If merging, for example
with `/lgtm`, already removed the worktree, its session went with it: close
then only releases the topic and reports nothing to close.

## If the script fails

Show the user its error. If the partner timed out or its session no longer
exists, close and send again: the new session starts without the earlier
context. Do not fall back to calling the partner's CLI directly: that skips
the read-only mode, the shared session and the guard that stops the
partner's session-start hook from rebasing this worktree.
