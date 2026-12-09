import { Schema } from 'effect'

const RpcFailure = Schema.Struct({
  type: Schema.String,
  message: Schema.String,
})

// upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/core/src/rpc.ts#L110-L114 a missing contract or method fails with these types
const SERVER_PLUGIN_UNREACHABLE_TYPES: ReadonlySet<string> = new Set([
  'rpc.unavailable',
  'rpc.method_not_found',
])

function decodeRpcFailure(error: unknown): typeof RpcFailure.Type | null {
  try {
    return Schema.decodeUnknownSync(RpcFailure)(error)
  } catch {
    return null
  }
}

export function isServerPluginUnreachable(error: unknown): boolean {
  const failure = decodeRpcFailure(error)

  return failure !== null && SERVER_PLUGIN_UNREACHABLE_TYPES.has(failure.type)
}

export function rpcFailureMessage(error: unknown): string {
  const failure = decodeRpcFailure(error)

  return failure ? `${failure.message} (${failure.type})` : String(error)
}
