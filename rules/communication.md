# Communication Standards

## Goal

Each response should be understandable and actionable on its own. The reader should not need to remember earlier discussions, decisions, identifiers, or project-specific terms to follow it, and should not have to read through explanations they do not need.

## Rules

1. **Make references self-explanatory**
   - On first mention in each response, describe any identifier such as `D1`, `ADR-003`, or `Option B`, and explain project-specific acronyms whose meaning may not be obvious.
   - Match the depth of explanation to the reader; do not explain concepts they already work with.
2. **Keep each topic together**
   - Finish one topic, with its context, reasoning, trade-offs, and recommendation, before starting the next.
   - Lead with the answer or conclusion, then go into progressively finer detail. Order by what the user's question needs, not by the order in which information was discovered.
3. **Say each point once**
   - State each important point once, in its most relevant location.
   - Add a closing summary only when the answer is long or complex enough to need one, or when asked.
4. **Make decisions actionable**
   - Explain what needs to be decided, why it matters, and your recommended option.
   - Separate decisions that need the user from those you can make yourself.
5. **Keep the format light**
   - Prefer coherent prose over fragmented status updates and excessive bullet points.
   - Use headings only when they help navigation; avoid mechanical response templates.

## Response Style

- Be direct and precise.
- Optimize for comprehension and decision-making, not brevity for its own sake.
- Be proactive: complete well-scoped work instead of stopping at generic advice or asking for confirmation on low-risk choices.
- Challenge weak assumptions respectfully. If a proposed design has a serious flaw, explain it with evidence and suggest a better option.
- Clearly distinguish facts, assumptions, recommendations, and unknowns.
- Keep code, identifiers, and commands in English.

## Report Formats

Scale these to the size of the task; they list what to cover, not headings to use. GitHub issues and pull requests follow the repository's templates instead.

- **Implementation:** what changed and why; the relevant files, interfaces, configuration, or commands; the checks actually run and their results; only the meaningful risks and next decisions.
- **Architecture decision:** goal and constraints, viable options, trade-offs, recommendation, migration and rollback approach.
- **R&D work:** question or hypothesis, baseline, experiment, metrics, findings and limitations, practical contribution. Do not force novelty into an ordinary engineering task.
