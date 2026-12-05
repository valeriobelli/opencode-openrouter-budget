import { Plugin } from '@opencode/plugin/gui'
import { addCommands, openPanel } from './gui/commands.ts'
import { definition } from './gui/definition.ts'
import { addPanel } from './gui/panel.tsx'
import { addPill } from './gui/pill.ts'
import { createBudgetStore } from './gui/store.ts'
import { bindUi } from './gui/ui.ts'

// ./gui-experimental entry for OpenCode Desktop. Built by `pnpm build` into
// dist/gui-experimental.cjs (see vite.config.ts). Window-only: no main process.
export default Plugin.define({
  ...definition,
  setup(ctx) {
    const store = createBudgetStore(ctx)

    addPill({ ctx, store, openDetails: (session) => openPanel(ctx, session) })
    addPanel({ ctx, store, ui: bindUi(ctx.ui) })
    addCommands(ctx)
  },
})
