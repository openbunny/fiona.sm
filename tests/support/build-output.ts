import { existsSync, readFileSync } from "node:fs"

import { buildStampProblem } from "@/lib/build/build-stamp"

export function requireBuildOutput(path: string): string {
  if (!existsSync(path)) {
    throw new Error(
      `${path} does not exist. This test reads a production build's output, so it has nothing to check without one: run \`bun run build\` first. In \`bun run check\` and in CI a build always precedes it, so a missing build is a real failure rather than a reason to skip.`
    )
  }

  const problem = buildStampProblem(process.cwd())
  if (problem !== undefined) {
    throw new Error(problem)
  }

  return path
}

export const readBuildOutput = (path: string): string =>
  readFileSync(requireBuildOutput(path), "utf8")
