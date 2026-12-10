# ADR-004: Monorepo and shared Zod schemas

**Status:** accepted, 3 Dec 2026. **Author:** Naida

## Problem

The frontend and the backend must agree on the shape of the data (what a valid report is, what an error
looks like). If each side writes its own rules, they quickly drift apart: the form lets through something
the server rejects, or the other way around.

## Decision

One repository with three npm workspaces: `apps/web`, `apps/api` and `packages/shared`.
`packages/shared` holds the Zod schemas (`NovaPrijavaSema`, `PotpisSema`, `LokacijaSema`) and the response types.
The form uses them through `zodResolver`, and the server through `Sema.parse(req.body)`.

## Alternatives

- **Two separate repositories:** every schema change needs two PRs and a package release. Too much for 3 people and 4 weeks.
- **Validation only on the server:** users see errors only after submitting, so the form is slower and worse.
- **Turborepo / Nx:** useful in large projects; here they would be one more thing to explain.

## Consequences

- One change (e.g. a title of at least 5 characters) applies to the form and the server at once.
- `shared` is not built: both Vite and tsx read the TypeScript directly from `src/index.ts`.
- The server **always** validates again, because requests can be sent without the form (Postman, the console).
