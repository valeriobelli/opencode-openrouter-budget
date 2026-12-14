import type { usePlugin } from '@opencode/plugin/tui'
import { CostContract } from './rpc.ts'

export type TuiContext = ReturnType<typeof usePlugin>

export const budgetRpcOf = (context: TuiContext) => context.client.rpc(CostContract)

export type BudgetRpc = ReturnType<typeof budgetRpcOf>
