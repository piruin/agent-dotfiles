# Acceptance criteria state the goal, not the solution

The person who does the work often learns more about the problem than the person who wrote the
criteria. A prescribed solution can block a better one, be impossible, or cost too much effort.
Criteria that state the goal leave room for another solution. They still show when the work is
complete.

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

## When you work from criteria that someone else wrote

This applies to criteria in issues, plans, task briefs, and handoffs. It does not apply to a
solution that the user directly tells you to use. In that case, suggest your alternative and ask.

You can replace a solution that a criterion prescribes in any of these cases:

- You find a better solution.
- A limitation makes the prescribed solution impossible.
- The prescribed solution takes too much effort for what it adds to the goal.

Then do these steps:

1. Find the goal of that criterion. Ask why the author prescribed that solution. Look at the
   issue, its discussion, and the related code and history.
2. Make sure that your solution meets that goal.
3. Make sure that your solution breaks no stated constraint.
4. Change the criterion to match your solution. You do not need to ask first. Keep the original
   text visible next to the new text, so that the author can compare them.
5. Report the change in the place that holds the criteria, such as the issue or the PR. Report it
   in your end-of-task report also. Each report gives:
   - the original criterion
   - the new criterion
   - the goal of the criterion
   - the reason for the change: the benefit, the limitation, or the effort that you avoid

Limits:

- Change how the work meets the goal. Never change the goal itself.
- Effort is a reason to change the solution. It is not a reason to weaken or remove the goal.
- Ask before you continue if no practical solution fully meets the goal. Say which part is missing.
- Ask before you change the criterion if you cannot find its goal.
- Ask before you change the criterion if the change affects the scope or a stated constraint.
- Keep the prescribed solution if yours gives no clear benefit. Less effort for the same result is a
  clear benefit.
- This rule does not replace other approval rules. If the new solution needs approval, for example
  for a database migration or a major architectural decision, ask first.
