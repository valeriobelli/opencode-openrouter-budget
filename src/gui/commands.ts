import { Command, MenuItem, type MountedSession } from '@opencode/plugin/gui'
import type { GuiContext } from './definition.ts'

export const PANEL_ID = 'main'

const panelKey = (ctx: GuiContext): string => `${ctx.id}:${PANEL_ID}`

export function openPanel(ctx: GuiContext, session: MountedSession): void {
  ctx.layout.open(panelKey(ctx), session)
}

export function addCommands(ctx: GuiContext): void {
  ctx.add(Command, (): Command => ({
    id: 'show',
    title: ctx.t('command.show'),
    group: ctx.t('title'),
    keywords: 'openrouter budget cost spend credits',
    slash: { name: 'openrouter-budget' },
    enabled: ctx.sessions.current() !== undefined,
    run: () => {
      const session = ctx.sessions.current()

      if (!session) {
        return
      }

      ctx.layout.toggle(panelKey(ctx), session)
    },
  }))

  ctx.add(MenuItem, (): MenuItem => {
    const session = ctx.sessions.current()

    return {
      menu: 'session.panel',
      id: 'open',
      title: ctx.t('command.show'),
      icon: ctx.icons.logo,
      keybind: `${ctx.id}.show`,
      opened: session !== undefined && ctx.layout.state(panelKey(ctx), session) !== 'closed',
      run: () => {
        if (!session) {
          return
        }

        openPanel(ctx, session)
      },
    }
  })
}
