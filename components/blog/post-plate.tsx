import type { ReactElement } from "react"

import { Plate, type PlateAsset } from "@openbunny/react"

export function PostPlate({
  artwork,
}: {
  readonly artwork: PlateAsset | undefined
}): ReactElement | null {
  return artwork === undefined ? null : (
    <Plate asset={artwork} className="w-[250px]" />
  )
}
