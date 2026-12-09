import assert from 'node:assert/strict'
import { isServerPluginUnreachable, rpcFailureMessage } from '../src/rpc-failure.ts'

const unregisteredContract = { type: 'rpc.unavailable', message: 'RPC is unavailable: x' }
const unregisteredMethod = { type: 'rpc.method_not_found', message: 'Unknown RPC method: x.y' }
const handlerFailure = { type: 'rpc.internal', message: 'RPC call failed' }

assert.equal(isServerPluginUnreachable(unregisteredContract), true)
assert.equal(isServerPluginUnreachable(unregisteredMethod), true)
assert.equal(isServerPluginUnreachable(handlerFailure), false)
assert.equal(isServerPluginUnreachable(new Error('socket hang up')), false)
assert.equal(isServerPluginUnreachable(null), false)
assert.equal(isServerPluginUnreachable('rpc.unavailable'), false)

assert.equal(rpcFailureMessage(handlerFailure), 'RPC call failed (rpc.internal)')
assert.equal(rpcFailureMessage(new Error('socket hang up')), 'Error: socket hang up')
assert.equal(rpcFailureMessage('boom'), 'boom')

console.log('rpc failure tests passed')
