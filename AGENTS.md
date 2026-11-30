# Renovamed — agent instructions

## Graphify (development only)
- Read `docs/GRAPHIFY.md` before building or querying the local graph.
- For architecture and impact analysis, consult a fresh local Graphify graph when available, then verify relevant source code, migrations, and tests. Inferred edges are not proof.
- Use code-only, offline extraction; do not index secrets, clinical data, live databases or patient documents. Do not upload code or graphs to external Graphify services.
- If the graph is absent, stale or unavailable, inspect the source directly. Do not make Graphify a runtime or CI prerequisite.

## Production activation
- Preserve the frozen MVP scope and existing architecture. Read `docs/RELEASE-MVP-V1.md`, `docs/GATE-A-ACTIVATION-STEPS.md`, `docs/SECURITY.md` and `docs/PENDENCIAS.md`.
- Never rewrite applied migrations or weaken RLS, RBAC, MFA, audit or clinical safety rules. Clinical decisions remain human. No real patient data or production deployment without explicit authorization and required approvals.
