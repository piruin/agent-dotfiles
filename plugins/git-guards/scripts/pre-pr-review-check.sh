#!/usr/bin/env bash
# PreToolUse hook for `gh pr create`: blocks the PR (exit 2) until the commit being proposed has
# been reviewed with the fresh-review skill. The review is recorded as a marker file named after
# HEAD's sha inside the git dir, so a commit added after the review needs a new one.
input=$(cat)

# The settings `if` filter still runs this hook for commands it cannot split into subcommands
# (anything with $(), backticks or $VAR), and Codex has no `if` filter at all, so check here too.
printf '%s' "$input" | grep -Eq 'gh[[:space:]]+pr[[:space:]]+create' || exit 0

# A command run as `cd <repo> && gh pr create` checks that repository, not the session's.
# The path may be quoted; in the JSON input a double-quoted path reads \"path\".
dir=$(printf '%s' "$input" | sed -n \
  -e 's/.*"command" *: *"cd \\"\([^"]*\)\\".*/\1/p' \
  -e "s/.*\"command\" *: *\"cd '\([^']*\)'.*/\1/p" \
  -e 's/.*"command" *: *"cd \([^ ;&"'\''\\][^ ;&"]*\).*/\1/p' | head -1)
# Checking the session's directory instead of an unresolved target would let the command through
# unchecked, so block it.
if printf '%s' "$input" | grep -Eiq '"command" *: *"[[:space:]]*(cd|chdir|pushd|sl|set-location)([[:space:];&]|")'; then
  if [ -z "$dir" ] || ! cd "$dir" 2>/dev/null; then
    echo "git-guards: cannot resolve the directory the command changes to, so its repository cannot be" \
      "checked. Run the command from inside the repository, or start it with a plain 'cd <path> &&'" \
      "(no ~, variables or options)." >&2
    exit 2
  fi
fi

sha=$(git rev-parse HEAD 2>/dev/null) || exit 0
marker=$(git rev-parse --path-format=absolute --git-path "reviewed/$sha")
[ -f "$marker" ] && exit 0

cat >&2 <<MSG
No fresh-review recorded for HEAD ($sha). Run the fresh-review skill on this branch, act on its
findings, record the review as the skill describes, then create the PR again.
Skip the review only when the user says so in this conversation; then record the marker yourself:
   mkdir -p "$(dirname "$marker")" && touch "$marker"
MSG
exit 2
