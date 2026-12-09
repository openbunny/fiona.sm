import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { execa } from "execa"

import { writeFileAtomically } from "@/lib/atomic-write"
import { executablePath } from "@/lib/executable-path"
import { pdfLinkPages } from "@/lib/publish/pdf-links"

export const cvPdfPath = "public/cv.pdf"

const veraPdfFlavours = { "a-2a": "2a", "ua-1": "ua1" } as const

export type CvStamp = {
  readonly commit: string
  readonly committedAt: number
  readonly dirty: boolean
}

export const stampLabel = ({ commit, dirty }: CvStamp) =>
  `${commit.slice(0, 12)}${dirty ? "-dirty" : ""}`

const git = async (root: string, ...args: string[]) =>
  (await execa(executablePath("git"), args, { cwd: root })).stdout

export async function cvStamp(root: string): Promise<CvStamp> {
  if ((await git(root, "rev-parse", "--is-shallow-repository")) !== "false") {
    throw new Error(
      "The CV is stamped with the last commit that changed cv/, which a shallow clone cannot identify. Fetch the full history (`git fetch --unshallow`, or `fetch-depth: 0` in actions/checkout)."
    )
  }
  const [commit, committedAt] = (
    await git(root, "log", "-1", "--format=%H %ct", "--", "cv/")
  ).split(" ")
  if (commit === undefined || committedAt === undefined) {
    throw new Error(
      "No commit changes cv/, so the CV has no stamp commit. Commit cv/ before building the CV."
    )
  }
  return {
    commit,
    committedAt: Number(committedAt),
    dirty: (await git(root, "status", "--porcelain", "--", "cv/")) !== "",
  }
}

export async function buildCv(
  root: string
): Promise<{ readonly pdf: Uint8Array; readonly stamp: CvStamp }> {
  const stamp = await cvStamp(root)
  const work = await mkdtemp(join(tmpdir(), "cv-"))
  try {
    const file = join(work, "cv.pdf")
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !name.startsWith("TYPST_"))
    )
    const typst = await execa(
      executablePath("typst"),
      [
        "compile",
        "--root",
        "cv",
        "--ignore-system-fonts",
        "--pdf-standard",
        Object.keys(veraPdfFlavours).join(","),
        "--input",
        `commit=${stampLabel(stamp)}`,
        "cv/cv.typ",
        file,
      ],
      {
        cwd: root,
        env: { ...env, SOURCE_DATE_EPOCH: String(stamp.committedAt) },
        extendEnv: false,
        reject: false,
      }
    )
    if (typst.exitCode !== 0 || typst.stderr !== "") {
      throw new Error(
        `typst compile cv/cv.typ failed or warned; the CV build admits no diagnostic:\n${typst.stderr}`
      )
    }
    const pdf = await readFile(file)
    const linked = await pdfLinkPages(new Uint8Array(pdf))
    if (linked.length > 0) {
      throw new Error(
        `The CV carries link annotations on page ${linked.join(", ")}; it must carry no clickable link.`
      )
    }
    await Promise.all(
      Object.entries(veraPdfFlavours).map(async ([standard, flavour]) => {
        const report = await execa(
          executablePath("verapdf"),
          ["--flavour", flavour, "--format", "text", file],
          { all: true, reject: false }
        )
        if (report.exitCode !== 0 || !/^PASS /mu.test(report.stdout)) {
          throw new Error(
            `veraPDF rejects the CV as PDF/${standard.toUpperCase()}:\n${report.all}`
          )
        }
      })
    )
    await writeFileAtomically(join(root, cvPdfPath), pdf)
    return { pdf, stamp }
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}
