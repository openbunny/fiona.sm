import { ogCardRoute } from "@/lib/images/og-cards"

const card = ogCardRoute("post-quantum-migration")

export const dynamic = "force-static"
export const dynamicParams = false
export const generateImageMetadata = card.generateImageMetadata

export default card.image
