---
name: pair-programming
description: Pair with the other coding agent - Claude Code pairs with Codex and Codex with Claude Code. You keep writing the code; the partner is a read-only navigator in the same worktree. By default it checks your plan before you implement and reviews the change before you commit, in one session that keeps its context for the whole task. Only when the user asks - /pair-programming, /pair-programming <request>, or /pair-programming close.
argument-hint: "[what to ask the partner] | close"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/scripts/pair.mjs" *) PowerShell(node "${CLAUDE_SKILL_DIR}/scripts/pair.mjs" *) Bash(git worktree add *) PowerShell(git worktree add *) Bash(git stash push *) PowerShell(git stash push *) Bash(git stash pop) PowerShell(git stash pop)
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
- Anything else: send that request to the partner, such as "check my plan"
  or "review the change", and close the session when the task is done.

Talk to the partner only through `scripts/pair.mjs` in this skill's directory
(in Claude Code: `${CLAUDE_SKILL_DIR}/scripts/pair.mjs`). Call it with
`node` and the script's quoted absolute path, nothing else on the command
line, so the allowlist matches.

## Worktree

The partner works in the same worktree as you, and the script refuses the
main checkout. Before sending a message, check where you are:

```text
git rev-parse --path-format=absolute --git-dir --git-common-dir
```

If both lines are the same path, you are in the main checkout. The user
invoking this skill is the go-ahead to move the task into a worktree, so do
not ask. From the main checkout's root (`git rev-parse --show-toplevel`):

1. If `<root>/.worktrees/.gitignore` does not exist, create it containing
   `*`, so git ignores the folder.
2. If `git status --porcelain` lists anything, run
   `git stash push -u -m "pair-programming: <topic>"`. The task's work in
   progress moves with you instead of staying behind.
3. `git worktree add "<root>/.worktrees/<topic>" -b pair/<topic>`, with the
   topic in lowercase and hyphens.
4. If you stashed, run `git stash pop` in the new worktree.
5. Tell the user the worktree's path, and which changes moved into it.
6. Do all further work in the worktree. In Claude Code, enter it with the
   app's worktree tool if it can open an existing worktree. In Codex, run
   every command with the worktree as its working directory, and edit files
   by their absolute path inside it.

The worktree sits inside the repository so that Codex's sandbox, which
allows writes only under the folder Codex started in, can edit it.

## Default round

1. **Plan.** Work out the plan for the task and send it to the partner to
   check. Revise the plan with what you agree with.
2. **Implement** the revised plan.
3. **Review.** Before committing, ask the partner to review the uncommitted
   change against the plan. Fix what you agree with.
4. **Close** the partner's session.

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
4. Read the reply. Apply what you agree with. For anything you reject, tell
   the user what and why. Do not argue back and forth: send at most one
   follow-up on a finding, then decide.

## Close

When the task is done, or the user passes `close`:

```text
node "<skill-dir>/scripts/pair.mjs" <partner> close
```

The next message starts a new partner session.

## If the script fails

Show the user its error. If the partner timed out or its session no longer
exists, close and send again: the new session starts without the earlier
context. Do not fall back to calling the partner's CLI directly: that skips
the read-only mode, the shared session and the guard that stops the
partner's session-start hook from rebasing this worktree.
