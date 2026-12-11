#!/bin/sh
# Installs the rules listed in profiles/<profile>.txt for Claude Code and Codex, the Codex
# allow rule for pair-programming, and the Codex hooks when ~/.codex/hooks.json does not exist yet.
# Skills are installed separately with `npx skills`; see README.md.
set -eu

[ $# -eq 1 ] || { echo "usage: $0 <profile>" >&2; exit 1; }
profile=$1
repo=$(cd "$(dirname "$0")" && pwd)
profile_file="$repo/profiles/$profile.txt"
[ -f "$profile_file" ] || { echo "Profile not found: $profile_file" >&2; exit 1; }

rules=$(sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' "$profile_file" | grep -v -e '^#' -e '^$')
for rule in $rules; do
    [ -f "$repo/rules/$rule.md" ] || { echo "Rule '$rule' in $profile_file has no rules/$rule.md" >&2; exit 1; }
done

# Other tools (for example `npx ctx7 setup`) add their own blocks to the same files,
# so only the agent-dotfiles block is replaced and the rest of the file is kept.
# Reads the block body from stdin.
set_managed_block() {
    path=$1
    mkdir -p "$(dirname "$path")"
    body=$(cat)
    kept=""
    if [ -f "$path" ]; then
        if ! grep -q '<!-- agent-dotfiles:start -->' "$path"; then
            echo "Appended to $path. Remove any old copies of these rules outside the agent-dotfiles block."
        fi
        kept=$(awk '/<!-- agent-dotfiles:start -->/{skip=1} !skip{print} /<!-- agent-dotfiles:end -->/{skip=0}' "$path")
    fi
    {
        if [ -n "$kept" ]; then printf '%s\n\n' "$kept"; fi
        echo '<!-- agent-dotfiles:start -->'
        echo "<!-- Written by agent-dotfiles/install.sh $profile. Edit the repo, not this block. -->"
        printf '%s\n' "$body"
        echo '<!-- agent-dotfiles:end -->'
    } > "$path.tmp"
    mv "$path.tmp" "$path"
    echo "Updated $path"
}

# Claude resolves @imports at load time, so `git pull` updates its rules without reinstalling.
for rule in $rules; do echo "@$repo/rules/$rule.md"; done | set_managed_block "$HOME/.claude/CLAUDE.md"

# Codex has no @import, so the rules are copied in; rerun this script after `git pull`.
first=1
for rule in $rules; do
    [ $first -eq 1 ] || echo
    first=0
    cat "$repo/rules/$rule.md"
done | set_managed_block "$HOME/.codex/AGENTS.md"

if [ -f "$HOME/.codex/hooks.json" ]; then
    echo "Skipped $HOME/.codex/hooks.json (already exists). Merge codex/hooks.json into it by hand if you want the git guards."
else
    sed -e "s|{{SH}}|sh|g" -e "s|{{SCRIPTS}}|$repo/plugins/git-guards/scripts|g" "$repo/codex/hooks.json" > "$HOME/.codex/hooks.json"
    echo "Wrote $HOME/.codex/hooks.json"
fi

pair_script="$HOME/.agents/skills/pair-programming/scripts/pair.mjs"
mkdir -p "$HOME/.codex/rules"
sed -e "s|{{SCRIPT_BACKSLASH}}|$pair_script|" -e "s|{{SCRIPT}}|$pair_script|" \
    "$repo/skills/pair-programming/codex.rules" > "$HOME/.codex/rules/pair-programming.rules"
echo "Wrote $HOME/.codex/rules/pair-programming.rules"
