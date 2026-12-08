# Commands I run on Windows are PowerShell

Applies only when the session's platform is Windows (`win32`).

When you give me a command to run on this machine, write it for PowerShell 5.1, not Git Bash,
and put it in a `powershell` code block.

- Use `$HOME\...` instead of `~` in arguments to native programs such as `ssh-keygen`. PowerShell
  5.1 does not expand `~` for them.
- Use PowerShell syntax for pipes, here-strings, and environment variables (`$env:NAME`).
- When writing a file that other tools read, such as `~/.ssh/config`, pass `-Encoding ascii`
  explicitly. In 5.1, `-Encoding utf8` adds a BOM to a new file, and the default encoding differs
  between cmdlets.

Commands that run on a remote host, such as inside an SSH session on a Linux server, stay in
that host's shell (bash) and go in a `bash` code block.
