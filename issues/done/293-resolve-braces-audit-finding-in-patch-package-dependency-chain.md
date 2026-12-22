# Resolve Braces Audit Finding in Patch Package Dependency Chain

## Type

AFK

## What to build

Resolve the four high-severity `npm audit` findings that remain after the reported `npm audit fix` run for GHSA-vfj7-8cjw-p6xm. The affected dependency chain is `patch-package` → `find-yarn-workspace-root` → `micromatch` → `braces`. Keep the pinned PDF.js worker patch applied after a clean install so PDF highlight text extraction continues to work. Reconcile `ACKNOWLEDGMENTS.md` with any changed direct dependency versions or licenses after the dependency update.

## Acceptance criteria

- [x] Recheck the current `npm audit` report and dependency chain in `app/`; the resolved installation no longer reports GHSA-vfj7-8cjw-p6xm for `braces`, `micromatch`, `find-yarn-workspace-root`, or `patch-package`. Record any unrelated remaining findings separately.
- [x] Choose a compatible upstream dependency update or replacement for the patch application workflow. Do not apply `npm audit fix --force` without checking its proposed `patch-package@6.0.7` downgrade and validating the resulting installation.
- [x] A clean `npm ci` still applies `app/patches/pdfjs-dist+6.3.289.patch`, and the focused PDF highlight extraction regression passes. Remove any package, script, patching code, or obsolete coverage displaced by the chosen solution.
- [x] Run the relevant dependency, typecheck, build, and focused PDF tests. Update `ACKNOWLEDGMENTS.md` when direct installed dependency versions or licenses change, using installed package metadata as its source.

## Offline behavior

- [x] Installation may require the npm registry; the installed app and PDF workflows retain their existing offline behavior and add no runtime network dependency.

## Implementation record

- **Key decisions:** The installed `patch-package@8.0.1` pulled in `find-yarn-workspace-root` → `micromatch` → vulnerable `braces`. GHSA-vfj7-8cjw-p6xm had no patched `braces` version. I tested the audit-suggested `patch-package@6.0.7` downgrade without `npm audit fix --force`; it removed this chain but increased reported vulnerabilities from 7 to 13 through older dependencies. The final solution removes `patch-package` and applies the one existing PDF.js patch with Git's supported `apply` command during `postinstall`. A reverse check makes repeated installs safe; `--directory=app` targets the actual `app/node_modules` files.
- **Files changed:** `app/package.json`, `app/package-lock.json`, `ACKNOWLEDGMENTS.md`, and this issue. The PDF.js patch and its focused regression remain unchanged. The acknowledgments entry for removed direct dependency `patch-package@8.0.1` was deleted; its installed package metadata reported MIT.
- **Verification:** `npm ci --offline --no-audit` applied both worker hunks from a clean installation; the focused `pdf-fixtures.test.ts` integration suite passed (5 tests), as did all 632 app tests, typecheck, lint (73 existing warnings within the 75-warning gate), and production build. `npm audit` now reports 3 unrelated high-severity findings: `brace-expansion`, `source-map-js`, and `undici`. The four findings in this issue are gone.
- **Notes for next iteration:** Git must be available when running `npm ci` for the app. The three unrelated audit findings remain for separate dependency work. No runtime dependency or new PDF state path was added.

## Existing capabilities

- Inspected libraries and project abstractions: `app/package.json` uses `patch-package@^8.0.1` in `postinstall`; the lockfile resolves `patch-package@8.0.1`, `find-yarn-workspace-root@2.0.0`, `micromatch@4.0.8`, and `braces@3.0.3`. The reported `npm audit fix` leaves four high-severity findings in this chain, while `npm audit fix --force` proposes `patch-package@6.0.7`. The [GitHub advisory](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) currently lists no patched `braces` version.
- Reusable APIs, components, or utilities: the existing `postinstall` script and `app/patches/pdfjs-dist+6.3.289.patch` own patch application; `ACKNOWLEDGMENTS.md` lists installed direct dependencies and licenses; existing PDF highlight extraction tests cover the patched behavior.
- Custom WritingIDE logic is necessary because the project's PDF.js worker patch must survive any change to the dependency patching tool. Prefer a supported upstream dependency solution over local mitigation code.

## Recommended LLM reasoning

- Model: gpt-6-sol
- Reasoning effort: medium

## Blocked by

None - can start immediately.

## Labels

- needs-triage
- dependencies
- security
- pdf
