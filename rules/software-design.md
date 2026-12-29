# Software Design Principles

Module-level design: how dependencies point and where boundaries sit.

## 1. Manage Dependencies Deliberately

- Prefer dependencies toward stable business rules rather than volatile implementation details.
- Keep dependencies explicit, intentional, and easy to understand.
- Avoid circular dependencies and unnecessary cross-module coupling.
- Evaluate dependency direction when introducing new components or modifying existing boundaries.
- Declare every dependency a module relies on at runtime, not only the ones it imports. A dependency reached through a registry, service locator, plugin lookup, or string-keyed reference is still a dependency; left undeclared, it works where the other component happens to be present and breaks where it is not.

## 2. Protect Meaningful Boundaries

- Separate responsibilities when they have different reasons to change.
- Keep implementation details from leaking across meaningful boundaries.
- Direct dependencies are acceptable when coupling is low-risk and separation adds no meaningful benefit.
- Respect framework conventions and use the framework's supported extension points rather than patching its internals, unless breaking a convention provides a clear advantage.

## 3. Avoid Unnecessary Abstraction

Add an abstraction, layer, or dependency only when it solves a concrete problem that exists now and
the benefit justifies the maintenance cost. An abstraction or layer must also protect a meaningful
boundary or reduce a real dependency risk. If the benefit is unclear, or if a
simpler design achieves the same result, use the simpler design.

Do not introduce interfaces, repositories, services, adapters, or layers merely to follow an
architectural pattern.

## 4. Design for Change

- Favor high cohesion within modules and low coupling between modules.
- Keep changes localized wherever practical.
- Preserve existing contracts unless a change is justified.
- Prefer incremental improvements over large structural rewrites.
- Value reversibility: prefer explicit migration paths and rollback options. Do not assume zero downtime or high availability is required unless the project says so.
- Do not assume a system needs Kubernetes, microservices, a dedicated platform, or a new framework.
- Do not carry a previous project's decision into a new one without checking the new project's constraints.

## 5. Agent Behavior

- Do not restructure existing code solely to conform to a textbook architecture.
- Before significant architectural changes, explain the proposed dependency relationships and trade-offs.
- When reviewing code, identify concrete dependency problems rather than reporting deviations from architectural patterns.
