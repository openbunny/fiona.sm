/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { PostPlate } from "@/components/blog/post-plate"

const fixtureArtwork = {
  animatedSrc: "/post-art/with-art.gif",
  staticSrc: "/post-art/with-art-static.png",
  width: 400,
  height: 300,
}

afterEach(() => {
  cleanup()
})

describe("PostPlate", () => {
  it("renders the declared artwork, swapping to its still frame under reduced motion", () => {
    const { container } = render(<PostPlate artwork={fixtureArtwork} />)

    const images = [...container.querySelectorAll("picture > img")]
    expect(images).toHaveLength(1)
    expect(images[0]).toHaveAttribute("src", fixtureArtwork.animatedSrc)
    expect(
      container.querySelector(
        'picture > source[media="(prefers-reduced-motion: reduce)"]'
      )
    ).toHaveAttribute("srcset", fixtureArtwork.staticSrc)
  })

  it("renders nothing for a post with no declared artwork", () => {
    const { container } = render(<PostPlate artwork={undefined} />)

    expect(container).toBeEmptyDOMElement()
  })
})
