import type { Metadata } from "next"
import type { ReactElement } from "react"

import type { Reference } from "@/lib/content-types"

import { Paragraph, PostArticle } from "@/components/blog/post-article"
import { CommandLine } from "@/components/command-line"
import { postMetadata } from "@/lib/blog/post-metadata"

const slug = "homebrew-tap"

export const metadata: Metadata = postMetadata(slug)

const references: readonly Reference[] = [
  {
    id: "proton-cli",
    authors: "roman-16",
    year: 2026,
    title: "proton-cli",
    venue: "github.com/roman-16/proton-cli",
    url: "https://github.com/roman-16/proton-cli",
  },
  {
    id: "vencord",
    authors: "Vencord",
    year: 2026,
    title: "Vencord Installer",
    venue: "github.com/Vencord/Installer",
    url: "https://github.com/Vencord/Installer",
  },
  {
    id: "blacksmith",
    authors: "Blacksmith",
    year: 2026,
    title: "Blacksmith",
    venue: "blacksmith.sh",
    url: "https://www.blacksmith.sh",
  },
  {
    id: "pgrun",
    authors: "pgrun",
    year: 2026,
    title: "pgrun",
    venue: "pgrun.dev",
    url: "https://pgrun.dev",
  },
  {
    id: "buskill",
    authors: "BusKill",
    year: 2026,
    title: "BusKill",
    venue: "buskill.in",
    url: "https://www.buskill.in",
  },
  {
    id: "kraken-desktop",
    authors: "Kraken",
    year: 2026,
    title: "Kraken Desktop",
    venue: "kraken.com/desktop",
    url: "https://www.kraken.com/desktop",
  },
  {
    id: "homebrew",
    authors: "Homebrew",
    year: 2026,
    title: "Homebrew",
    venue: "brew.sh",
    url: "https://brew.sh/",
  },
]

export default async function HomebrewTapPage(): Promise<ReactElement> {
  return PostArticle({
    slug,
    references,
    body: (cite) => (
      <>
        <Paragraph>
          If you use CLI tools like the proton-cli {cite("proton-cli")}, Vencord{" "}
          {cite("vencord")}, Blacksmith {cite("blacksmith")}, pgrun{" "}
          {cite("pgrun")}, or desktop applications like BusKill{" "}
          {cite("buskill")} or Kraken Desktop {cite("kraken-desktop")}, you may
          have noticed that theyre not available via the default Homebrew{" "}
          {cite("homebrew")} taps.
        </Paragraph>
        <Paragraph>
          For this purpose, I have created a curated and maintained Homebrew tap
          for these and more applications to allow for cleaner declarative
          management of dependencies by reducing the volume of applications not
          managed by Homebrew.
        </Paragraph>
        <Paragraph>To use the tap, you have to tap it.</Paragraph>
        <CommandLine command="brew tap oa/tap" />
        <Paragraph>
          Then, you can install the applications you need from the tap.
        </Paragraph>
        <CommandLine command="brew install oa/tap/tickerbox-cli" />
        <Paragraph>-f</Paragraph>
      </>
    ),
  })
}
