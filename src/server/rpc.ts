import { Rpc } from '@opencode/plugin/rpc'
import { Schema } from 'effect'

type DeepMutable<T> = T extends readonly (infer E)[]
  ? DeepMutable<E>[]
  : T extends object
    ? { -readonly [K in keyof T]: DeepMutable<T[K]> }
    : T

export const WalletSchema = Schema.Struct({
  at: Schema.Number,
  label: Schema.optional(Schema.String),
  keyUsage: Schema.optional(Schema.Number),
  keyLimit: Schema.optional(Schema.NullOr(Schema.Number)),
  keyLimitRemaining: Schema.optional(Schema.NullOr(Schema.Number)),
  keyLimitReset: Schema.optional(Schema.NullOr(Schema.String)),
  includeByokInLimit: Schema.optional(Schema.Boolean),
  effectiveBudget: Schema.optional(
    Schema.NullOr(
      Schema.Struct({
        scope: Schema.optional(Schema.String),
        includeByok: Schema.optional(Schema.Boolean),
        limitUSD: Schema.optional(Schema.Number),
        remainingUSD: Schema.optional(Schema.Number),
      }),
    ),
  ),
  creditsTotal: Schema.optional(Schema.Number),
  creditsUsage: Schema.optional(Schema.Number),
  creditsRemaining: Schema.optional(Schema.Number),
  creditsUnavailable: Schema.optional(Schema.Boolean),
  reason: Schema.optional(Schema.String),
})

export const CostEntrySchema = Schema.Struct({
  ts: Schema.Number,
  kind: Schema.String,
  model: Schema.NullOr(Schema.String),
  cost: Schema.NullOr(Schema.Number),
  byokCost: Schema.optional(Schema.NullOr(Schema.Number)),
  promptTokens: Schema.NullOr(Schema.Number),
  completionTokens: Schema.NullOr(Schema.Number),
  generationID: Schema.NullOr(Schema.String),
})

export const SessionLedgerSchema = Schema.Struct({
  sessionID: Schema.String,
  startedAt: Schema.Number,
  totalUSD: Schema.Number,
  byokUSD: Schema.optional(Schema.Number),
  unknownBYOK: Schema.optional(Schema.Number),
  unknownBYOKLowerBound: Schema.optional(Schema.Boolean),
  requests: Schema.optional(Schema.Number),
  requestsLowerBound: Schema.optional(Schema.Boolean),
  entries: Schema.Array(CostEntrySchema),
})

const SummaryInput = Schema.Struct({
  sessionID: Schema.optional(Schema.String),
})

const SummaryOutput = Schema.Struct({
  session: Schema.Struct({
    sessionID: Schema.String,
    startedAt: Schema.Number,
    totalUSD: Schema.Number,
    byokUSD: Schema.Number,
    unknownBYOK: Schema.Number,
    unknownBYOKLowerBound: Schema.optional(Schema.Boolean),
    requests: Schema.Number,
    requestsLowerBound: Schema.optional(Schema.Boolean),
  }),
  entries: Schema.Array(CostEntrySchema),
  wallet: Schema.NullOr(WalletSchema),
})

const WalletOutput = Schema.Struct({
  wallet: Schema.NullOr(WalletSchema),
})

const EmptyInput = Schema.Struct({})

const UpdatedEvent = Schema.Struct({
  sessionID: Schema.String,
  totalUSD: Schema.Number,
  byokUSD: Schema.Number,
  unknownBYOK: Schema.Number,
  lastModel: Schema.NullOr(Schema.String),
  lastCost: Schema.NullOr(Schema.Number),
  lastByokCost: Schema.NullOr(Schema.Number),
  requests: Schema.Number,
  requestsLowerBound: Schema.optional(Schema.Boolean),
  unknownBYOKLowerBound: Schema.optional(Schema.Boolean),
})

const WalletUpdatedEvent = Schema.Struct({
  at: Schema.Number,
})

export const CostContract = Rpc.define({
  id: 'openrouter-budget',
  methods: {
    summary: {
      input: Schema.toStandardSchemaV1(SummaryInput),
      output: Schema.toStandardSchemaV1(SummaryOutput),
    },
    wallet: {
      input: Schema.toStandardSchemaV1(EmptyInput),
      output: Schema.toStandardSchemaV1(WalletOutput),
    },
    refresh: {
      input: Schema.toStandardSchemaV1(EmptyInput),
      output: Schema.toStandardSchemaV1(WalletOutput),
    },
  },
  events: {
    updated: {
      schema: Schema.toStandardSchemaV1(UpdatedEvent),
    },
    'wallet.updated': {
      schema: Schema.toStandardSchemaV1(WalletUpdatedEvent),
    },
  },
})

export type Wallet = DeepMutable<typeof WalletSchema.Type>
export type WalletSnapshot = typeof WalletSchema.Type
export type CostEntry = DeepMutable<typeof CostEntrySchema.Type>
export type SessionLedger = DeepMutable<typeof SessionLedgerSchema.Type> & {
  byokUSD: number
  unknownBYOK: number
  unknownBYOKLowerBound: boolean
  requests: number
  requestsLowerBound: boolean
}
export type SummaryResult = typeof SummaryOutput.Type
export type UpdatedEvent = typeof UpdatedEvent.Type
