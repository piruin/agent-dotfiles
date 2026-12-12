# Sourced by the PreToolUse hooks, with $input holding the hook's JSON input. Changes to the
# directory the command will run in, so the hook checks that repository: first the input's
# "cwd" (Codex sets it from the model's workdir), then the target of a leading directory change.
# Exits 2 when the command starts with a directory change whose target cannot be read or
# entered, because checking another directory instead would let the command through unchecked.

cwd=$(printf '%s' "$input" | sed -n 's/.*"cwd" *: *"\([^"]*\)".*/\1/p' | head -1)
[ -n "$cwd" ] && cd "$cwd" 2>/dev/null

# The command's first line without leading spaces; the JSON input escapes line breaks as \n.
command_head=$(printf '%s' "$input" | sed -n 's/.*"command" *: *" *\(.*\)/\1/p' | head -1 |
  sed 's/\([^\\]\)\\[nrt].*/\1/')

change_dir='(cd|chdir|pushd|sl|[Ss]et-[Ll]ocation)'
printf '%s' "$command_head" | grep -Eiq "^$change_dir([[:space:];&\"]|\$)" || return 0

# The target may be quoted; in the JSON input a double-quoted path reads \"path\".
target=$(printf '%s' "$command_head" | sed -nE \
  -e 's/^'"$change_dir"' +\\"([^"]*)\\".*/\2/p' \
  -e "s/^$change_dir +'([^']*)'.*/\\2/p" \
  -e 's/^'"$change_dir"' +([^- ;&"'\''\\][^ ;&"]*).*/\2/p' | head -1)
[ -n "$target" ] && cd "$target" 2>/dev/null && return 0

echo "git-guards: cannot resolve the directory this command changes to, so its repository cannot" \
  "be checked. Run it from inside the repository, or start it with a plain 'cd <path> &&'" \
  "('cd <path>;' in PowerShell), without ~, variables or options." >&2
exit 2
