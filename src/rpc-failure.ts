import { Result, Schema } from 'effect'

const RpcFailure = Schema.Struct({
  type: Schema.String,
  message: Schema.String,
})

// upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/core/src/rpc.ts#L109-L114 a closed service or a missing contract or method fails with these types
const SERVER_PLUGIN_UNREACHABLE_TYPES: ReadonlySet<string> = new Set([
  'rpc.unavailable',
  'rpc.method_not_found',
])

function decodeRpcFailure(error: unknown): typeof RpcFailure.Type | null {
  const decoded = Schema.decodeUnknownResult(RpcFailure)(error)

  return Result.isFailure(decoded) ? null : decoded.success
}

export function walletFailureToastMessage(error: unknown): string | null {
  const failure = decodeRpcFailure(error)

  if (failure === null) {
    return `OpenRouter wallet unavailable: ${String(error)}`
  }

  if (SERVER_PLUGIN_UNREACHABLE_TYPES.has(failure.type)) {
    return null
  }

  return `OpenRouter wallet unavailable: ${failure.message} (${failure.type})`
}
