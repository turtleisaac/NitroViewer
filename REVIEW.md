# REVIEW.md: NitroViewer

## Project
Web (TypeScript) and desktop viewer/editor for Nintendo DS ROMs, powered by Nds4j. Everything runs on the
user's device; nothing is uploaded.

## Hard rules (violations are blocking)
- NitroViewer must not encode how a game renders something. The gamedb only knows file pairings (and display
  parameters for a pairing, e.g. NCGR render size or SPA preview rate, passed to general Nds4j options). Game
  rendering setups (an overlay's camera, effect timing) belong in neither NitroViewer nor Nds4j.
- General DS-format parsing belongs in Nds4j, not re-implemented here.
- No upload or network exfiltration of ROM data; privacy promise is "nothing is uploaded".
- ROM contents are untrusted: sizes/offsets/counts bounds-checked; no unbounded allocations from file values.

## What to look for
- TypeScript: typed-array bounds, little-endian `DataView` reads, signedness, off-by-one in slices.
- Memory/perf on large ROMs (copying whole buffers, leaks of object URLs/WebGL resources).
- Edits written back correctly (round-trip) when editing is supported.
- Tests (unit/e2e) that actually exercise changed behavior.

## Don't flag
- Style/formatting (see `.cursor/rules/ts-style.mdc`, `java-style.mdc`), generated/bundled files, pre-existing code.

## Nits
review-nits: off
