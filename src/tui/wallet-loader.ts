import type { WalletSnapshot } from '../server/rpc.ts'
import { walletFailureToastMessage } from './rpc-failure.ts'

export interface WalletToast {
  readonly message: string
  readonly variant: 'warning'
}

export interface WalletLoaderDeps {
  readonly readWallet: () => Promise<{ readonly wallet: WalletSnapshot | null }>
  readonly setWallet: (wallet: WalletSnapshot | null) => void
  readonly showToast: (toast: WalletToast) => void
}

export function createWalletLoader(deps: WalletLoaderDeps): () => Promise<void> {
  return async () => {
    let result: { readonly wallet: WalletSnapshot | null }

    try {
      result = await deps.readWallet()
    } catch (error) {
      const message = walletFailureToastMessage(error)

      if (message !== null) {
        deps.showToast({ message, variant: 'warning' })
      }

      return
    }

    deps.setWallet(result.wallet)
  }
}
