import type { Metadata } from "next"
import type { ReactElement, ReactNode } from "react"

import { CommandLine } from "@/components/command-line"
import { CvPreview } from "@/components/cv-viewer"
import { JsonLd } from "@/components/json-ld"
import { BandSection } from "@/components/band-section"
import { PageHead } from "@/components/page-head"
import { proseClass } from "@/components/prose"
import { SiteFrame } from "@/components/site-frame"
import { type CvDates, cv, periodLabel, telHref } from "@/lib/cv/cv-content"
import { routeMetadata } from "@/lib/site/metadata"
import { siteOrigin } from "@/lib/site/site-constants"
import { profilePageJsonLd } from "@/lib/site/structured-data"

const headline = cv.headline
const title = `${headline} CV`
const description = cv.description
const keywords = [...cv.tools, ...cv.topics]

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

function Period({ dates }: { readonly dates: CvDates }): ReactElement {
  return <span className="label shrink-0">{periodLabel(dates)}</span>
}

function Bullets({
  items,
}: {
  readonly items: readonly string[]
}): ReactElement | null {
  return items.length === 0 ? null : (
    <ul className="mt-3 list-disc space-y-2 pl-5 text-[1rem] leading-[1.75] marker:text-ink-pale sm:text-[1.0625rem]">
      {items.map((item) => (
        <li key={item}>{item}</li>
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
    <p className="mt-1 text-[1rem] text-ink-mid italic">{text}</p>
  )
}

function Entry({
  title,
  meta,
  dates,
  heading,
  marker = false,
  children,
}: {
  readonly title: string
  readonly meta?: string
  readonly dates?: CvDates
  readonly heading: "h3" | "h4"
  readonly marker?: boolean
  readonly children: ReactNode
}): ReactElement {
  const Heading = heading
  return (
    <div className={Heading === "h3" ? "mt-8 first:mt-0" : "mt-5 first:mt-0"}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Heading
          className={
            Heading === "h3"
              ? "flex items-baseline gap-2 font-sc text-[0.8125rem] leading-[1.6] text-ink-deep"
              : "flex items-baseline gap-2 text-[1.125rem] leading-[1.5] text-ink-deep italic"
          }
        >
          {marker ? (
            <span aria-hidden="true" className="shrink-0 text-ink-mid">
              •
            </span>
          ) : null}
          {title}
        </Heading>
        {dates === undefined ? null : <Period dates={dates} />}
      </div>
      {meta === undefined ? null : (
        <p className="text-[1rem] text-ink-mid">{meta}</p>
      )}
      {children}
    </div>
  )
}

export default function CvPage(): ReactElement {
  const { contact } = cv
  return (
    <SiteFrame route="/cv">
      <JsonLd
        data={profilePageJsonLd({
          name: title,
          description,
          jobTitle: headline,
          knowsAbout: keywords,
        })}
      />
      <PageHead eyebrow="Curriculum vitae" title={cv.name} lead={headline}>
        <p className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[1rem]">
          <a className="link" href={`mailto:${contact.email}`}>
            {contact.email}
          </a>
          <a className="link whitespace-nowrap" href={telHref(contact.phone)}>
            {contact.phone}
          </a>
          <a className="link" href={contact.linkedin.url} rel="me">
            {contact.linkedin.label}
          </a>
          <span className="text-ink-mid">{contact.languages}</span>
        </p>
        <a className="action mt-10" href="/cv.pdf" download="fiona-cv.pdf">
          Download PDF
        </a>
      </PageHead>
      <BandSection id="about" heading={cv.summary.title}>
        <p className="text-[1rem] leading-[1.85] sm:text-[1.125rem]">
          {cv.summary.text}
        </p>
        <p className="font-mono text-[0.9375rem] leading-[1.7] text-ink-mid">
          {cv.tools.join(" · ")}
          <br />
          {cv.topics.join(" · ")}
        </p>
      </BandSection>
      <BandSection id="experience" heading={cv.experience.title}>
        <div className="flex flex-col gap-10">
          {cv.experience.employers.map((employer) => (
            <div
              key={employer.name}
              className="border-t border-line pt-6 first:border-t-0 first:pt-0"
            >
              <Entry
                heading="h3"
                title={employer.name}
                meta={employer.location}
                dates={employer.dates}
              >
                <Note text={employer.note} />
                <div className="mt-5 flex flex-col gap-6 border-l border-line pl-5">
                  {employer.roles.map((job) => (
                    <Entry
                      key={job.title}
                      heading="h4"
                      title={job.title}
                      marker
                      {...(job.dates === undefined ? {} : { dates: job.dates })}
                    >
                      <Note text={job.note} />
                      <Bullets items={job.bullets} />
                    </Entry>
                  ))}
                </div>
              </Entry>
            </div>
          ))}
        </div>
      </BandSection>
      <BandSection id="projects" heading={cv.projects.title}>
        <div className="flex flex-col gap-10">
          {cv.projects.entries.map((item) => (
            <div
              key={item.title}
              className="border-t border-line pt-6 first:border-t-0 first:pt-0"
            >
              <Entry heading="h3" title={item.title} marker dates={item.dates}>
                <div className="flex flex-col border-l border-line pl-5">
                  <Bullets items={item.bullets} />
                </div>
              </Entry>
            </div>
          ))}
        </div>
      </BandSection>
      <BandSection id="education" heading={cv.education.title}>
        <div className="flex flex-col gap-10">
          {cv.education.entries.map((item) => (
            <div
              key={item.title}
              className="border-t border-line pt-6 first:border-t-0 first:pt-0"
            >
              <Entry
                heading="h3"
                title={item.title}
                marker
                meta={`${item.org} · ${item.location}`}
                dates={item.dates}
              >
                <div className="flex flex-col border-l border-line pl-5">
                  <Bullets items={item.bullets} />
                </div>
              </Entry>
            </div>
          ))}
        </div>
      </BandSection>
      <BandSection id="pdf" heading="PDF version">
        <p className={proseClass}>
          Prefer a printable copy?{" "}
          <a className="link" href="/cv.pdf" download="fiona-cv.pdf">
            Download the CV as a PDF
          </a>
          .
        </p>
        <CvPreview />
        <p className={proseClass}>
          <a className="link" href="/cv.pdf.asc">
            <code>cv.pdf.asc</code>
          </a>{" "}
          is a detached OpenPGP signature over <code>cv.pdf</code> by the key{" "}
          <a className="link" href="/fiona.asc">
            <code>fiona.asc</code>
          </a>
          . After <code>gpg --import fiona.asc</code>, fetch both files and
          verify the signature:
        </p>
        <CommandLine command={verifyCvCommand} />
      </BandSection>
    </SiteFrame>
  )
}
