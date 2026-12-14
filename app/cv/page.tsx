import type { Metadata } from "next"
import type { ReactElement, ReactNode } from "react"

import { CommandLine } from "@/components/command-line"
import { CvPreview } from "@/components/cv-viewer"
import { JsonLd } from "@/components/json-ld"
import { SiteBar } from "@/components/site-bar"
import { SiteFooter } from "@/components/site-footer"
import { type CvDates, cv, periodLabel, telHref } from "@/lib/cv/cv-content"
import { routeMetadata } from "@/lib/site/metadata"
import { siteOrigin } from "@/lib/site/site-constants"
import { PageShell } from "@openbunny/react"
import { profilePageJsonLd } from "@/lib/site/structured-data"

const lower = (text: string): string => text.toLowerCase()

const headline = lower(cv.headline)
const title = `${headline} cv`
const description = lower(cv.description)
const keywords = [...cv.tools, ...cv.topics].map(lower)

const verifyCvCommand = `curl -fsS --fail-early -O ${siteOrigin}/cv.pdf -O ${siteOrigin}/cv.pdf.asc && gpg --verify cv.pdf.asc cv.pdf`

export const metadata: Metadata = {
  ...routeMetadata({
    title,
    description,
    path: "/cv",
    alternateTypes: { "application/pdf": "/cv.pdf" },
  }),
  keywords,
}

function Section({
  id,
  title,
  children,
}: {
  readonly id: string
  readonly title: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="border-t border-line pt-5 first:border-t-0 first:pt-0"
    >
      <h2 id={`${id}-heading`} className="mb-5 font-display text-xl">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Period({ dates }: { readonly dates: CvDates }): ReactElement {
  return (
    <span className="font-mono text-xs text-muted">
      {lower(periodLabel(dates))}
    </span>
  )
}

function Bullets({
  items,
}: {
  readonly items: readonly string[]
}): ReactElement | null {
  return items.length === 0 ? null : (
    <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed">
      {items.map((item) => (
        <li key={item}>{lower(item)}</li>
      ))}
    </ul>
  )
}

function Note({
  text,
}: {
  readonly text: string | undefined
}): ReactElement | null {
  return text === undefined ? null : (
    <p className="mt-1 text-sm text-muted">{lower(text)}</p>
  )
}

function Entry({
  title,
  meta,
  dates,
  heading,
  children,
}: {
  readonly title: string
  readonly meta?: string
  readonly dates?: CvDates
  readonly heading: "h3" | "h4"
  readonly children: ReactNode
}): ReactElement {
  const Heading = heading
  return (
    <div className={Heading === "h3" ? "mt-8 first:mt-0" : "mt-5 first:mt-0"}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Heading
          className={
            Heading === "h3"
              ? "font-display text-lg font-bold"
              : "font-display font-bold"
          }
        >
          {lower(title)}
        </Heading>
        {dates === undefined ? null : <Period dates={dates} />}
      </div>
      {meta === undefined ? null : (
        <p className="text-sm text-muted">{lower(meta)}</p>
      )}
      {children}
    </div>
  )
}

export default function CvPage(): ReactElement {
  const { contact } = cv
  return (
    <PageShell>
      <JsonLd
        data={profilePageJsonLd({
          name: title,
          description,
          jobTitle: headline,
          knowsAbout: keywords,
        })}
      />
      <SiteBar route="/cv" />
      <main id="main" className="mt-8">
        <header className="border-b border-line pb-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="mb-2 font-mono text-xs text-muted">
                curriculum vitae
              </p>
              <h1 className="font-display text-[clamp(2rem,9vw,3.25rem)] leading-tight">
                {lower(cv.name)}
              </h1>
              <p className="mt-2 text-lg">{headline}</p>
            </div>
            <a
              className="link inline-flex border border-line px-3 py-2 font-mono text-xs no-underline hover:underline"
              href="/cv.pdf"
              download="fiona-cv.pdf"
            >
              download pdf ↓
            </a>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 font-mono text-xs">
            <a className="link" href={`mailto:${contact.email}`}>
              {contact.email}
            </a>
            <a className="link whitespace-nowrap" href={telHref(contact.phone)}>
              {contact.phone}
            </a>
            <a className="link" href={contact.linkedin.url}>
              {contact.linkedin.label}
            </a>
            <span>{lower(contact.languages)}</span>
          </div>
        </header>

        <div className="mt-8 flex flex-col gap-10">
          <Section id="about" title={lower(cv.summary.title)}>
            <p className="leading-relaxed">{lower(cv.summary.text)}</p>
            <p className="mt-4 font-mono text-xs leading-relaxed text-muted">
              {cv.tools.map(lower).join(" · ")}
              <br />
              {cv.topics.map(lower).join(" · ")}
            </p>
          </Section>

          <Section id="experience" title={lower(cv.experience.title)}>
            {cv.experience.employers.map((employer) => (
              <Entry
                key={employer.name}
                heading="h3"
                title={employer.name}
                meta={employer.location}
                dates={employer.dates}
              >
                <Note text={employer.note} />
                <div className="mt-3">
                  {employer.roles.map((job) => (
                    <Entry
                      key={job.title}
                      heading="h4"
                      title={job.title}
                      {...(job.dates === undefined ? {} : { dates: job.dates })}
                    >
                      <Note text={job.note} />
                      <Bullets items={job.bullets} />
                    </Entry>
                  ))}
                </div>
              </Entry>
            ))}
          </Section>

          <Section id="projects" title={lower(cv.projects.title)}>
            {cv.projects.entries.map((item) => (
              <Entry
                key={item.title}
                heading="h3"
                title={item.title}
                dates={item.dates}
              >
                <Bullets items={item.bullets} />
              </Entry>
            ))}
          </Section>

          <Section id="education" title={lower(cv.education.title)}>
            {cv.education.entries.map((item) => (
              <Entry
                key={item.title}
                heading="h3"
                title={item.title}
                meta={`${item.org} · ${item.location}`}
                dates={item.dates}
              >
                <Bullets items={item.bullets} />
              </Entry>
            ))}
          </Section>

          <section
            className="border-t border-line pt-5"
            aria-labelledby="pdf-heading"
          >
            <h2 id="pdf-heading" className="font-display text-xl">
              pdf version
            </h2>
            <p className="mt-2 text-sm leading-relaxed">
              prefer a printable copy?{" "}
              <a className="link" href="/cv.pdf" download="fiona-cv.pdf">
                download the cv as a pdf
              </a>
              .
            </p>
            <CvPreview />
            <p className="mt-4 text-sm leading-relaxed">
              <a className="link" href="/cv.pdf.asc">
                <code>cv.pdf.asc</code>
              </a>{" "}
              is a detached openpgp signature over <code>cv.pdf</code> by the
              key{" "}
              <a className="link" href="/fiona.asc">
                <code>fiona.asc</code>
              </a>
              . after <code>gpg --import fiona.asc</code>, fetch both files and
              verify the signature:
            </p>
            <div className="mt-3">
              <CommandLine command={verifyCvCommand} />
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </PageShell>
  )
}
