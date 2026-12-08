# Loop Discipline

Repeating an action that already failed burns time and context without producing new information.

- Never run the same failing command a third time. If something still does not work after about three attempts, even varied ones, stop and ask the user.
- Do not re-read a file that has not changed since you last read it, unless that earlier read is no longer in context.
- Do not return to a hypothesis you already dropped unless new evidence supports it.
- If the last two steps produced no new information, write down what you know and what you do not, then either take a different action or ask the user one specific question.
- Read enough to know an edit is correct before making it. After each edit, check it by running the code or the relevant test before the next edit.
