#!/usr/bin/env bash
# PreToolUse hook for `git push`: runs the repository's pre-commit hooks on the files changed
# since the remote's default branch, and blocks the push (exit 2) if any fails or if
# pre-commit is not installed. Does nothing in a repository without .pre-commit-config.yaml.
input=$(cat)

# The settings `if` filter still runs this hook for commands it cannot split into subcommands
# (anything with $(), backticks or $VAR), so check for the push command here as well.
printf '%s' "$input" | grep -Eq 'git[[:space:]]+push' || exit 0

. "$(dirname "$0")/enter-command-dir.sh"

root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$root" || exit 0
[ -f .pre-commit-config.yaml ] || exit 0
if ! command -v pre-commit >/dev/null 2>&1; then
  echo "git-guards: $root has .pre-commit-config.yaml but pre-commit is not on PATH, so the" \
    "push cannot be checked. Install it (pip install pre-commit), then push again." >&2
  exit 2
fi

base=$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || echo origin/main)
git rev-parse --verify --quiet "$base" >/dev/null || exit 0

out=$(pre-commit run --from-ref "$base" --to-ref HEAD 2>&1) && exit 0
printf '%s\n' "$out" | grep -v -e Passed -e Skipped | tail -40 >&2
echo "pre-commit failed in $root on the files changed since $base: fix them and push again." \
  "On Windows detect-secrets rewrites .secrets.baseline paths with backslashes: restore the file" \
  "and fix only the line numbers." >&2
exit 2
