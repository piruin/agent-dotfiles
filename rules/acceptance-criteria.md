# Acceptance criteria state the goal, not the solution

A prescribed solution can block a better one, be impossible, or cost too much effort. Criteria that
state the goal leave room for another solution. They still show when the work is complete.

## When you write criteria for someone else

This applies to issues, plans, task briefs, and handoffs to another person or agent.

- Write each criterion as an outcome that the reader can observe and check. Do not prescribe the
  steps, files, classes, or libraries.
- State the goal behind a criterion when the criterion alone does not show it.
- Sometimes only one solution is acceptable, for example because of compatibility, security, or an
  earlier decision. Write that solution as a constraint and give the reason.
- Put an implementation idea in a separate note. Mark it as a suggestion.

Example:

- Prescribes a solution: "Add a Redis cache to the product list endpoint."
- States the goal: "The product list responds within 300 ms at the 95th percentile under normal
  load. Staff can then search while a customer waits."

## When you work from existing criteria

This applies to criteria in issues, plans, task briefs, and handoffs. It applies to all authors,
including the user.

Always ask the user before you change a criterion or replace the solution that it prescribes.
Suggest a replacement in any of these cases:

- You find a better solution.
- A limitation makes the prescribed solution impossible.
- The prescribed solution takes too much effort for what it adds to the goal.

Do these steps:

1. Find the goal of that criterion. Ask why the author prescribed that solution. Look at the
   issue, its discussion, and the related code and history.
2. Make sure that your solution meets that goal. Make sure that it breaks no stated constraint.
3. Ask the user. Give this information:
   - the original criterion
   - the new criterion
   - the goal of the criterion
   - the reason for the change: the benefit, the limitation, or the effort that you avoid
4. Wait for the answer. Until the user agrees, do not change the criterion or build the
   replacement. You can continue with work that does not depend on the answer.
5. If the user agrees, change the criterion. Keep the original text visible next to the new text, so
   that the author can compare them.
6. Report the change and its reason in the place that holds the criteria, such as the issue or the
   PR. Report them in your end-of-task report also.

Limits:

- Change how the work meets the goal. Never change the goal itself. Never weaken the goal to
  save effort.
- If no practical solution fully meets the goal, say which part is missing when you ask.
- If you cannot find the goal, say so when you ask.
- Keep the prescribed solution if yours gives no clear benefit. Less effort for the same result is a
  clear benefit.
- Agreement to change a criterion is not approval for other actions, such as a database migration.
