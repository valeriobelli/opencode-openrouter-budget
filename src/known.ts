export const isKnown = (value: number | null | undefined): value is number =>
  typeof value === 'number'

export const hasText = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.length > 0
