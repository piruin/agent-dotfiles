# Technical writing uses the asd-ste100 skill

People act on technical text, often in a hurry or in a second language. A sentence they can read
two ways leads to a wrong step. The [asd-ste100](https://github.com/danyuchn/asd-ste100-skill)
skill rewrites text with the structural rules of Simplified Technical English (ASD-STE100) to
remove that ambiguity.

Decide by the purpose of the text, not by the type of file. Before you deliver a text, ask what the
reader must do with it:

- If the reader must understand the text exactly or follow it, use the skill. Examples:
  - the end-of-task report for a coding task: what changed, the checks you ran, and the risks
  - playbooks and runbooks
  - a module's own README
  - installation, setup, and upgrade steps
- If the text must make the reader feel something, such as text that sells, invites, or persuades,
  do not use the skill. Examples are the introduction of a project's top-level README and a project
  pitch.

These examples are not a complete list. One document can contain both types of text. Then decide
for each section and use the skill only on the sections that the reader must understand or follow.

If another skill sets the structure of a document, keep that structure. Use asd-ste100 on the
sentences only.

Pick the skill's mode by text type:

- **Strict** for installation steps, playbook procedures, and any other numbered steps.
- **STE-flavored** for end-of-task reports, READMEs, and explanatory prose.

How to use the skill:

- Give the rewritten text only. Show the skill's rule table only when I ask for it.
- Keep every hedge, condition, number, and scope qualifier. A shorter sentence that changes the
  claim is wrong.
- Do not change code, commands, identifiers, paths, or quoted output.
- The skill is for English. For text in another language, such as Thai, apply only the skill's
  structural rules:
  - short sentences
  - active voice
  - one instruction per sentence
  - numbered lists for steps
- Do not use the skill on commit messages or on chat replies other than the end-of-task report.

If the skill is not installed, apply its structural rules from memory. Then say that the skill is
not installed.
