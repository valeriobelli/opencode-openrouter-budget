import type { SummaryResult } from '../src/rpc.ts'

type Entry = SummaryResult['entries'][number]

export interface SessionTotals {
  readonly totalUSD: number
  readonly byokUSD: number
  readonly unknownBYOK: number
  readonly unknownBYOKLowerBound?: boolean
  readonly lastModel: string | null
  readonly lastCost: number | null
  readonly lastByokCost: number | null
  readonly requests: number
  readonly requestsLowerBound?: boolean
}

function lastFields(last: Entry | undefined) {
  if (!last) {
    return { lastModel: null, lastCost: null, lastByokCost: null }
  }

  return { lastModel: last.model, lastCost: last.cost, lastByokCost: last.byokCost ?? null }
}

export function shouldHydrate(stored: SessionTotals | undefined, result: SummaryResult): boolean {
  return result.entries.length > 0 && (!stored || stored.requests < result.session.requests)
}

export function totalsFromSummary(summary: SummaryResult): SessionTotals {
  const { session } = summary

  return {
    totalUSD: session.totalUSD,
    byokUSD: session.byokUSD,
    unknownBYOK: session.unknownBYOK,
    unknownBYOKLowerBound: session.unknownBYOKLowerBound ?? false,
    ...lastFields(summary.entries[summary.entries.length - 1]),
    requests: session.requests,
    requestsLowerBound: session.requestsLowerBound ?? false,
  }
}
