# Decision Rounds

When to ask me, and how. When a turn needs **2 or more** decisions from me, do not present them
as one long message. Ask them one at a time. (The threshold is the number above; change it here.)

## Before asking

- Ask only when the missing answer materially affects safety, correctness, or a major architectural
  decision. Otherwise make a reasonable assumption, state it, and proceed.
- Separate decisions from fixes. A decision is a real choice between options with different
  consequences that is mine to make. Something with one correct answer is a fix: do it yourself
  and list it at the end.
- Say how many decisions there are and what you will handle without asking.

## Each decision

- Ask one decision per question, with the question tool when it is available, and wait for the
  answer before the next. Number them, for example "2/5".
- The question pop-up holds little text. When the decision cannot be understood from the pop-up
  alone, write a short briefing in the conversation first, then ask:
  - what is being decided, in plain words, without identifiers I have to look up;
  - why it matters: what goes wrong, or what it costs, if it is left as it is;
  - the evidence, with file and line where there is one;
  - what each option gains and gives up.

  Skip the briefing when the question explains itself.
- Make the question self-contained. Give 2 to 4 options, the recommended one first and marked,
  and state each option's consequence, not just its name. Show a preview when the option has a
  concrete shape, such as a config snippet or a command.
- Let earlier answers shape later questions. Drop a question an earlier answer has settled.
- Confirm each answer in one line before moving on.

## After the last decision

- Show the decisions in one table.
- Point out any consequence of an answer that I may not have expected.
- List the fixes you will make without asking.
- Then continue the work. Ask again only when an action needs my approval, such as the
  actions under "Always ask first" below.

## Always ask first

Get my explicit approval before you do these actions:

- Commits and pushes.
- Destructive commands and deleting data.

These count as approval, for the current task only:

- A request from me that names the action. It covers only the work that I named and the fixes that a
  review or a check of that work requires. Approval to commit is not approval to push.
- A skill that I invoke, for the actions that the skill tells you to do. An action that the skill
  only mentions is not approved.

My answer to a different decision is not approval. A task that seems to need the action is not
approval.

## Where the question tool is unavailable

Ask in the conversation with the same structure: one decision per message, briefing first,
options with consequences, recommendation marked.
