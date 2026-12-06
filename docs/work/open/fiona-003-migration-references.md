# Restore the migration article’s bibliography targets

- ID: fiona-003
- Type: bug
- Priority: normal
- Status: blocked
- Assignee: owner
- Updated: 2026-12-06

## Purpose

Readers following a citation in the earlier migration article should reach
the corresponding bibliography entry.

## Dependencies

None.

## Acceptance

- [x] Every citation in the exported migration article resolves to its bibliography entry.
- [x] Verify the resulting article text against its signed digest and retain the archived revision.

## Current position

Implemented in the working tree for the owner's commit. Delete this item
once that commit lands. The owner chose to keep the numbers published in
the signed text, so the page pins them in `citationNumbering`.

## Evidence

`Cite` in `@openbunny/react` 0.3.1 numbers a citation when React renders it,
and `References` reads the registry when it renders. In the server render,
19 of the migration article's 25 cited sources rendered after the
bibliography; their numbers and occurrence ordinals also followed render
order, and the signed revision `ce4839cb…` carries those numbers.
`PostArticle` now collects every citation while it builds the body
(`lib/blog/citation-collector.ts`, `components/blog/post-article.tsx`); the
architecture note describes the contract.

## Verification

Passed on 2026-12-06 in the Nix runner: the export lists 25 of 25 entries;
`bun run manifest verify` reports every post matching the signed manifest;
the six `<article>` elements match the baseline export except the migration
article's `cite-*` anchor ids, which now follow document order;
`tests/unit/reference-graph.build-output.test.ts` fails on the baseline
export and passes on the corrected one; the render-order regression in
`components/blog/post-article.test.tsx` passes.
