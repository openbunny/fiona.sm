import { readFileSync } from "node:fs"

import { JSDOM } from "jsdom"
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs"
import { describe, expect, it } from "vitest"

import { type CvContent, cv, periodLabel } from "@/lib/cv/cv-content"
import {
  readBuildOutput,
  requireBuildOutput,
} from "@/tests/support/build-output"

function cvStrings(content: CvContent): string[] {
  const { contact, experience, projects, education } = content
  return [
    content.headline,
    contact.email,
    contact.phone,
    contact.linkedin.label,
    contact.languages,
    ...content.tools,
    ...content.topics,
    content.summary.title,
    content.summary.text,
    experience.title,
    ...experience.employers.flatMap((employer) => [
      employer.name,
      employer.location,
      periodLabel(employer.dates),
      ...(employer.note === undefined ? [] : [employer.note]),
      ...employer.roles.flatMap((job) => [
        job.title,
        ...(job.dates === undefined ? [] : [periodLabel(job.dates)]),
        ...(job.note === undefined ? [] : [job.note]),
        ...job.bullets,
      ]),
    ]),
    projects.title,
    ...projects.entries.flatMap((item) => [
      item.title,
      periodLabel(item.dates),
      ...item.bullets,
    ]),
    education.title,
    ...education.entries.flatMap((item) => [
      item.title,
      item.org,
      item.location,
      periodLabel(item.dates),
      ...item.bullets,
    ]),
  ]
}

const compact = (text: string): string => text.replaceAll(/\s+/gu, "")

async function pdfText(pdf: Uint8Array): Promise<string> {
  const task = getDocument({ data: pdf, verbosity: 0 })
  try {
    const document = await task.promise
    const pages: string[] = []
    for (let number = 1; number <= document.numPages; number++) {
      const { items } = await (await document.getPage(number)).getTextContent()
      pages.push(items.map((item) => ("str" in item ? item.str : "")).join(""))
    }
    return pages.join("")
  } finally {
    await task.destroy()
  }
}

const strings = cvStrings(cv)

describe("cv content", () => {
  it("renders every string of cv/cv.json into /cv, lowercased", () => {
    const page =
      new JSDOM(readBuildOutput("out/cv.html")).window.document.querySelector(
        "main"
      )?.textContent ?? ""
    expect(
      strings.filter((text) => !page.includes(text.toLowerCase()))
    ).toEqual([])
  })

  it("renders every string of cv/cv.json into the PDF", async () => {
    const text = compact(
      await pdfText(
        new Uint8Array(readFileSync(requireBuildOutput("out/cv.pdf")))
      )
    )
    expect(strings.filter((item) => !text.includes(compact(item)))).toEqual([])
  })
})
