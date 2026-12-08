#!/usr/bin/env bash
# PreToolUse hook for `gh pr create`: blocks the PR (exit 2) until the commit being proposed has
# been reviewed with /scrutinize. The review is recorded as a marker file named after HEAD's sha
# inside the git dir, so a commit added after the review needs a new one.
input=$(cat)

# The settings `if` filter still runs this hook for commands it cannot split into subcommands
# (anything with $(), backticks or $VAR), so check for the PR command here as well.
printf '%s' "$input" | grep -Eq 'gh[[:space:]]+pr[[:space:]]+create' || exit 0

# A command run as `cd <repo> && gh pr create` checks that repository, not the session's.
dir=$(printf '%s' "$input" | sed -n 's/.*"command" *: *"cd \([^ ;&"]*\).*/\1/p' | head -1)
[ -n "$dir" ] && cd "$dir" 2>/dev/null

sha=$(git rev-parse HEAD 2>/dev/null) || exit 0
marker=$(git rev-parse --path-format=absolute --git-path "scrutinized/$sha")
[ -f "$marker" ] && exit 0

cat >&2 <<EOF
No /scrutinize review recorded for HEAD ($sha). Before creating this PR:
1. Run the scrutinize skill in a fresh subagent (no context from this session), giving it only
   the goal of the change and the diff against the base branch.
2. Fix any blocker or major finding, or ask the user before going ahead. Nits may stay.
3. Record the review, then create the PR again:
   mkdir -p "$(dirname "$marker")" && touch "$marker"
   Committing fixes changes HEAD, so this hook asks again: check the fixes, then record the marker it names.
Skip the review only when the user says so in this conversation; then record the marker the same way.
EOF
exit 2
