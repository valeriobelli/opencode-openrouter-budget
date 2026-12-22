import assert from 'node:assert/strict'
import { test } from 'node:test'
import plugin from '../src/server/index.ts'
import type { WalletSnapshot } from '../src/server/rpc.ts'
import { fakeServerContext } from './support/fake-server-context.ts'

delete process.env.OPENROUTER_API_KEY
globalThis.fetch = () => Promise.reject(new Error('no network in tests'))

type WalletReply = { wallet: WalletSnapshot | null }

const storedWallet: WalletSnapshot = { at: 1, keyLimitRemaining: 42 }

void test('a wallet request that reaches the server while it starts gets the stored wallet', async () => {
  const storedRead = Promise.withResolvers<unknown>()
  const pollReleased = Promise.withResolvers<void>()
  const polled = Promise.withResolvers<void>()
  let firstReply: Promise<WalletReply> | undefined
  const ctx = fakeServerContext({
    storage: { get: () => storedRead.promise },
    pollReleased: pollReleased.promise,
    onWalletRpc: (readWallet) => {
      firstReply = readWallet({})
    },
    onWalletUpdated: () => polled.resolve(),
  })

  const originalLog = console.log

  console.log = () => {}

  const starting = plugin.setup(ctx)

  storedRead.resolve(storedWallet)

  const cleanup = await starting
  const firstWallet = firstReply ? (await firstReply).wallet : undefined

  pollReleased.resolve()
  await polled.promise

  if (typeof cleanup === 'function') {
    await cleanup()
  }

  console.log = originalLog

  assert.ok(firstWallet, 'expected the first wallet request to get a wallet')
  assert.equal(firstWallet.at, storedWallet.at)
  assert.equal(firstWallet.keyLimitRemaining, storedWallet.keyLimitRemaining)
})
