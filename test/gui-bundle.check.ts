import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { compileFunction } from 'node:vm'
import * as guiMain from '@opencode/plugin/gui/main'

// The desktop main process also evaluates ./gui-experimental, with @opencode/plugin/gui
// bound to the main SDK (where window-only exports are undefined) and window modules
// stubbed as inert placeholders. `setup` is checked, never run.

// pluginSharedModules + pluginWindowModules from
// node_modules/@opencode/plugin/dist/gui/modules.d.ts; keep in sync on SDK bumps.
const HOST_MODULES = new Set([
  'effect',
  '@opencode/plugin/gui',
  '@opencode/plugin/gui/main',
  '@opencode/plugin/rpc',
  '@opencode/schema/rpc',
  '@opencode/client',
  '@opencode/client/effect',
  'solid-js',
  'solid-js/web',
  'solid-js/store',
  '@opencode/plugin/gui/file',
  '@opencode/plugin/gui/review',
  '@opencode/plugin/gui/browser',
  '@opencode/client/solid',
])

const APP_RESOLVABLE_MODULES = new Set([...HOST_MODULES, 'electron', ...builtinModules])

const isHostModule = (id: string): boolean =>
  id.startsWith('node:') || APP_RESOLVABLE_MODULES.has(id)

const inert = (): unknown =>
  new Proxy(function placeholder() {}, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => '' : inert()),
    apply: () => inert(),
    construct: () => inert() as object,
  })

function hostRequire(id: string): unknown {
  assert.ok(isHostModule(id), `bundle requires ${id}, which the app does not provide`)

  // No inert fallback: calling a window-only SDK export at module scope must fail here,
  // just as it would in Electron's main process.
  if (id === '@opencode/plugin/gui' || id === '@opencode/plugin/gui/main') {
    return guiMain
  }

  return new Proxy({}, { get: () => inert() })
}

const code = readFileSync(new URL('../dist/gui-experimental.cjs', import.meta.url), 'utf8')
const module = { exports: {} as Record<string, unknown> }

compileFunction(code, ['module', 'exports', 'require'])(module, module.exports, hostRequire)

const definition = (module.exports.default ?? module.exports) as {
  setup?: unknown
  icons?: Record<string, string>
  i18n?: { en?: Record<string, string> }
}

assert.equal(typeof definition.setup, 'function', 'default export must have a window setup')
assert.ok(definition.icons?.logo?.startsWith('<svg'), 'logo icon must be inlined SVG text')
assert.equal(definition.i18n?.en?.title, 'OpenRouter')

console.log('gui bundle check passed')
