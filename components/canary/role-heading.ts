import type { IdentityRole } from "@/lib/pqc/policy"

export const roleHeading: Record<IdentityRole, string> = {
  classical: "Classical",
  composite: "Composite",
  "hash-based": "Hash-based",
}
