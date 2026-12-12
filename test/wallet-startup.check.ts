import assert from 'node:assert/strict'
import { test } from 'node:test'
import plugin from '../src/index.ts'
import type { WalletSnapshot } from '../src/rpc.ts'

delete process.env.OPENROUTER_API_KEY
globalThis.fetch = () => Promise.reject(new Error('no network in tests'))

type SetupArg = Parameters<typeof plugin.setup>[0]
type WalletReply = { wallet: WalletSnapshot | null }
type WalletMethod = (input: Record<string, never>) => Promise<WalletReply>

const storedWallet: WalletSnapshot = { at: 1, keyLimitRemaining: 42 }

void test('a wallet request that reaches the server while it starts gets the stored wallet', async () => {
  const storedRead = Promise.withResolvers<unknown>()
  const pollReleased = Promise.withResolvers<void>()
  const polled = Promise.withResolvers<void>()
  let firstReply: Promise<WalletReply> | undefined

  const ctx = {
    rpc: {
      register: async (_contract: unknown, handlers: { wallet: WalletMethod }) => {
        firstReply = handlers.wallet({})

        return {
          events: {
            emit: async (name: string) => {
              if (name !== 'wallet.updated') {
                return
              }

              polled.resolve()
            },
          },
        }
      },
    },
    storage: {
      get: async (key: string) => (key === 'wallet' ? storedRead.promise : undefined),
      set: async () => undefined,
    },
    integration: {
      connection: {
        active: async () => {
          await pollReleased.promise

          return undefined
        },
        resolve: async () => undefined,
      },
    },
    session: { hook: async () => undefined },
  }

  const originalLog = console.log

  console.log = () => {}

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const starting = plugin.setup(ctx as unknown as SetupArg)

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
