import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"

import { parseIsoDate } from "@/lib/iso-date"

const archiveName = /^(\d{4}-\d{2}-\d{2})\.asc$/
const archiveKeyPattern = /^(\d{4}-\d{2}-\d{2})\.key\.asc$/
const defaultDirectory = join(process.cwd(), "public/canary")

export type CanaryArchive = {
  readonly signedOn: string
  readonly href: string
  readonly filePath: string
  readonly keyPath: string | undefined
}

export function archiveKeyName(signedOn: string): string {
  return `${signedOn}.key.asc`
}

export function listCanaryArchives(
  directory = defaultDirectory
): CanaryArchive[] {
  if (!existsSync(directory)) {
    return []
  }

  const names = new Set(readdirSync(directory))
  const archives: CanaryArchive[] = []

  for (const name of [...names].sort()) {
    const keyDate = archiveKeyPattern.exec(name)?.[1]
    if (keyDate !== undefined) assertCalendarDate(keyDate, name, directory)

    const signedOn = archiveName.exec(name)?.[1]
    if (signedOn === undefined) continue
    assertCalendarDate(signedOn, name, directory)

    const keyName = archiveKeyName(signedOn)
    archives.push({
      signedOn,
      href: `/canary/${signedOn}.asc`,
      filePath: join(directory, name),
      keyPath: names.has(keyName) ? join(directory, keyName) : undefined,
    })
  }

  archives.sort((left, right) => right.signedOn.localeCompare(left.signedOn))
  return archives
}

export function unexpectedCanaryEntries(
  directory = defaultDirectory
): string[] {
  if (!existsSync(directory)) {
    return []
  }

  const entries = readdirSync(directory, { withFileTypes: true })
  const names = new Set(entries.map((entry) => entry.name))
  const unexpected: string[] = []

  for (const entry of [...entries].sort((left, right) =>
    left.name.localeCompare(right.name)
  )) {
    if (!entry.isFile()) {
      unexpected.push(`${entry.name} is not a regular file`)
      continue
    }

    const keyDate = archiveKeyPattern.exec(entry.name)?.[1]
    if (keyDate !== undefined) {
      if (!names.has(`${keyDate}.asc`)) {
        unexpected.push(
          `${entry.name} has no statement ${keyDate}.asc beside it`
        )
      }
      continue
    }

    if (!archiveName.test(entry.name)) {
      unexpected.push(
        `${entry.name} is neither a dated statement nor its key archive`
      )
    }
  }

  return unexpected
}

function assertCalendarDate(
  isoDate: string,
  name: string,
  directory: string
): void {
  try {
    parseIsoDate(isoDate)
  } catch {
    throw new Error(
      `Invalid archive date ${isoDate}: ${join(directory, name)} is not a calendar date`
    )
  }
}
