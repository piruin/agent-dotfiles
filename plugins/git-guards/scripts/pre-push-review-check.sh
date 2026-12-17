#!/usr/bin/env bash
# PreToolUse hook for `git push`: blocks the push (exit 2) until the commit being pushed has
# been reviewed with the fresh-review skill. The review is recorded as a marker file named after
# HEAD's sha inside the git dir, so a commit added after the review needs another one.
# shortcut: checks HEAD, not the pushed refspec; parse refspecs if other branches get pushed often.
input=$(cat)

# The settings `if` filter still runs this hook for commands it cannot split into subcommands
# (anything with $(), backticks or $VAR), and Codex has no `if` filter at all, so check here too.
printf '%s' "$input" | grep -Eq 'git[[:space:]]+push' || exit 0

# The hook runs before the whole command, so a commit the same command makes would go unseen.
moves_head='git[[:space:]]+(commit|merge|rebase|cherry-pick|revert|reset|am|pull|switch|checkout)'
if printf '%s' "$input" | grep -Eq "$moves_head.*([;&|({]|\\\\n)[[:space:]]*git[[:space:]]+push"; then
  echo "git-guards: this command changes HEAD before pushing, so the pushed commit cannot be" \
    "checked for a review. Run git push as a separate command." >&2
  exit 2
fi

. "$(dirname "$0")/enter-command-dir.sh"

sha=$(git rev-parse HEAD 2>/dev/null) || exit 0

# HEAD is already on a remote, so this push publishes no new commit of it: deleting a merged
# branch, or pushing a tag.
[ -n "$(git for-each-ref --contains "$sha" refs/remotes)" ] && exit 0

marker=$(git rev-parse --path-format=absolute --git-path "reviewed/$sha")
[ -f "$marker" ] && exit 0

cat >&2 <<MSG
No fresh-review recorded for HEAD ($sha). Run the fresh-review skill on this branch, act on its
findings, record the review as the skill describes, then push again. If this commit fixes findings
from a review, continue that same reviewer instead of starting a new one.
Skip the review only when the user says so in this conversation; then record the marker yourself:
   mkdir -p "$(dirname "$marker")" && touch "$marker"
MSG
exit 2
