import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { compileFunction } from 'node:vm'

// Node cannot require @opencode/plugin/gui (it has no `require` export), so this
// stands in for the app: `Plugin.define` returns its argument and every other
// module it provides is an inert placeholder. `setup` is checked, never run.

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
