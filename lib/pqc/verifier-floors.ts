export type Version = readonly [number, number, number]

export const verifierFloors = {
  rpgp: [0, 22, 0],
  sequoia: [2, 6, 0],
  openssl: [3, 5, 0],
} as const satisfies Record<string, Version>

export function formatVersion(version: Version): string {
  return version.join(".")
}
