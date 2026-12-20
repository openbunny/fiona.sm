import { z } from "zod"

import source from "@/cv/cv.json"

const text = z.string().min(1)

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/u)

const dates = z.union([
  z.strictObject({ start: month, end: month.nullable() }),
  z.strictObject({ label: text }),
])

const bullets = z.array(text)

const entry = z.strictObject({
  title: text,
  dates,
  spaceAbovePt: z.number().positive().optional(),
  bullets,
})

const schoolEntry = entry.extend({
  org: text,
  location: text,
})

const cvSchema = z.strictObject({
  name: text,
  headline: text,
  description: text,
  pgp: z.string().regex(/^[0-9A-F]{40}$/u),
  contact: z.strictObject({
    email: z.email(),
    phone: z.string().regex(/^\+[0-9 -]+$/u),
    linkedin: z.strictObject({
      url: z.url({ protocol: /^https$/u }),
      label: text,
    }),
    languages: text,
  }),
  tools: z.array(text).min(1),
  topics: z.array(text).min(1),
  summary: z.strictObject({
    title: text,
    text,
  }),
  experience: z.strictObject({
    title: text,
    employers: z.array(
      z.strictObject({
        name: text,
        location: text,
        dates,
        note: text.optional(),
        roles: z
          .array(
            z.strictObject({
              title: text,
              dates: dates.optional(),
              note: text.optional(),
              bullets,
            })
          )
          .min(1),
      })
    ),
  }),
  projects: z.strictObject({
    title: text,
    entries: z.array(entry),
  }),
  education: z.strictObject({
    title: text,
    entries: z.array(schoolEntry),
  }),
})

export type CvContent = z.infer<typeof cvSchema>
export type CvDates = z.infer<typeof dates>

export function parseCv(value: unknown): CvContent {
  return cvSchema.parse(value)
}

export const cv = parseCv(source)

const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const

function monthLabel(value: string): string {
  const [year, index] = value.split("-")
  return `${monthNames[Number(index) - 1] ?? ""} ${year ?? ""}`
}

export function periodLabel(value: CvDates): string {
  if ("label" in value) return value.label
  const end = value.end === null ? "Present" : monthLabel(value.end)
  return `${monthLabel(value.start)} – ${end}`
}

export function telHref(phone: string): string {
  return `tel:${phone.replaceAll(/[ -]/gu, "")}`
}
