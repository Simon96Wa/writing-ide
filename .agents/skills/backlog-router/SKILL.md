---
name: backlog-router
description: "Route a rough product or engineering request into either a small backlog issue or a clarified feature PRD. Use when the user gives an unstructured request and wants the appropriate backlog artifact without choosing the planning workflow."
---

# Backlog Router

Turn a rough request into the smallest appropriate backlog artifact. The user can always explicitly choose a different workflow; follow that choice.

First, inspect the relevant repository behavior, domain vocabulary, ADRs, and existing backlog items. Discover repository facts rather than asking about them.

## Feasibility assessment

Before selecting a route, always give a short, project-specific assessment based on the repository inspection. State:

- **Machbarkeit:** feasible, feasible with identified risks, or currently blocked; name the concrete dependency, constraint, or missing decision when relevant.
- **Komplexität:** low, medium, or high. Base it on affected bounded contexts and interfaces, integration or data changes, test impact, and unresolved material decisions—not on an unsupported time estimate.
- **Why:** one concise sentence identifying the most important evidence from the project.

This assessment is an initial planning signal, not a delivery promise. Update it if the grilling session reveals material new information.

## Route a clear, narrow request to an issue

Use `$to-issues` when all of the following are true:

- The request has one well-bounded, independently useful outcome.
- Its user-visible behavior and acceptance criteria are apparent from the request and existing code.
- It introduces no material product, domain, UX, data, or architectural decision.
- Any reasonable implementation detail can be settled from the repository.

Use `$to-issues`, including its vertical-slice review and required user approval before publication. Place the approved Markdown issue according to the [local issue workflow](../to-issues/issue-workflow.md). Keep follow-up questions to the minimum required by that skill.

## Route a feature or ambiguous request to a PRD

Use `$grill-with-docs` when the request is a new feature, spans multiple vertical slices, has material unknowns or trade-offs, changes domain language or a system boundary, or cannot safely meet every condition for the direct-issue route.

Do not guess material decisions. Let `$grill-with-docs` resolve them one question at a time, update domain documentation where warranted, and obtain confirmation of shared understanding. Then use `$to-prd` to create `PRD.md` in a new, clearly named folder under `issues/backlog`.

While preparing the PRD, apply `$tdd`'s planning principles: describe externally observable behaviors, choose high-level test seams, and record the important test priorities. `$tdd`'s red-green-refactor loop begins only when implementation is later authorized; do not implement while creating the PRD.

## Decision rule

When uncertain between routes, choose the PRD route. A short question is preferable to publishing an issue that hides an unresolved decision. Before beginning the selected workflow, report the feasibility assessment, selected route, and reason concisely.
