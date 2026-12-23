import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { WalletSnapshot } from '../src/server/rpc.ts'
import { walletFailureToastMessage } from '../src/tui/rpc-failure.ts'
import { createWalletLoader, type WalletToast } from '../src/tui/wallet-loader.ts'

const unregisteredContract = { type: 'rpc.unavailable', message: 'RPC is unavailable: x' }
const unregisteredMethod = { type: 'rpc.method_not_found', message: 'Unknown RPC method: x.y' }
const handlerFailure = { type: 'rpc.internal', message: 'RPC call failed' }

void test('a missing wallet contract or method gives no toast message', () => {
  assert.equal(walletFailureToastMessage(unregisteredContract), null)
  assert.equal(walletFailureToastMessage(unregisteredMethod), null)
})

void test('other wallet failures give a message naming the failure', () => {
  assert.equal(
    walletFailureToastMessage(handlerFailure),
    'OpenRouter wallet unavailable: RPC call failed (rpc.internal)',
  )

  assert.equal(
    walletFailureToastMessage(new Error('socket hang up')),
    'OpenRouter wallet unavailable: Error: socket hang up',
  )

  assert.equal(
    walletFailureToastMessage('rpc.unavailable'),
    'OpenRouter wallet unavailable: rpc.unavailable',
  )

  assert.equal(walletFailureToastMessage(null), 'OpenRouter wallet unavailable: null')
})

function rejectedWith(reason: unknown): Promise<never> {
  const { promise, reject } = Promise.withResolvers<never>()

  reject(reason)

  return promise
}

function recordingLoader(readWallet: () => Promise<{ wallet: WalletSnapshot | null }>) {
  const wallets: Array<WalletSnapshot | null> = []
  const toasts: WalletToast[] = []
  const load = createWalletLoader({
    readWallet,
    setWallet: (wallet) => wallets.push(wallet),
    showToast: (toast) => toasts.push(toast),
  })

  return { load, wallets, toasts }
}

void test('the TUI stays silent and keeps its wallet when the server does not serve the wallet', async () => {
  let failure: unknown = unregisteredContract
  const { load, wallets, toasts } = recordingLoader(() => rejectedWith(failure))

  await load()
  failure = unregisteredMethod
  await load()

  assert.deepEqual(wallets, [])
  assert.deepEqual(toasts, [])
})

void test('the TUI shows a warning toast and keeps its last wallet when the wallet load fails', async () => {
  const stored: WalletSnapshot = { at: 100 }
  let failing = false
  const { load, wallets, toasts } = recordingLoader(() =>
    failing ? rejectedWith(handlerFailure) : Promise.resolve({ wallet: stored }),
  )

  await load()
  failing = true
  await load()

  assert.deepEqual(wallets, [stored])

  assert.deepEqual(toasts, [
    {
      message: 'OpenRouter wallet unavailable: RPC call failed (rpc.internal)',
      variant: 'warning',
    },
  ])
})
