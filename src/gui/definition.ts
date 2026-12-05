import { Plugin, type SetupContext } from '@opencode/plugin/gui'
import logo from './icons/logo.svg?raw'

export const definition = Plugin.define({
  icons: { logo },
  i18n: {
    en: {
      title: 'OpenRouter',
      'command.show': 'OpenRouter budget',
      'details.open': 'Open details…',
      'wallet.refresh': 'Refresh wallet',
      'wallet.refreshed': 'OpenRouter wallet refreshed',
      'wallet.failed': 'Wallet refresh failed',
      'panel.requests': 'Requests (newest first)',
      'panel.empty': 'No OpenRouter requests captured in this session yet.',
      'panel.unavailable': 'OpenRouter budget unavailable',
      'panel.retry': 'Retry',
      'panel.activity': 'openrouter.ai/activity ↗',
    },
  },
})

export type GuiContext = SetupContext<typeof definition>
