// cspell:ignore selfclosing
import html5 from "html-validate/elements/html5"
import { recommended } from "html-validate/presets"

export default [
  { elements: [html5] },
  recommended,
  {
    name: 'react serialises charSet, dateTime, fetchPriority, noModule and srcSet in camelCase and every boolean or empty attribute as name=""',
    rules: {
      "attr-case": ["error", { style: ["lowercase", "camelcase"] }],
      "attribute-boolean-style": ["error", { style: "empty" }],
      "attribute-empty-style": ["error", { style: "empty" }],
      "void-style": ["error", { style: "selfclosing" }],
    },
  },
  {
    name: "ids follow the html standard, no whitespace: react's _R_ script and the published dotted citation anchors such as ref-openssh-10.6 stay valid",
    rules: { "valid-id": ["error", { relaxed: true }] },
  },
  {
    name: "the csp forbids an inline white-space style, so tailwind's whitespace-nowrap class keeps a telephone number on one line",
    rules: {
      "tel-non-breaking": ["error", { ignoreClasses: ["whitespace-nowrap"] }],
    },
  },
  {
    name: "long-title counts react's &#x27; for the apostrophe as six characters; the decoded title is 69",
    files: ["out/blog/openbunny-bulk-release.html"],
    rules: { "long-title": ["error", { maxlength: 75 }] },
  },
  {
    name: "email-signature fragment: no doctype, and inline style is the only styling mail clients keep",
    files: ["signature.html"],
    rules: { "doctype-html": "off", "no-inline-style": "off" },
  },
]
