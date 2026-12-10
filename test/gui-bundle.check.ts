import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { compileFunction } from 'node:vm'
import * as guiMain from '@opencode/plugin/gui/main'

// The desktop main process also evaluates ./gui-experimental, with @opencode/plugin/gui
// bound to the main SDK (where window-only exports are undefined) and window modules
// stubbed as inert placeholders. `setup` is checked, never run.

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

// upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/plugin/package.json#L30 the host module lists are not exported, so read dist/gui/modules.js by file URL
const SDK_MODULE_LISTS_URL = new URL('./modules.js', import.meta.resolve('@opencode/plugin/gui'))

const sdkModuleLists: unknown = await import(SDK_MODULE_LISTS_URL.href)

const isStringList = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

const readSdkModuleList = (exportName: string): readonly string[] => {
  assert.ok(typeof sdkModuleLists === 'object' && sdkModuleLists !== null)

  const moduleList: unknown = Reflect.get(sdkModuleLists, exportName)

  assert.ok(
    isStringList(moduleList),
    `${exportName} is not a string list in ${SDK_MODULE_LISTS_URL.pathname}`,
  )

  return moduleList
}

assert.deepEqual(
  [...HOST_MODULES].toSorted(),
  [
    ...readSdkModuleList('pluginSharedModules'),
    ...readSdkModuleList('pluginWindowModules'),
  ].toSorted(),
  `HOST_MODULES no longer matches pluginSharedModules + pluginWindowModules in ${SDK_MODULE_LISTS_URL.pathname}: update HOST_MODULES to the installed SDK`,
)

const APP_RESOLVABLE_MODULES = new Set([...HOST_MODULES, 'electron', ...builtinModules])

const isHostModule = (id: string): boolean =>
  id.startsWith('node:') || APP_RESOLVABLE_MODULES.has(id)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const inert = (): object =>
  new Proxy(function placeholder() {}, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => '' : inert()),
    apply: () => inert(),
    construct: () => inert(),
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
const cjsModule: { exports: Record<string, unknown> } = { exports: {} }

Reflect.apply(compileFunction(code, ['module', 'exports', 'require']), undefined, [
  cjsModule,
  cjsModule.exports,
  hostRequire,
])

const definition = cjsModule.exports.default ?? cjsModule.exports

assert.ok(isRecord(definition), 'default export must be an object')
assert.equal(typeof definition.setup, 'function', 'default export must have a window setup')

assert.ok(
  isRecord(definition.icons) &&
    typeof definition.icons.logo === 'string' &&
    definition.icons.logo.startsWith('<svg'),
  'logo icon must be inlined SVG text',
)
assert.ok(isRecord(definition.i18n) && isRecord(definition.i18n.en))
assert.equal(definition.i18n.en.title, 'OpenRouter')

console.log('gui bundle check passed')
