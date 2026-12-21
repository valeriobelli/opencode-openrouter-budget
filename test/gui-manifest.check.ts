import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import manifest from '../package.json' with { type: 'json' }
import catalog from '../src/locales/en.json' with { type: 'json' }
import { CostContract } from '../src/server/rpc.ts'

const root = new URL('..', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')

const pluginToml = read('src/plugin.toml')
const init = read('src/gui/init.ts')

const tomlString = (key: string) => new RegExp(`^${key} = "([^"]*)"$`, 'm').exec(pluginToml)?.[1]
const initConstant = (name: string) =>
  new RegExp(`^const ${name} = '([^']*)'$`, 'm').exec(init)?.[1]

await test('the package exports the desktop GUI manifest and publishes its folder', () => {
  assert.equal(manifest.exports['./gui-experimental'], './src/plugin.toml')
  assert.ok(manifest.files.includes('src'))
})

await test('the manifest names an entry that exists and asks only for plugin RPC', () => {
  const entry = tomlString('entry')

  assert.ok(entry !== undefined, 'plugin.toml has no entry')
  assert.ok(existsSync(new URL(`src/${entry}`, root)), `src/${entry} is missing`)
  assert.match(pluginToml, /^capabilities = \["server-rpc"\]$/m)
})

await test('the manifest version is the package version, which pnpm run version-packages keeps in sync', () => {
  assert.equal(tomlString('version'), manifest.version)
})

await test('the GUI calls the RPC the server registers', () => {
  assert.equal(initConstant('RPC_ID'), CostContract.id)
})

await test('the GUI icon is one of its own icons', () => {
  const [plugin, name] = (initConstant('ICON') ?? '').split(':')

  assert.equal(plugin, tomlString('id'))
  assert.ok(existsSync(new URL(`src/icons/${name}.svg`, root)), `src/icons/${name}.svg is missing`)
})

await test('every message the GUI shows is in the English catalog', () => {
  const keys = [...init.matchAll(/I18n\.T\('([^']+)'/g)].map(([, key]) => key)

  assert.ok(keys.length > 0)

  assert.deepEqual(
    keys.filter((key) => key === undefined || !Object.hasOwn(catalog, key)),
    [],
  )
})
