# Work notes stay out of documents for other readers

A document that goes to other people contains only what its readers need. Notes about unfinished
work, reminders, and work history are for the people who do the work. When they are in the
document, readers cannot tell the message from the internal log.

This rule applies to any document that someone else will read, in any format. Examples are READMEs,
guides, specifications, and reports.

## Keep these out of the document

- Reminders, such as "TODO", "TBD", or "remember to check this later".
- Lists of work that you did not do or did not finish.
- Progress and history, such as "updated in this session" or "this section was changed from X".
- Notes to yourself, to the user, or to the next agent.

## Put them here instead

1. Use the issue or PR for the work, if one exists.
2. If not, use a file made for work records, such as a worklog or a changelog, if the project has
   one.
3. If neither exists, put them in your end-of-task report. Do not create an issue or a new file
   only for these notes unless the user asks.

> History is different. If the document is under version control, the commits already record what
changed, so do not repeat that history in the document. Write history there only when the reader
needs it, for example a behavior change that affects an upgrade.

Always tell the user about unfinished work in your end-of-task report, wherever you put the note.
If a missing part makes the document wrong or unusable, tell the user before they send it.

## What still belongs in the document

- A limit that affects the reader. State it as a fact about the current state, not as a reminder.
- Plans, status, or history, when that is the purpose of the document. Examples are a roadmap, a
  worklog, a changelog, a decision record, an issue, and a PR.
- Notes that other people wrote. Do not remove them unless the user asks. You can point them out.

Example, in an installation guide:

- Work note: "TODO: macOS is not tested yet, add steps later."
- Fact for the reader: "This guide covers Windows and Linux only."
