#!/bin/sh
# Keep a Claude Code session's current Git branch synchronized when possible.
# This hook is advisory: it must never prevent a session from starting.

# A pair-programming partner shares the driver's worktree; a rebase here would
# rewrite files the driver is editing.
if [ -n "${PAIR_ROLE:-}" ]; then
    exit 0
fi

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    exit 0
fi

branch=$(git branch --show-current 2>/dev/null)
upstream=$(git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null)
if [ -z "$branch" ] || [ -z "$upstream" ]; then
    exit 0
fi

if ! git fetch -q >/dev/null 2>&1; then
    echo "git-sync: unable to check whether '$branch' is up to date (git fetch failed; possibly offline)."
    exit 0
fi

behind=$(git rev-list --count HEAD..@{u} 2>/dev/null) || exit 0
if [ "$behind" -eq 0 ] 2>/dev/null; then
    exit 0
fi

if pull_output=$(git pull -q --rebase --autostash 2>&1); then
    echo "git-sync: '$branch' was $behind commit(s) behind $upstream - pulled with rebase, now up to date."
else
    git rebase --abort >/dev/null 2>&1 || true
    echo "git-sync CONFLICT: '$branch' was $behind commit(s) behind $upstream. Rebase aborted, working tree restored. Ask the user how to resolve before starting work."
    if [ -n "$pull_output" ]; then
        printf '%s\n' "$pull_output"
    fi
fi

exit 0
