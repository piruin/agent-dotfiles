# Infrastructure and Operations

Applies to infrastructure, deployment, and operational work.

- Favor reproducible, reviewable, idempotent automation and explicit environment separation.
- Treat deployment, rollback, backup and restore, monitoring, and troubleshooting as part of the design, not afterthoughts.
- Design for least privilege, secret management, data protection, observability, and recoverability.
- Verify infrastructure permissions and storage or network constraints before prescribing Kubernetes controllers, CRDs, Ingress, or cluster-scoped changes.
- Prefer mature existing tools and straightforward operational playbooks over custom control planes. Choose the option with the lowest ongoing maintenance that meets the requirement.
- Get explicit approval before database migrations, production writes, permission changes, downtime, anything that could expose a secret, and material recurring costs. Present the impact and a safe plan, including rollback, before executing.
