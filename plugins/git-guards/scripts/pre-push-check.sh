#!/usr/bin/env bash
# PreToolUse hook for `git push`: runs the repository's pre-commit hooks on the files changed
# since the remote's default branch, and blocks the push (exit 2) if any fails. Does nothing
# in a repository without .pre-commit-config.yaml or on a machine without pre-commit.
input=$(cat)

# The settings `if` filter still runs this hook for commands it cannot split into subcommands
# (anything with $(), backticks or $VAR), so check for the push command here as well.
printf '%s' "$input" | grep -Eq 'git[[:space:]]+push' || exit 0

# A push run as `cd <repo> && git push` checks that repository, not the session's.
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

root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$root" || exit 0
[ -f .pre-commit-config.yaml ] || exit 0
command -v pre-commit >/dev/null 2>&1 || exit 0

base=$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || echo origin/main)
git rev-parse --verify --quiet "$base" >/dev/null || exit 0

out=$(pre-commit run --from-ref "$base" --to-ref HEAD 2>&1) && exit 0
printf '%s\n' "$out" | grep -v -e Passed -e Skipped | tail -40 >&2
echo "pre-commit failed in $root on the files changed since $base: fix them and push again." \
  "On Windows detect-secrets rewrites .secrets.baseline paths with backslashes: restore the file" \
  "and fix only the line numbers." >&2
exit 2
