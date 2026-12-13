import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { WalletSnapshot } from '../src/rpc.ts'

delete process.env.OPENROUTER_API_KEY
globalThis.fetch = () => Promise.reject(new Error('no network in tests'))

type PluginModule = typeof import('../src/index.ts')
type SetupArg = Parameters<PluginModule['default']['setup']>[0]
type WalletMethod = (input: Record<string, never>) => Promise<{ wallet: WalletSnapshot | null }>

interface StorageFake {
  readonly get?: () => Promise<unknown>
  readonly set?: () => Promise<void>
}

let freshModuleCount = 0

async function freshPlugin(): Promise<PluginModule['default']> {
  freshModuleCount += 1

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const loaded = (await import(`../src/index.ts?instance=${freshModuleCount}`)) as PluginModule

  return loaded.default
}

async function startServer(storage: StorageFake) {
  const plugin = await freshPlugin()
  const warnings: string[] = []
  let readWallet: WalletMethod | undefined
  let releasePoll!: () => void
  let notifyPolled!: () => void
  const pollReleased = new Promise<void>((resolve) => {
    releasePoll = resolve
  })
  const polled = new Promise<void>((resolve) => {
    notifyPolled = resolve
  })

  const ctx = {
    rpc: {
      register: async (_contract: unknown, handlers: { wallet: WalletMethod }) => {
        readWallet = handlers.wallet

        return {
          events: {
            emit: async (name: string) => {
              if (name !== 'wallet.updated') {
                return
              }

              notifyPolled()
            },
          },
        }
      },
    },
    storage: {
      get: async (key: string) => (key === 'wallet' && storage.get ? storage.get() : undefined),
      set: async (key: string) => {
        if (key !== 'wallet' || !storage.set) {
          return
        }

        await storage.set()
      },
    },
    integration: {
      connection: {
        active: async () => {
          await pollReleased

          return undefined
        },
        resolve: async () => undefined,
      },
    },
    session: { hook: async () => undefined },
  }

  const originalWarn = console.warn
  const originalLog = console.log

  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(String).join(' '))
  }

  console.log = () => {}

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const cleanup = await plugin.setup(ctx as unknown as SetupArg)

  assert.ok(readWallet, 'expected the wallet RPC to be registered')

  const walletBeforePoll = (await readWallet({})).wallet

  releasePoll()
  await polled

  const walletAfterPoll = (await readWallet({})).wallet

  if (typeof cleanup === 'function') {
    await cleanup()
  }

  console.warn = originalWarn
  console.log = originalLog

  return { warnings, walletBeforePoll, walletAfterPoll }
}

void test('the server logs nothing when no wallet is stored', async () => {
  const missing = await startServer({ get: async () => undefined })
  const empty = await startServer({ get: async () => null })

  assert.equal(missing.walletBeforePoll, null)
  assert.deepEqual(missing.warnings, [])
  assert.equal(empty.walletBeforePoll, null)
  assert.deepEqual(empty.warnings, [])
})

function assertOneWarning(warnings: readonly string[], expected: RegExp): void {
  assert.equal(warnings.length, 1)
  assert.match(warnings[0] ?? '', expected)
}

const unusableStoredWallets = [
  {
    when: 'reading the stored wallet fails',
    get: () => Promise.reject(new Error('disk read failed')),
    warning: /wallet read failed: Error: disk read failed/,
  },
  {
    when: 'the stored wallet has an unexpected shape',
    get: async () => 'corrupt',
    warning: /stored wallet/,
  },
]

for (const { when, get, warning } of unusableStoredWallets) {
  void test(`the server starts with no wallet and logs a warning when ${when}`, async () => {
    const server = await startServer({ get })

    assert.equal(server.walletBeforePoll, null)
    assertOneWarning(server.warnings, warning)
  })
}

void test('the server logs a warning and still serves the fetched wallet when saving it fails', async () => {
  const server = await startServer({ set: () => Promise.reject(new Error('disk full')) })

  assert.notEqual(server.walletAfterPoll, null)
  assertOneWarning(server.warnings, /wallet write failed: Error: disk full/)
})
