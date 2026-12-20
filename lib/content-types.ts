export type CommandStep = {
  readonly command: string
  readonly comment: string
}

export type Reference = {
  readonly id: string
  readonly authors: string
  readonly year: number
  readonly title: string
  readonly venue: string
  readonly url?: string
}
