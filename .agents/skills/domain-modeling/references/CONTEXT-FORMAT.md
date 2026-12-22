# `CONTEXT.md` format

For most repositories, keep one root `CONTEXT.md`. Use multiple context files only when the project truly contains distinct domain contexts; then add a root `CONTEXT-MAP.md` describing them and their relationships.

## Recommended structure

```md
# <Context name>

<One or two sentences defining the scope.>

## Language

**Canonical Term**  
A concise definition of what the concept is in this domain.  
_Avoid:_ competing or ambiguous synonym
```

## Rules

- Pick one canonical term per concept.
- Keep definitions to one or two sentences.
- Add `_Avoid_` synonyms when useful.
- Include project-domain concepts, not generic programming vocabulary.
- Do not include implementation details, file paths, APIs, or temporary decisions.
- Create the file lazily when the first domain term is actually resolved.
