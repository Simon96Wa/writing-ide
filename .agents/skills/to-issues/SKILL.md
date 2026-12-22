---
name: to-issues
description: Break a plan, spec, or PRD into independently-grabbable issues on the project issue tracker using tracer-bullet vertical slices. Use when user wants to convert a plan into issues, create implementation tickets, or break down work into issues.
---

# To Issues

Break a plan into independently-grabbable issues using vertical slices (tracer bullets).

## Process

### 1. Gather context

Work from whatever is already in the conversation context. If the user passes an issue reference (issue number, URL, or path) as an argument, fetch it from the issue tracker and read its full body and comments.

### 2. Explore the codebase

Explore the codebase to understand the current state of the code. Issue titles and descriptions should use the project's domain glossary vocabulary, and respect ADRs in the area you're touching.

Before proposing new implementation logic, inspect relevant installed libraries, their currently available APIs, and existing project components, utilities, and boundaries for equivalent or adjacent capabilities. Prefer extending or composing these established capabilities over introducing duplicate custom logic. If custom logic is necessary, record why the existing capability cannot meet the need in the issue.

For each slice, include the removal of code, exports, mocks, fixtures, and tests made obsolete by the change. Preserve coverage for surviving behavior and compatibility boundaries.

### 3. Draft vertical slices

Break the plan into **tracer bullet** issues. Each issue is a thin vertical slice that cuts through ALL integration layers end-to-end, NOT a horizontal slice of one layer.

Slices may be 'HITL' or 'AFK'. HITL slices require human interaction, such as an architectural decision or a design review. AFK slices can be implemented and merged without human interaction. Prefer AFK over HITL where possible.

<vertical-slice-rules>
- Each slice delivers a narrow but COMPLETE path through every layer (schema, API, UI, tests)
- A completed slice is demoable or verifiable on its own
- Prefer many thin slices over few thick ones
</vertical-slice-rules>

### 4. Quiz the user

Present the proposed breakdown as a numbered list. For each slice, show:

- **Title**: short descriptive name
- **Type**: HITL / AFK
- **Blocked by**: which other slices (if any) must complete first
- **User stories covered**: which user stories this addresses (if the source material has them)
- **Recommended LLM reasoning**: which LLM model and reasoning effort is recommended for this slice

Ask the user:

- Does the granularity feel right? (too coarse / too fine)
- Are the dependency relationships correct?
- Should any slices be merged or split further?
- Are the correct slices marked as HITL and AFK?

Iterate until the user approves the breakdown.

### 5. Publish the issues to the issue tracker

For each approved slice, publish a new issue to the issue tracker. Use the issue body template below. Apply the `needs-triage` triage label so each issue enters the normal triage flow.

Before assigning an issue number, inspect every Markdown issue under `issues/`, including its subdirectories, and determine the highest existing numeric ticket prefix. Assign new tickets sequentially from that number so their filenames and references follow the established numbering.

#### Local file placement

Follow the [local issue workflow](issue-workflow.md) for placement, status directories, and handoff to Ralph.

Publish issues in dependency order (blockers first) so you can reference real issue identifiers in the "Blocked by" field.

<issue-template>
## Parent

A reference to the parent issue on the issue tracker (if the source was an existing issue, otherwise omit this section).

## Type

AFK or HITL, as approved during the breakdown review.

## What to build

A concise description of this vertical slice. Describe the end-to-end behavior, not layer-by-layer implementation.

## Acceptance criteria

- [ ] Criterion 1
- [ ] Criterion 2
- [ ] Criterion 3

## Offline behavior

- [ ] Locally usable parts work without network connectivity or a server.
- [ ] Server-dependent actions use the central `connectivity/capabilities` boundary.
- [ ] Offline mode triggers no silent requests and does not cache workspace or user data without explicit control.
- [ ] Offline, reconnection, and server-unavailable states are tested.

## Existing capabilities

- Inspected libraries and project abstractions: ...
- Reusable APIs, components, or utilities: ...
- Custom logic is necessary because: ...

## Recommended LLM reasoning

- Model: GPT-5.6 Terra
- Reasoning effort: low, medium, high, xhigh, etc.

## Blocked by

- A reference to the blocking ticket (if any)

Or "None - can start immediately" if no blockers.

</issue-template>

Do NOT close or modify any parent issue.
