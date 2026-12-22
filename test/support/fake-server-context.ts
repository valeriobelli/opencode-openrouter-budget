import type plugin from '../../src/server/index.ts'
import type { WalletSnapshot } from '../../src/server/rpc.ts'

export type SetupArg = Parameters<typeof plugin.setup>[0]
export type WalletMethod = (
  input: Record<string, never>,
) => Promise<{ wallet: WalletSnapshot | null }>

export interface StorageFake {
  readonly get?: () => Promise<unknown>
  readonly set?: () => Promise<void>
}

export interface FakeServerHooks {
  readonly storage: StorageFake
  readonly pollReleased: Promise<void>
  readonly onWalletRpc: (readWallet: WalletMethod) => void
  readonly onWalletUpdated: () => void
}

export function fakeServerContext(hooks: FakeServerHooks): SetupArg {
  const { storage } = hooks
  const ctx = {
    rpc: {
      register: async (_contract: unknown, handlers: { wallet: WalletMethod }) => {
        hooks.onWalletRpc(handlers.wallet)

        return {
          events: {
            emit: async (name: string) => {
              if (name !== 'wallet.updated') {
                return
              }

              hooks.onWalletUpdated()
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
          await hooks.pollReleased

          return undefined
        },
        resolve: async () => undefined,
      },
    },
    session: { hook: async () => undefined },
  }

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return ctx as unknown as SetupArg
}
