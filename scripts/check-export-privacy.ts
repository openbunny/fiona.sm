import { exportPrivacyProblems } from "@/lib/site/export-privacy"

const [directory] = process.argv.slice(2)
if (!directory) {
  console.error("usage: check-export-privacy <directory>")
  process.exit(2)
}

const problems = await exportPrivacyProblems(directory)
for (const { path, reason } of problems) {
  console.error(`${directory}/${path}: ${reason}`)
}
if (problems.length > 0) {
  console.error(
    `${String(problems.length)} file(s) in ${directory} must not be published; nothing was deployed from this build`
  )
  process.exit(1)
}
