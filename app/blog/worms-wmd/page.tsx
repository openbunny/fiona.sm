import type { Metadata } from "next"
import type { ReactElement } from "react"

import { Screenshot } from "@/components/blog/screenshot"
import type { Reference } from "@/lib/content-types"

import { Paragraph, PostArticle } from "@/components/blog/post-article"
import { CommandLine } from "@/components/command-line"
import { postMetadata } from "@/lib/blog/post-metadata"

const slug = "worms-wmd"

export const metadata: Metadata = postMetadata(slug)

const references: readonly Reference[] = [
  {
    id: "worms-wmd",
    authors: "Team17",
    year: 2016,
    title: "Worms W.M.D",
    venue: "store.steampowered.com",
    url: "https://store.steampowered.com/app/327030/Worms_WMD/",
  },
  {
    id: "macos-26-release-notes",
    authors: "Apple",
    year: 2025,
    title: "macOS Tahoe 26 release notes",
    venue: "developer.apple.com",
    url: "https://developer.apple.com/documentation/macos-release-notes/macos-26-release-notes",
  },
  {
    id: "wormswmd-macos-fix",
    authors: "cboyd0319",
    year: 2025,
    title: "WormsWMD-macOS-Fix",
    venue: "github.com/cboyd0319/WormsWMD-macOS-Fix",
    url: "https://github.com/cboyd0319/WormsWMD-macOS-Fix",
  },
  {
    id: "wormswmd",
    authors: "openbunny",
    year: 2026,
    title: "wormswmd",
    venue: "github.com/openbunny/wormswmd",
    url: "https://github.com/openbunny/wormswmd",
  },
]

export default async function WormsWmdPage(): Promise<ReactElement> {
  return PostArticle({
    slug,
    references,
    body: (cite) => (
      <>
        <Paragraph>
          When trying to drop into a game of Worms WMD {cite("worms-wmd")} on my
          MacBook, I ran into issues running the game, since all that was
          produced was a black screen.
        </Paragraph>
        <Paragraph>
          Some googling later, I learned about the issue being Apples legacy
          OpenGL framework, AGL, which isnt shipped by macOS 26 and 27{" "}
          {cite("macos-26-release-notes")}.
        </Paragraph>
        <Paragraph>
          Based on an existing fix {cite("wormswmd-macos-fix")}, which I found
          to be rather clunky and unstable in execution, but fully functional as
          a concept, I tasked a few agents to write a CLI tool{" "}
          {cite("wormswmd")} to apply the fixes brought to you by the authors of
          the original project {cite("wormswmd-macos-fix")}, in a more stable
          and secure manner.
        </Paragraph>
        <Paragraph>
          You can install it via Homebrew and play Worms on your ARM Mac too!
        </Paragraph>
        <CommandLine command="brew install oa/tap/wormswmd" />
        <Paragraph>
          Finally, nothing stood between my friends and I blasting each other
          off the island!
        </Paragraph>
        <Screenshot
          src="/img/18b57a57bcbefbae09c768845e08fcf75ea2ddda63249e2fe3bc9415a894facee2a4527de0c0344093c646791384375263f36451b0cf7afd803f4de308d1af23.webp"
          alt='The Worms WMD results screen after a round: "Kevin was worm of the round", "Lordy Lordy wins the cockroach award", "Lordy Lordy was hiding under the bed sheets", "Lordy Lordy was a total burden" and "Enhanced Interrogation Technique team was most precise".'
          width={1440}
          height={810}
          caption="Old screenshot, I didnt win this time"
        />
        <Paragraph>-f</Paragraph>
      </>
    ),
  })
}
