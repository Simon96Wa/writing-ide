# Local issue workflow

The current issue tracker consists of Markdown files under `issues/`. Keep existing files and references in place unless a task explicitly calls for a status change. The user can explicitly choose a different workflow.

## Locations

- `issues/`: individual issues in the active work queue. When creating exactly one issue, save it here. An issue here is not automatically suitable for autonomous implementation: its type and blockers still matter.
- `issues/backlog/`: deferred issues and feature folders containing a `PRD.md` and related issues. When a PRD produces multiple issues, keep them in its feature folder until they are explicitly selected for active work.
- `issues/review/`: completed implementation issues awaiting review. Ralph moves a completed issue here after its required checks pass.
- `issues/done/`: issues whose work has been accepted as complete.
- `issues/archive/`: historical or otherwise archived issues retained for reference.

Before assigning a new issue number, inspect Markdown issues throughout `issues/` and use the next number after the highest existing numeric ticket prefix. Preserve references to parent issues and blockers when moving an issue; update affected relative links as needed.

## Handoff to Ralph

By default, Ralph selects only AFK issues directly inside `issues/`; it does not automatically select issues in backlog subdirectories, and it does not select HITL issues. Check that the selected issue is independently actionable and its blockers are resolved. To make a backlog issue eligible under the default workflow, explicitly move it to `issues/` and preserve its links and context. Alternatively, an initial prompt can explicitly specify a different scope as permitted by Ralph's instructions. Moving an issue into the active queue does not itself start an agent run.

After implementation, Ralph's existing instructions govern its checks and move to `issues/review/`. Review and any subsequent move to `issues/done/` remain separate actions.
