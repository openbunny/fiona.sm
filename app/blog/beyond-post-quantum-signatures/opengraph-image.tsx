import { ogCardImageMetadata, ogCardResponse } from "@/lib/images/og-cards"

export const dynamic = "force-static"
export const dynamicParams = false

export function generateImageMetadata(): ReturnType<
  typeof ogCardImageMetadata
> {
  return ogCardImageMetadata("beyond-post-quantum-signatures")
}

export default function Image(): Promise<Response> {
  return ogCardResponse("beyond-post-quantum-signatures")
}
