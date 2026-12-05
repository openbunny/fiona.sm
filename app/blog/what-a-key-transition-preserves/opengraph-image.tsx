import { ogCardImageMetadata, ogCardResponse } from "@/lib/images/og-cards"

export const dynamic = "force-static"
export const dynamicParams = false

export function generateImageMetadata(): ReturnType<
  typeof ogCardImageMetadata
> {
  return ogCardImageMetadata("what-a-key-transition-preserves")
}

export default function Image(): Promise<Response> {
  return ogCardResponse("what-a-key-transition-preserves")
}
