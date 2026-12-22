---
name: issue-library-review
description: Review the implementation of specific issues against their requirements, the relevant libraries' official documentation and established best practices, and general implementation quality. Use when the user wants to verify that issue implementations satisfy the spec while minimizing custom logic and preferring documented library APIs, patterns, and abstractions.
---

Review the implementation of the requested issues by comparing:

Issue Fit: Does the implementation satisfy the concrete issue requirements?
Library Alignment: Does it use the library's documented APIs, patterns, and abstractions instead of custom logic?
Implementation Quality: Is the resulting code correct, appropriately scoped, and maintainable?

The goal is to minimize unnecessary project-specific logic without overriding explicit issue requirements.

Process
1. Identify the implementation

Determine which changes implement the selected issues.

Prefer, in order:

commits explicitly referencing the issues
the current branch if it is clearly associated with them
a fixed point supplied by the user

When a fixed point is available, use:

git diff <fixed-point>...HEAD

and:

git log <fixed-point>..HEAD --oneline

Exclude unrelated changes where they can be identified reliably.

3. Identify relevant libraries

From the affected code and dependency manifests, determine which external libraries or frameworks materially participate in the implementation.

For each relevant library, establish:

library name
installed version or version range
APIs used by the implementation
APIs or behaviour the implementation recreates itself

Only investigate libraries relevant to the reviewed issues. Do not perform a general dependency audit.

4. Research authoritative guidance

For each relevant library, consult sources in this priority order:

documentation matching the installed version
official current documentation, when version-specific docs are unavailable
official API references
official examples, guides, migration notes, or maintainer material
well-established external best practices, only when official material does not answer the question

Prefer primary sources.

Do not recommend an API merely because it exists in the latest documentation. Confirm that it is available and appropriate for the project's installed version.

Research specifically whether the library already provides mechanisms for behaviour that the implementation currently handles through:

custom parsing or normalization
manual state synchronization
custom caching
custom retries or polling
manual lifecycle handling
custom validation
custom serialization
duplicated transformation logic
hand-written abstractions around an existing library abstraction
workarounds that documented configuration or extension points would replace

The question is not "Could this code be shorter?" but:

"Is this project implementing behaviour itself that the relevant library already owns or explicitly supports?"

5. Run three review axes

Run the following reviews independently, preferably in parallel.

A. Issue Fit

Compare the implementation directly with the selected issues.

Report only meaningful findings:

missing requirements
partially implemented requirements
behaviour contradicting the issue
incorrect interpretation of the issue
scope added without a requirement
assumptions introduced where the issue is explicit

For every finding, cite the relevant issue requirement and implementation location.

Do not criticize implementation choices here unless they affect whether the issue is fulfilled.

B. Library Alignment

Compare the implementation with the authoritative library material collected above.

Look especially for:

custom logic duplicating documented library functionality
low-level APIs where a documented higher-level abstraction fits the requirement
unsupported or discouraged usage
unnecessary wrappers around existing library abstractions
manual handling of behaviour the library already guarantees
configuration implemented as code although the library exposes configuration
missing extension points, hooks, adapters, middleware, plugins, or utilities intended for the use case
patterns that contradict official recommendations
APIs incompatible with the installed version

Every finding must contain:

implementation location
what the implementation currently does
the relevant documented library mechanism
why the library mechanism fits the issue requirement
source URL or documentation reference
confidence: high, medium, or low

Do not recommend replacing custom code merely because a library API looks similar. It must satisfy the actual issue requirement.

C. Implementation Quality

Review the implementation itself after considering both the issue and library context.

Focus on:

correctness risks
unnecessary complexity
duplicated logic
speculative abstractions
hidden coupling
inconsistent error handling
unclear ownership of responsibilities
project-specific abstractions with no demonstrated need
changes outside the issue scope

Skip purely stylistic findings that formatting, linting, or type-checking already enforce.

Prefer findings that reduce future maintenance or remove unnecessary implementation surface.

6. Detect conflicts explicitly

After the three reviews, identify cases where the sources of truth disagree.

Typical conflicts include:

the issue explicitly requires behaviour the library discourages
official library behaviour cannot satisfy an issue requirement
the issue assumes an API or behaviour unavailable in the installed version
following the library recommendation would subtly change required behaviour
existing repository architecture makes the documented library pattern impractical
an apparent "custom workaround" is necessary because of an explicit issue constraint

Do not silently resolve these conflicts.

Report them under ## Conflicts.

For each conflict state:

Issue requires
Library recommends/supports
Current implementation does
Trade-off
Recommended decision

The recommended decision may be:

keep the custom implementation
use the library mechanism
change the issue/spec
upgrade the library
investigate further

Make uncertainty explicit.

7. Prioritize findings

Prioritize findings by impact:

Critical — implementation does not satisfy the issue or is fundamentally incorrect
High — significant custom logic duplicates library functionality or introduces substantial correctness/maintenance risk
Medium — meaningful simplification or closer library alignment
Low — useful improvement with limited practical impact

Do not inflate severity merely because custom code exists.

A custom implementation is only a finding when a documented alternative is demonstrably preferable under the concrete issue requirements.

Report

Keep the final report concise.

Use this structure:

Review scope

Issues reviewed, implementation range, relevant libraries and versions.

Critical / High Findings

For each finding:

[severity] [Issue Fit | Library Alignment | Implementation] Short title

Location: file / symbol / lines
Issue: relevant requirement
Current: what the implementation does
Finding: what is wrong or unnecessarily custom
Recommended: concrete change
Evidence: issue reference and, where relevant, official documentation

If there are no Critical or High findings, say so explicitly.

Other Findings

Medium and Low findings in the same compact format.

Conflicts

Only include this section when issue requirements, library guidance, repository constraints, or implementation strategy materially conflict.

Good Uses of the Library

Briefly mention places where the implementation already uses the library appropriately, especially where custom logic was successfully avoided.

Summary

End with:

number of findings by severity
which issue requirements remain unmet, if any
which custom implementations should most clearly be replaced by library functionality
unresolved conflicts requiring a product or engineering decision
Review principles

Apply these rules throughout:

Requirements first. A library recommendation is only useful if it satisfies the issue.
Prefer documented mechanisms. Do not recreate behaviour the library already owns without a concrete reason.
Version matters. Recommendations must work with the installed library version unless an upgrade is explicitly proposed.
Primary sources first. Prefer official documentation over blogs or community conventions.
No abstraction for its own sake. Replacing custom logic with another custom wrapper is not an improvement unless it materially clarifies ownership or reduces complexity.
Report conflicts instead of hiding them. If issue requirements and library conventions disagree, make the trade-off visible.
Evidence over preference. Every recommendation to replace custom logic must be grounded in the issue requirements and documented library behaviour.
Keep working code simple. Do not recommend rewrites when the existing implementation is already the clearest way to satisfy the requirement.