# Port the CV PDF to the Thalassa style

- ID: fiona-016
- Type: task
- Priority: low
- Status: paused
- Assignee: owner
- Updated: 2026-12-20

## Purpose

The site adopted the Thalassa look in commit 9acbf4d (navy ink on paper,
Marcellus and Cormorant Garamond, sentence case), while the CV PDF that
`bun run build:cv` compiles from `cv/cv.typ` and `cv/template.typ` keeps its
earlier black-and-white layout. The intended result is a PDF whose typography
and hierarchy match `/cv`, within the constraints of AGENTS.md §13: one page,
black and white, no clickable links, PDF/A-2a and PDF/UA-1 conformance.

## Dependencies

None.

## Acceptance

- [ ] The owner resumes the item and confirms whether "black and white" in
      AGENTS.md §13 still holds for the new style.
- [ ] `just build-cv` renders a one-page PDF in the new style that passes the
      veraPDF and link checks of `bun run build:cv`.
- [ ] The owner signs the new build with `bun run cv sign`.

## Current position

Paused by the owner on 2026-12-20 when the standards review asked whether
printed output should change. Nothing is designed or implemented. Next action
on resume: compare `cv/template.typ` with `app/cv/page.tsx` and list the
typographic differences.

## Evidence

None collected.

## Verification

Pending: `just build-cv`, `bun run build:cv` (veraPDF PDF/A-2a and PDF/UA-1),
`tests/unit/cv-content.build-output.test.ts`, and the owner's signature.
