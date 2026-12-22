import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  fakeServerContext,
  type StorageFake,
  type WalletMethod,
} from './support/fake-server-context.ts'

delete process.env.OPENROUTER_API_KEY
globalThis.fetch = () => Promise.reject(new Error('no network in tests'))

type PluginModule = typeof import('../src/server/index.ts')

let freshModuleCount = 0

async function freshPlugin(): Promise<PluginModule['default']> {
  freshModuleCount += 1

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const loaded = (await import(
    `../src/server/index.ts?instance=${freshModuleCount}`
  )) as PluginModule

  return loaded.default
}

function captureConsoleWarnings(warnings: string[]): () => void {
  const originalWarn = console.warn
  const originalLog = console.log

  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(String).join(' '))
  }

  console.log = () => {}

  return () => {
    console.warn = originalWarn
    console.log = originalLog
  }
}

async function startServer(storage: StorageFake) {
  const plugin = await freshPlugin()
  const warnings: string[] = []
  let readWallet: WalletMethod | undefined
  const pollReleased = Promise.withResolvers<void>()
  const polled = Promise.withResolvers<void>()
  const ctx = fakeServerContext({
    storage,
    pollReleased: pollReleased.promise,
    onWalletRpc: (wallet) => {
      readWallet = wallet
    },
    onWalletUpdated: () => polled.resolve(),
  })
  const restoreConsole = captureConsoleWarnings(warnings)
  const cleanup = await plugin.setup(ctx)

  assert.ok(readWallet, 'expected the wallet RPC to be registered')

  const walletBeforePoll = (await readWallet({})).wallet

  pollReleased.resolve()
  await polled.promise

  const walletAfterPoll = (await readWallet({})).wallet

  if (typeof cleanup === 'function') {
    await cleanup()
  }

  restoreConsole()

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
