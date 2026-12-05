import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { compileFunction } from 'node:vm'

// Smoke check for the built ./gui-experimental bundle (run after `pnpm build`).
// The app provides its shared modules to the bundle at runtime; Node cannot
// require @opencode/plugin/gui (it has no `require` export), so this check
// stands in for the host: `Plugin.define` returns its argument and every other
// provided module is an inert placeholder, as in the app's other process.
// It is a smoke test: `setup` is checked to exist but is not executed.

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

// Electron and Node builtins are always resolvable in the app's processes.
const ALLOWED = new Set([...HOST_MODULES, 'electron', ...builtinModules])

const isHostModule = (id: string): boolean => id.startsWith('node:') || ALLOWED.has(id)

const inert = (): unknown =>
  new Proxy(function placeholder() {}, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => '' : inert()),
    apply: () => inert(),
    construct: () => inert() as object,
  })

const provided: Record<string, Record<string, unknown>> = {
  '@opencode/plugin/gui': { Plugin: { define: (definition: unknown) => definition } },
}

function hostRequire(id: string): unknown {
  assert.ok(isHostModule(id), `bundle requires ${id}, which the app does not provide`)

  return new Proxy(provided[id] ?? {}, {
    get: (target, key) => (key in target ? target[key as string] : inert()),
  })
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
