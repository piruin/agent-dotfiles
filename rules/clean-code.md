# Clean Code Guidelines

Write code following Clean Code principles. Optimize for readability, simplicity, maintainability, and clear intent.

## Core Principles

- Prefer simple, explicit code over clever or overly abstract solutions.
- Avoid unnecessary abstractions, indirection, wrappers, and helper functions.
- Avoid premature generalization. Implement the simplest design that satisfies the current requirement.
- Reduce duplication when doing so improves clarity, but do not create abstractions solely to eliminate a few repeated lines.
- Prefer early returns and guard clauses over deeply nested conditionals.
- Keep business logic separate from infrastructure, I/O, framework glue, and presentation logic where practical.
- Measure before optimizing. Use benchmarks, profiles, logs, or metrics to find the real bottleneck instead of optimizing on assumption.

## Comments

Code explains what it does. Comments explain why. Before you add a comment, try to make it
unnecessary: use a clearer name, simpler code, or a well-named function. Do not write comments that
restate the code or that act as section headings inside a function.

Write a comment only for something that the code cannot show:

- Why a non-obvious implementation was chosen.
- Business rules that cannot reasonably be inferred from the code.
- External system limitations or workarounds.
- Important side effects or invariants.
- Security or concurrency constraints.
- Compatibility issues.
- A surprising decision that a future developer may otherwise "fix" incorrectly.

Example:

```python
# Odoo may retry this webhook, so the operation must remain idempotent.
process_payment_once(payment_id)
```

When you change code, correct or remove the comments that the change makes wrong. Before you finish,
remove each new comment that an experienced developer would not need.

## Docstrings

Do not automatically add docstrings to every function or class.

For simple internal functions where the signature and name clearly communicate the behavior, omit the docstring.

Use docstrings primarily for:

- Public APIs.
- Complex contracts.
- Non-obvious parameters or return semantics.
- Important side effects.
- Exceptions that callers need to understand.

Do not write docstrings that simply repeat the function name, parameters, or implementation.

## Naming

Give variables, functions, classes, modules, and parameters names that reveal intent.

Avoid vague names such as `data`, `info`, `item`, `obj`, `temp`, `result`, `process_data`, `handle_item`, `do_work` when a more
domain-specific name is available.

Prefer names such as `eligible_benefits`, `invoice_lines`, `caregiver_assessment`, `calculate_discount`, `find_expired_sessions`.

## Functions

Keep functions and methods small. Each one should have one clear purpose.

Prefer:

```python
eligible_users = find_eligible_users(users)
send_expiration_notifications(eligible_users)
```

over a large function containing unrelated steps separated by comments.

Avoid extracting trivial one-line functions unless the extracted name communicates meaningful domain intent.

## Error Handling

- Fail clearly rather than silently swallowing errors.
- Catch exceptions only when the code can meaningfully handle them.
- Avoid broad exception handling unless required at a system boundary.
- Error messages should contain enough context to diagnose the problem.

## Tests

Apply these when writing, changing, or reviewing tests. Follow the project's test framework and conventions. In reviews, report concrete gaps in the behavior a test should protect. Do not ask for tests only for coverage.

- Test observable behavior through the public interface. Do not couple tests to private helpers, call order, or internal structure. A refactor that keeps behavior should not break a test.
- Mock only at external boundaries, or when the interaction is itself the contract (for example, exactly one notification sent). Never mock the behavior under test or assert a value configured on such a mock.
- Derive expected values from requirements or business rules, not by copying production logic. If the rule is unclear, investigate or ask. Label tests that only capture existing behavior before a refactor as characterization tests.
- Give each test one clear scenario and name it for its condition and outcome, such as `test_rejects_order_when_stock_is_insufficient`. Keep Arrange, Act, Assert visible. A little duplication beats heavy test abstraction.
- Make assertions specific enough that wrong production behavior would fail them.
- Control time, randomness, globals, network, and shared state so tests are independent and repeatable.
- Use plain unit tests for pure logic and the framework's own test facilities for framework-dependent behavior such as persistence, constraints, and permissions. Do not mock the framework's data access or ORM when the behavior under test depends on it.
- Prioritize business rules, boundaries, invalid input, failure paths, and reported bugs. Coverage is a diagnostic, not a target.
- For a bug fix, add a regression test when practical and confirm it fails without the fix.
- Never make a test pass by weakening assertions, skipping or deleting it, or changing the expected result without a requirement change.
- Never claim a test, lint, or other check passed unless it was actually run. Report what ran, what did not, and which behavior is still unverified.

## Refactoring Existing Code

When modifying existing code:

- Make the smallest coherent change necessary.
- Do not rewrite unrelated code.
- Preserve existing behavior unless the task explicitly requires changing it.
- Follow the surrounding project's naming, formatting, and conventions. Keep its architecture unless there is a strong reason to change it.
