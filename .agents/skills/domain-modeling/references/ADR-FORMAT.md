# ADR format

Store ADRs under `docs/adr/` using sequential filenames such as `0001-short-slug.md`.

## Default template

```md
# <Short decision title>

<In one to three sentences: the context, the decision, and why this choice won over meaningful alternatives.>
```

Keep ADRs short by default. Add optional sections such as Status, Considered Options, or Consequences only when they preserve information a future engineer is likely to need.

Record an ADR only if the decision is expensive to reverse, non-obvious without context, and the result of a genuine trade-off.
