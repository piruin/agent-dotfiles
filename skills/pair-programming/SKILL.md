---
name: pair-programming
description: Pair with another coding agent - Claude Code pairs with Codex, and Codex pairs with Claude Code, or with a second session of itself when only one of them is installed. You keep writing the code. The partner is a read-only navigator in the same worktree. By default, the partner checks your plan, follows each step through check-ins, asks questions, looks for edge cases, and reviews every change before you commit it, including fixes after review or CI. One partner session keeps its context for the whole task. Use only when the user asks - /pair-programming, /pair-programming <task or instruction>, or /pair-programming close.
argument-hint: "[task or instruction] | close"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/scripts/pair.mjs" *) PowerShell(node "${CLAUDE_SKILL_DIR}/scripts/pair.mjs" *)
---

# Pair programming

You are the driver: you write the code. The partner is another agent. It is
a navigator that reads this worktree but never changes it. Always pass the
other agent as `<partner>`:

- In Claude Code, pass `codex`.
- In Codex, pass `claude`.

Many people subscribe to only one of the two, so the script may choose a
different partner:

- If the environment variable `PAIR_PARTNER` is `claude` or `codex`, the
  script uses that partner.
- Otherwise, if a partner session is already open for the task, the script
  keeps that partner.
- Otherwise, if the agent that you passed is not on `PATH`, the script uses
  your own agent. The partner is then a separate session of your agent, with
  none of your context.

The partner needs its CLI on `PATH`. The CLI bundled in a desktop app is not
on `PATH`, so a user of only the desktop app must install the CLI and sign in
to it once. If neither CLI is found, tell the user that.

The first reply of a session says when the script chose a different partner.
Tell the user which partner answered.

If the first message fails because the partner is not signed in or has no
subscription:

- If `PAIR_PARTNER` is set, show the error and tell the user that
  `PAIR_PARTNER` names an agent that cannot sign in. Stop there.
- Otherwise, pass your own agent as `<partner>` for the rest of the task. If
  it works, tell the user that setting the user environment variable
  `PAIR_PARTNER` to the agent they pay for, and then restarting the agent or
  app, avoids this in later tasks. If your own agent fails to sign in too,
  show the error and stop.

Do not set `PAIR_PARTNER` yourself.

`$ARGUMENTS` decides what you do:

- Empty: run the [default round](#default-round) for the current task. If
  the conversation has no task yet, ask the user what the task is.
- `close`: [close](#close) the partner's session.
- Anything else: this is the user's instruction to you, the driver, such as
  "analyze issue 118 and plan the fix" or "fix the failing CI check". Do the
  instruction yourself. Bring in the partner at the same points as the
  default round: the plan, each step, and every change before you commit it.
  Forward the instruction to the partner unchanged only when it is addressed
  to the partner, such as "ask the partner whether X" or "have the partner
  check my plan". Keep the session open until the task is done.

Talk to the partner only through `scripts/pair.mjs` in the directory of this
skill (in Claude Code: `${CLAUDE_SKILL_DIR}/scripts/pair.mjs`). Call it with
`node` and the quoted absolute path of the script. Put nothing else on the
command line, so that the allowlist matches the command.

## Worktree

The partner works in a worktree, never in the main checkout. When the user
invokes this skill, that is the go-ahead to move the task into a worktree, so
do not ask. Before the first message:

1. Run:

   ```text
   node "<skill-dir>/scripts/pair.mjs" worktree "<topic>" [--branch "<name>"]
   ```

   The new branch is `pair/<topic>` unless you pass `--branch`. Pass it when
   the repository expects its own branch names, for example when CI runs only
   on branches that match `16.0-*`. Look at the CI configuration and at
   existing branches to choose the name. The script refuses a branch that
   already exists.

   If you are already in a worktree, or the topic already has one, the
   command prints the path and branch of that worktree and changes nothing.
   `--branch` applies only to a new worktree. If an existing worktree is on
   another branch, the command refuses and prints how to rename the branch.
   In the main checkout, for a new topic, the command does these things:

   - It creates a worktree on a new branch under the `.worktrees/` folder of
     the repository, which git ignores.
   - It moves all uncommitted changes into the worktree, including untracked
     and staged changes.
   - It prints the path of the worktree, its branch, and what moved.

   If the move fails, the changes stay in the stash, and the error says so.
   If you run the command again with the same topic, it prints the same
   worktree. It refuses if the main checkout has new changes by then. In that
   case, use a new topic for those new changes.
2. If the command created a worktree, tell the user its path, its branch, and
   what moved. The work now lives on that branch, not on the branch of the
   main checkout. When the task is done, the user merges or pushes that
   branch. Ignored files, such as `.env`, stay in the main checkout.
3. Do all further work in the worktree:

   - Edit files by their absolute path inside the worktree.
   - Run git as `git -C <worktree>`.
   - Where your tool allows it, give other commands the worktree as their
     working directory.

   You may stay in the main checkout yourself. To change the directory of
   your session, you would need the approval of the user. From the main
   checkout, the script finds the worktree by its topic, so pass the same
   topic on every call.

The worktree is inside the repository because the Codex sandbox allows writes
only under the folder where Codex started. If Codex started in a subfolder of
the repository, Codex cannot write to the worktree. In that case, tell the
user to start Codex from the repository root.

The script runs outside the Codex sandbox, so it refuses repositories that it
cannot trust:

- a submodule
- a checkout nested inside another repository
- a repository whose own config names a filter, diff, textconv, merge, or
  signature program (for example `git lfs install --local`)

If the script refuses, tell the user why.

## Default round

The partner runs only when you send it a message, so it cannot watch you
type. Instead, it follows the work through check-ins: one for each step of
the plan.

1. **Plan.** Make a plan for the task and split it into steps. Send the plan
   to the partner to check. Revise the plan with the points that you agree
   with.
2. **Implement step by step.** After each step that changes behavior, check
   in before you start the next step. In the check-in:

   - Say which step is done.
   - List the files that the step changed.
   - Say what comes next.
   - Ask the partner to review the step.

   Before you move on, act on the points that you agree with. A step that
   only moves or renames code needs no check-in.
3. **Review.** Before you commit, ask the partner to review the uncommitted
   change against the plan. Fix the points that you agree with.
4. **Review every later change.** Keep the session open after the first
   review. Before you commit or push any later change to the task, ask the
   partner to review it. Later changes include:

   - fixes after another review, such as fresh-review or reviewer comments
   - CI fixes
   - changes that the user asks for

   Say what caused the change, such as the finding or the failing check.
   Point at what changed since the last review by the partner: the files, or
   the commit range if the change is already committed. A change that only
   edits wording, with no change in behavior, needs no review.

   Only a session where the user ran this skill follows these steps. For
   fixes in a later session, the user runs `/pair-programming <instruction>`
   in that session and names the topic or branch of the task, such as "fix
   the review comments on pair/issue-118". Pass that same topic to the
   script, which resumes the partner's session. A new topic would create a
   new worktree instead. If the instruction names only a branch, run
   `git worktree list` to find the worktree on that branch. Pass the name of
   its folder under `.worktrees/` as the topic. If the script then says that
   the open session is about another topic, use that topic. If the
   instruction names neither a topic nor a branch, or the script finds no
   worktree, ask the user which task it is.
5. **Close** the partner's session when the [task is done](#close).

## Send a message

1. Write the message as UTF-8 to a new file in your temp or scratch
   directory. If your sandbox allows nothing else, use the `.worktrees/`
   folder of the main checkout. Never write the file inside the worktree,
   because the partner would see it as part of the change.

   Use your file-writing tool. In Windows PowerShell 5.1, never use
   `Set-Content` without `-Encoding utf8`, because without it non-ASCII text
   becomes `?`.

   In the message, say what you want (check a plan, review uncommitted
   changes, answer a question) and the goal behind it. The partner sees the
   same worktree, so point at files. Do not run `git diff` for the partner.
2. Run this command with a timeout of 10 minutes:

   ```text
   node "<skill-dir>/scripts/pair.mjs" <partner> "<topic>" "<message-file>"
   ```

   `<topic>` is a short title for the task. Do not put `%`, `"` or `\` in it.
   The first call names the partner's session `PAIR: <topic>`. Codex has no
   name flag, so when the partner is Codex, the script puts that name at the
   start of the first message, and the name becomes the title of the
   thread. Later calls resume that session, so keep the same topic. While a
   session is open, the script refuses a different topic. Close the session
   first.
3. If you wrote the message file in `.worktrees/`, delete it.
4. Read the reply. Its last line tells how long the partner took. Apply the
   points that you agree with. For each point that you reject, tell the user
   what you rejected and why. Do not argue back and forth: send at most one
   follow-up on a finding, then decide.
5. The partner may end its reply with questions. Answer them at the top of
   your next message to the partner. If an answer contradicts the assumption
   that the partner stated, send that answer now as your one follow-up
   instead. If only the user can decide a question, such as scope or a
   trade-off, take it to the user first.

## Close

The task is done when its change is merged or abandoned, or when the user
says that it is done. A finished review, commit, or push is not the end of
the task, so do not close after one. Close when the task is done, or when
the user passes `close`:

```text
node "<skill-dir>/scripts/pair.mjs" <partner> close "<topic>"
```

The next message starts a new partner session. The worktree and its branch
stay, because they hold the work of the task. Closing also releases the
topic, so a later task with the same topic gets its own worktree. If a merge
already removed the worktree (for example, a merge with `/lgtm`), the
partner's session went with it. In that case, close only releases the topic
and reports that there is nothing to close.

## If the script fails

Show its error to the user. If the partner timed out, or its session no
longer exists, close the session and send the message again. The new session
starts without the earlier context. Do not fall back to a direct call to the
partner's CLI. A direct call skips the read-only mode, the shared session,
and the guard that stops the partner's session-start hook from rebasing this
worktree.
