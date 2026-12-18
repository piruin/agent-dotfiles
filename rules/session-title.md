# Name the session after the work, not the request

When the first message of a session points at a GitHub issue or pull request and a tool that
sets the session title is available, rename the session once the issue's title is known.
Auto-generated titles describe the request ("analyze GitHub issue 121"), which says nothing
about the topic when the session list is read later.

- Format: `<repo>#<number> <short subject>`, for example `vmkit#121 VM hangs on disk resize`.
- Take the subject from the issue or PR title, shortened to what identifies it. Keep the
  title's language.
- Rename once, right after reading the issue. Rename again only if the session moves to a
  different issue or topic.
- Do not mention the rename in the reply.
