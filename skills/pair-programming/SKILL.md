---
name: pair-programming
description: Pair with the other coding agent - Claude Code pairs with Codex and Codex with Claude Code. You keep writing the code; the partner is a read-only navigator that checks plans and reviews changes in the same worktree. Its session stays open for the whole task, so it keeps its context between calls. Only when the user asks, for example /pair-programming review my plan, or /pair-programming close.
argument-hint: "<what to ask the partner> | close"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/scripts/pair.mjs" *) PowerShell(node "${CLAUDE_SKILL_DIR}/scripts/pair.mjs" *)
---

# Pair programming

You are the driver: you write the code. The partner is the other agent, a
navigator that reads this worktree but never changes it:

- In Claude Code, the partner is `codex`.
- In Codex, the partner is `claude`.

`$ARGUMENTS` is what the user wants from the partner, such as "check my plan"
or "review the change". `close` ends the partner's session.

Talk to the partner only through `scripts/pair.mjs` in this skill's directory
(in Claude Code: `${CLAUDE_SKILL_DIR}/scripts/pair.mjs`). Call it with
`node` and the script's quoted absolute path, nothing else on the command line, so
the allowlist matches.

## Send a message

1. The work must be in a git worktree; the script refuses the main checkout.
   If it does, ask the user whether to create one.
2. Write the message as UTF-8 to a new file in your temp or scratch
   directory, or in the worktree if your sandbox allows nothing else. Say
   what you want (check a plan, review uncommitted changes, answer a
   question) and the goal behind it. The partner sees the same worktree, so
   point at files and run no `git diff` for it.
3. Run, with a timeout of 10 minutes:

   ```text
   node "<skill-dir>/scripts/pair.mjs" <partner> "<topic>" "<message-file>"
   ```

   `<topic>` is a short title for the task, without `%`, `"` or `\`.
   The first call names the partner's session `PAIR: <topic>`; Codex has no
   name flag, so there the first message starts with it and becomes the
   thread's title. Later calls resume that session, so keep the topic. A
   different topic is refused while a session is open: close it first.

4. If you wrote the message file in the worktree, delete it.
5. Read the reply. Apply what you agree with. For anything you reject, tell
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
context. Do not fall back to calling the partner's CLI
directly: that skips the read-only mode, the shared session and the guard
that stops the partner's session-start hook from rebasing this worktree.
