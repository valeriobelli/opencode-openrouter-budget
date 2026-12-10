import { Plugin } from '@opencode/plugin/gui'
import { addCommands, openPanel } from './gui/commands.ts'
import { definition } from './gui/definition.ts'
import { addPanel } from './gui/panel.tsx'
import { addPill } from './gui/pill.ts'
import { createBudgetStore } from './gui/store.ts'
import { bindUi } from './gui/ui.ts'

export default Plugin.define({
  ...definition,
  setup(ctx) {
    // upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/plugin/src/gui/reactive.ts#L41 the store's createKeyed needs setup's owner
    const store = createBudgetStore(ctx)

    addPill({ ctx, store, openDetails: (session) => openPanel(ctx, session) })
    addPanel({ ctx, store, ui: bindUi(ctx.ui) })
    addCommands(ctx)
  },
})
